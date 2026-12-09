// "Quem esta por tras": CNPJ -> socios (dado cadastral publico da Receita via BrasilAPI) -> perfil profissional.
// Escopo B2B: so dados cadastrais de empresa e cargos profissionais. Nada de e-mail/telefone pessoal.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runEndpoint } from './monid.js';
import { askJSON } from './ai.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = path.join(ROOT, 'data', 'cache');
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15 RadarSocial';

// ---------- CNPJ ----------
export function validCnpj(raw) {
  const d = String(raw).replace(/\D/g, '');
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const calc = (len) => {
    let sum = 0, pos = len - 7;
    for (let i = len; i >= 1; i--) { sum += +d[len - i] * pos--; if (pos < 2) pos = 9; }
    const r = sum % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return calc(12) === +d[12] && calc(13) === +d[13];
}
export const maskCnpj = (d) => String(d).replace(/\D/g, '').replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');

export function extractCnpjs(text) {
  const out = new Map();
  for (const m of String(text).matchAll(/(?<!\d)(\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2})(?!\d)/g)) {
    const d = m[1].replace(/\D/g, '');
    if (validCnpj(d)) {
      const ctx = String(text).slice(Math.max(0, m.index - 40), m.index).toLowerCase();
      out.set(d, (out.get(d) || 0) + (ctx.includes('cnpj') ? 2 : 1));
    }
  }
  return [...out.entries()].sort((a, b) => b[1] - a[1]).map(([cnpj]) => cnpj);
}

async function fetchText(url) {
  try {
    const r = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(12000), headers: { 'user-agent': UA, 'accept-language': 'pt-BR' } });
    return (await r.text()).slice(0, 1_200_000);
  } catch { return ''; }
}

const SOCIAL = /(instagram|facebook|tiktok|youtube|linkedin|twitter|x\.com|wa\.me|whatsapp|t\.me|spotify|google|gstatic|cdn|fonts|apple\.com)/i;
const HUB = /(linktr\.ee|bio\.link|beacons\.ai|lnk\.bio|campsite\.bio|linkin\.bio|taplink|stan\.store|solo\.to|rdstation|\/links\/?$|linkme|bio\.site|sprout)/i;

/** Dominios candidatos: o do link da bio e, se for agregador, os sites proprios listados nele. */
async function candidateOrigins(acc) {
  const link = acc.site?.url || acc.profile?.link;
  const origins = new Set();
  if (link) {
    try { origins.add(new URL(link).origin); } catch {}
    if (HUB.test(link)) {
      const html = await fetchText(link);
      for (const m of html.matchAll(/href\s*=\s*["'](https?:\/\/[^"'#?]+)/gi)) {
        if (SOCIAL.test(m[1])) continue;
        try { origins.add(new URL(m[1]).origin); } catch {}
        if (origins.size >= 4) break;
      }
    }
  }
  return [...origins];
}

/** Procura o CNPJ na bio e nas paginas do site (home, privacidade, termos, contato, sobre). */
export async function findCnpj(acc) {
  const fromBio = extractCnpjs(acc.profile?.bio || '');
  if (fromBio.length) return { cnpj: fromBio[0], source: 'bio do Instagram', confidence: 'alta' };
  const origins = await candidateOrigins(acc);
  if (!origins.length) return null;
  const pages = ['', '/politica-de-privacidade', '/politicas-de-privacidade', '/privacidade', '/termos-de-uso', '/termos-e-condicoes', '/termos', '/lgpd', '/contato', '/sobre', '/quem-somos'];
  const urls = origins.flatMap((o) => pages.map((p) => o + p));
  const texts = await Promise.all(urls.map(fetchText));
  const found = new Map();
  texts.forEach((t, i) => extractCnpjs(t).forEach((c) => found.set(c, (found.get(c) || 0) + (i % pages.length === 0 ? 1 : 2))));
  const list = [...found.entries()].sort((a, b) => b[1] - a[1]);
  if (!list.length) return null;
  return { cnpj: list[0][0], source: 'site', confidence: 'alta', others: list.slice(1, 4).map(([c]) => c) };
}

/** Plano B: candidatos via Google, conferidos contra o cadastro da Receita e julgados pela IA. */
export async function searchCnpj(acc) {
  const brand = String(acc.name || acc.handle).split(/[|•·—–-]/)[0].trim();
  const domain = (() => { try { return new URL(acc.site?.url || acc.profile?.link).hostname.replace(/^www\./, ''); } catch { return ''; } })();
  const queries = [`"${brand}" CNPJ razão social`, ...(domain && !HUB.test(domain) ? [`"${domain}" CNPJ`] : [])];
  let cost = 0;
  const count = new Map();
  for (const q of queries) {
    const r = await runEndpoint({ provider: 'mrscraper', endpoint: '/serp/google', body: { query: q, region: 'br', language: 'pt' } });
    cost += r.cost;
    for (const it of r.output?.organic || []) for (const c of extractCnpjs(`${it.title} ${it.description} ${it.link}`)) count.set(c, (count.get(c) || 0) + 1);
  }
  const top = [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([c]) => c);
  const cands = [];
  for (const c of top) { try { const co = await lookupCnpj(c); cands.push({ cnpj: c, razao: co.razao, fantasia: co.fantasia, cidade: co.cidade, uf: co.uf, cnae: co.cnae, abertura: co.abertura, situacao: co.situacao }); } catch {} }
  if (!cands.length) return { cost, cands: [], pick: null };
  let pick = null;
  try {
    pick = await askJSON(
      'Voce confere qual CNPJ pertence a uma marca brasileira. Seja conservador: so indique um CNPJ quando razao social/nome fantasia, atividade e contexto combinarem de fato com a marca. Homonimos sao comuns.',
      `MARCA: ${brand} (Instagram @${acc.handle}) | bio: ${acc.profile?.bio || ''} | site: ${domain || acc.profile?.link || ''} | titulo do site: ${acc.site?.title || ''}\nCANDIDATOS (cadastro da Receita): ${JSON.stringify(cands)}\nJSON: {"cnpj":"somente digitos do candidato que combina, ou null","confianca":"alta|media|baixa","motivo":"1 frase"}`,
    );
  } catch {}
  return { cost, cands, pick };
}

// ---------- Receita (BrasilAPI) ----------
export async function lookupCnpj(cnpj) {
  const d = String(cnpj).replace(/\D/g, '');
  const file = path.join(CACHE, `brasilapi-${d}.json`);
  try {
    const c = JSON.parse(await readFile(file, 'utf8'));
    if (Date.now() - c.at < 7 * 86400000) return c.data;
  } catch {}
  const r = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${d}`, { signal: AbortSignal.timeout(20000) });
  if (r.status === 404) throw new Error('CNPJ não encontrado na Receita');
  if (!r.ok) throw new Error(`Receita indisponível (${r.status})`);
  const j = await r.json();
  const data = {
    cnpj: d,
    razao: j.razao_social,
    fantasia: j.nome_fantasia || null,
    abertura: j.data_inicio_atividade,
    situacao: j.descricao_situacao_cadastral,
    porte: j.porte,
    natureza: j.natureza_juridica,
    capital: j.capital_social,
    cnae: j.cnae_fiscal_descricao,
    cidade: j.municipio,
    uf: j.uf,
    socios: (j.qsa || []).map((s) => ({
      nome: s.nome_socio,
      qualificacao: s.qualificacao_socio,
      desde: s.data_entrada_sociedade,
      faixaEtaria: s.faixa_etaria || null,
      tipo: s.identificador_de_socio === 1 ? 'PJ' : s.identificador_de_socio === 3 ? 'Exterior' : 'PF',
      cnpjSocio: s.identificador_de_socio === 1 && validCnpj(s.cnpj_cpf_do_socio) ? String(s.cnpj_cpf_do_socio).replace(/\D/g, '') : null,
    })),
  };
  await mkdir(CACHE, { recursive: true });
  await writeFile(file, JSON.stringify({ at: Date.now(), data }));
  return data;
}

/** Quando o socio e uma holding (PJ), olha dentro dela para chegar nas pessoas. */
async function expandHoldings(company, depth = 1) {
  for (const s of company.socios) {
    if (s.tipo === 'PJ' && s.cnpjSocio && depth > 0) {
      try {
        const h = await lookupCnpj(s.cnpjSocio);
        s.holding = { cnpj: h.cnpj, razao: h.razao, socios: h.socios };
        await expandHoldings(s.holding, depth - 1);
      } catch { /* holding indisponivel: segue sem ela */ }
    }
  }
}

// ---------- Pessoas ----------
const STOP = new Set(['de', 'da', 'do', 'dos', 'das', 'e']);
const SUFFIX = new Set(['filho', 'junior', 'jr', 'neto', 'sobrinho']);
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z ]/g, ' ').split(/\s+/).filter(Boolean);
const core = (name) => norm(name).filter((t) => !STOP.has(t) && !SUFFIX.has(t));

function sameName(socio, found) {
  const a = core(socio), b = core(found);
  if (a.length < 2 || b.length < 1 || a[0] !== b[0]) return false;
  const last = a[a.length - 1], fl = b[b.length - 1];
  return fl === last || (fl.length === 1 && fl === last[0]) || b.includes(last);
}

async function linkedinFor(name, companyHint, quick = false) {
  const t = core(name);
  const keywords = `${t[0]} ${t[t.length - 1]}`;
  let cost = 0;
  const tries = [{ keywords, company: companyHint, limit: 8 }, { keywords, limit: 8 }];
  for (const body of quick ? tries.slice(0, 1) : tries) {
    if (!body.company) delete body.company;
    const r = await runEndpoint({ provider: 'sft', endpoint: '/free/linkedin/search', body });
    cost += r.cost;
    const hits = (r.output?.people || []).filter((p) => sameName(name, p.name));
    if (hits.length) return { cost, people: hits.slice(0, 2).map((p) => ({ name: p.name, headline: p.headline, title: p.title, company: p.company, location: p.location, url: p.linkedinUrl })) };
  }
  return { cost, people: [] };
}

// ---------- Orquestracao ----------
export async function buildOwner(acc, { cnpj: manual, quick = false }: { cnpj?: string; quick?: boolean } = {}) {
  const out: Record<string, any> = { status: 'done', at: new Date().toISOString(), cost: 0, notes: [] };
  let found = null;
  if (manual) {
    if (!validCnpj(manual)) throw new Error('Esse CNPJ não é válido (dígitos verificadores não conferem).');
    found = { cnpj: String(manual).replace(/\D/g, ''), source: 'informado por você', confidence: 'alta' };
  } else found = await findCnpj(acc);
  if (!found) {
    const sr = await searchCnpj(acc).catch(() => ({ cost: 0, cands: [], pick: null }));
    out.cost += sr.cost;
    const ok = sr.pick?.cnpj && validCnpj(sr.pick.cnpj) && sr.cands.some((c) => c.cnpj === String(sr.pick.cnpj).replace(/\D/g, ''));
    if (ok && ['alta', 'media'].includes(sr.pick.confianca)) {
      found = { cnpj: String(sr.pick.cnpj).replace(/\D/g, ''), source: `busca no Google conferida pela IA (${sr.pick.motivo || ''})`, confidence: sr.pick.confianca };
      out.cnpjConfidence = sr.pick.confianca;
    } else {
      out.status = 'need-cnpj';
      out.candidates = sr.cands.slice(0, 3);
      out.notes.push(sr.cands.length ? 'Não tenho certeza de qual CNPJ é. Escolha um dos candidatos abaixo ou informe o CNPJ.' : 'Não achei o CNPJ na bio, no site nem em buscas. Informe o CNPJ para continuar.');
      return out;
    }
  }
  out.cnpjSource = found.source;
  out.otherCnpjs = (found.others || []).map(maskCnpj);
  const company = await lookupCnpj(found.cnpj);
  await expandHoldings(company);
  out.company = company;

  // Pessoas: PF direto + PF dentro das holdings (max. 4 para limitar chamadas)
  const people = [];
  for (const s of company.socios) {
    if (s.tipo === 'PF') people.push({ ...s, via: null });
    for (const h of s.holding?.socios || []) if (h.tipo === 'PF') people.push({ ...h, via: s.nome });
  }
  const hint = (company.fantasia || company.razao || '').split(/[-–]/)[0].trim().split(' ').slice(0, 2).join(' ');
  out.people = [];
  for (const p of people.slice(0, quick ? 2 : 4)) {
    const li = await linkedinFor(p.nome, hint, quick).catch(() => ({ cost: 0, people: [] }));
    out.cost += li.cost;
    out.people.push({ nome: p.nome, qualificacao: p.qualificacao, desde: p.desde, via: p.via, faixaEtaria: p.faixaEtaria, linkedin: li.people });
  }

  // Leitura da IA, apenas sobre o que foi coletado
  try {
    out.summary = await askJSON(
      'Voce e um analista de inteligencia competitiva B2B no Brasil. Use SOMENTE os dados fornecidos (cadastro publico da empresa e perfis profissionais). Nao invente fatos, nao especule sobre vida pessoal.',
      `Resuma quem esta por tras desta empresa concorrente.\nINSTAGRAM: @${acc.handle} — ${acc.name} — bio: ${acc.profile?.bio || ''}\nSITE: ${acc.site?.url || acc.profile?.link || ''} — titulo: ${acc.site?.title || ''}\nCADASTRO: ${JSON.stringify({ ...company, socios: company.socios.map((s) => ({ nome: s.nome, qualificacao: s.qualificacao, tipo: s.tipo, desde: s.desde, holding_socios: s.holding?.socios?.map((h) => ({ nome: h.nome, qualificacao: h.qualificacao, tipo: h.tipo })) })) })}\nPERFIS ENCONTRADOS (podem ser homonimos; so use os que combinam com o cargo/empresa): ${JSON.stringify(out.people.map((p) => ({ nome: p.nome, linkedin: p.linkedin })))}\n\nJSON: {"quem_e_o_dono":"1-2 frases: quem controla a empresa e em qual papel (administrador, sócio, via holding)","estrutura":"como a sociedade esta montada (holdings, quantidade de sócios, capital, tempo de existência)","o_que_a_empresa_faz":"atividade segundo CNAE, site e bio","sinais":["2-4 leituras úteis para marketing/concorrência (ex.: empresa jovem, capital pequeno ou grande, grupo com várias marcas)"],"linkedin_confirmado":[{"nome":"nome do socio","url":"url do perfil que combina de fato com cargo/empresa, ou null se for provavel homonimo"}],"confianca":"alta|media|baixa","confianca_motivo":"por quê","proximos_passos":["1-3 ações para validar ou aprofundar"]}`,
    );
  } catch (e) {
    out.notes.push(`A IA não conseguiu resumir: ${e.message}`);
  }
  return out;
}

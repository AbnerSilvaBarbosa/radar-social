// Orquestra uma analise: coleta o perfil, a IA entende o negocio, descobre concorrentes, coleta tudo,
// analisa numeros e sites e gera o relatorio de recomendacoes.
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as C from './collectors.js';
import { accountMetrics, buildInsights, rankPosts } from './analyze.js';
import { askJSON } from './ai.js';
import { findCandidates } from './discover.js';
import { analyzeSite } from './site.js';
import { balance } from './monid.js';
import { buildOwner } from './owners.js';
import { Cancelled, ctx, isCancelled } from './cancel.js';
import { collectAds, daysRunning } from './ads.js';
import type { Account, Job } from '../shared/types.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const JOBS_DIR = path.join(ROOT, 'data', 'jobs');
const jobs = new Map<string, Job>();
const controllers = new Map(); // analises em andamento -> AbortController

export const getJob = (id) => jobs.get(id) || null;

// Analises salvas antes da correcao guardaram a curtida falsa (3) do Instagram: marca e recalcula os numeros.
function migrateHiddenLikes(job) {
  const res = job.result;
  if (!res?.me?.instagram) return false;
  let changed = false;
  for (const a of [res.me, ...(res.competitors || [])]) {
    const posts = a.instagram?.posts || [];
    if (posts.some((p) => p.likes === 3 && !p.likesHidden) || (posts.some((p) => p.likesHidden) && a.metrics?.hiddenLikes === undefined)) {
      C.markHiddenLikes(posts);
      a.instagram.metrics = accountMetrics(a.profile, posts);
      a.metrics = a.instagram.metrics;
      changed = true;
    }
  }
  if (changed) { computeNumbers(job); res.reportStale = true; }
  return changed;
}

export async function loadJob(id) {
  if (jobs.has(id)) return jobs.get(id);
  try {
    const job = JSON.parse(await readFile(path.join(JOBS_DIR, `${id}.json`), 'utf8'));
    if (migrateHiddenLikes(job)) await persist(job).catch(() => {});
    jobs.set(id, job);
    return job;
  } catch {
    return null;
  }
}

// Lista de bloqueio: perfis que o usuario disse que NAO sao concorrentes (por perfil analisado).
const BLOCK_FILE = path.join(ROOT, 'data', 'excluded.json');
async function readBlock() {
  try { return JSON.parse(await readFile(BLOCK_FILE, 'utf8')); } catch { return {}; }
}
export async function blocked(me) { return (await readBlock())[me] || []; }
async function setBlocked(me, handle, on) {
  const all = await readBlock();
  const set = new Set(all[me] || []);
  on ? set.add(handle) : set.delete(handle);
  all[me] = [...set];
  await mkdir(path.dirname(BLOCK_FILE), { recursive: true });
  await writeFile(BLOCK_FILE, JSON.stringify(all));
}

export const activeComps = (job) => (job.result?.competitors || []).filter((c) => !c.excluded);

export async function listJobs() {
  try {
    const files = (await readdir(JOBS_DIR)).filter((f) => f.endsWith('.json'));
    const all = await Promise.all(files.map((f) => readFile(path.join(JOBS_DIR, f), 'utf8').then(JSON.parse)));
    return all
      .filter((j) => j.input?.me)
      .map((j) => ({ id: j.id, createdAt: j.createdAt, status: j.status, me: j.input.me, competitors: j.result?.competitors?.filter((c) => !c.excluded).map((c) => c.handle) || [], cost: j.cost }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 20);
  } catch {
    return [];
  }
}

async function persist(job) {
  await mkdir(JOBS_DIR, { recursive: true });
  await writeFile(path.join(JOBS_DIR, `${job.id}.json`), JSON.stringify(job));
}

/** input: { me, competitors[], objective, platforms[], autoDiscover, maxCompetitors } */
export async function startJob(input) {
  input.excluded = await blocked(input.me);
  const job: Job = { id: randomUUID().slice(0, 8), createdAt: new Date().toISOString(), status: 'running', input, steps: [], cost: 0, result: null };
  jobs.set(job.id, job);
  const ac = new AbortController();
  controllers.set(job.id, ac);
  ctx.run({ signal: ac.signal }, () => run(job))
    .catch((e) => {
      if (e instanceof Cancelled || ac.signal.aborted) { job.status = 'cancelled'; return; }
      job.status = 'error';
      job.error = e.message;
      if (job.result) persist(job); // falha antes de ter resultado (ex.: @ errado) nao polui o historico
    })
    .finally(() => controllers.delete(job.id));
  return job;
}

/** Cancela uma analise (ou uma atualizacao) em andamento e interrompe as chamadas em curso. */
export async function cancelJob(id) {
  const job = jobs.get(id);
  const ac = controllers.get(id);
  if (!job || !ac || job.status !== 'running') return null;
  const isRefresh = !!job.result;
  ac.abort();
  const cost = job.cost;
  if (isRefresh) {
    job.status = 'done';
    job.steps = [];
    job.refreshError = null;
    await persist(job);
  } else {
    job.status = 'cancelled';
    jobs.delete(id);
    await unlink(path.join(JOBS_DIR, `${id}.json`)).catch(() => {});
  }
  return { cost, kind: isRefresh ? 'refresh' : 'analysis' };
}

// Executa uma etapa registrando status/detalhe para a UI acompanhar.
function track(job, phase, label) {
  const s = { phase, label, status: 'running', detail: '' };
  job.steps.push(s);
  return async (fn) => {
    if (isCancelled()) { s.status = 'error'; s.detail = 'cancelado'; throw new Cancelled(); }
    try {
      const r = await fn();
      job.cost += r?.cost || 0;
      if (isCancelled()) { s.status = 'error'; s.detail = 'cancelado'; throw new Cancelled(); }
      const empty = r?.error && !(r.posts?.length || r.results?.length || r.profile || r.candidates?.length || r.score != null);
      s.status = empty ? 'error' : 'done';
      s.detail = r?.error ? String(r.error).slice(0, 140) : r?.source ? `via ${r.source}` : r?.detail || '';
      return r;
    } catch (e) {
      if (e instanceof Cancelled || isCancelled()) { s.status = 'error'; s.detail = 'cancelado'; throw new Cancelled(); }
      s.status = 'error';
      s.detail = String(e.message).slice(0, 140);
      return { error: e.message };
    }
  };
}

export async function collectAccount(job, handle, role, platforms, { pages = 1 } = {}) {
  const on = (p) => platforms.includes(p);
  const t = (label) => track(job, role === 'meu' ? 'Seu perfil' : 'Concorrentes', `${label} @${handle}`);
  const acc: Account = { handle, role, name: handle, profile: null, instagram: { posts: [], metrics: null }, tiktok: null, facebook: null, site: null };

  if (on('instagram')) {
    const pr = await t('Instagram: perfil')(() => C.instagramProfile(handle));
    acc.profile = pr.profile || null;
    if (role === 'meu' && !acc.profile) {
      // Falha rapida: sem o proprio perfil nao ha o que analisar, e um @ errado nao deve gastar tempo nem saldo.
      const notFound = /404|não encontrad|not.?found/i.test(pr.error || '');
      throw new Error(notFound
        ? `O perfil @${handle} não foi encontrado no Instagram. Confira se o @ está escrito certo e se a conta é pública.`
        : `Não consegui carregar o perfil @${handle} agora (${pr.error || 'sem resposta'}). Tente de novo em instantes.`);
    }
    acc.name = acc.profile?.name || handle;
    const po = await t('Instagram: posts')(() => C.instagramPosts(handle, { pages }));
    acc.instagram.posts = po.posts || [];
  }
  acc.instagram.metrics = accountMetrics(acc.profile, acc.instagram.posts);
  acc.metrics = acc.instagram.metrics;

  await Promise.all([
    on('tiktok') &&
      t('TikTok: vídeos')(() => C.tiktokVideos(handle, { pages })).then((r) => {
        acc.tiktok = { posts: r.posts || [], error: r.error, metrics: accountMetrics(null, r.posts || []) };
      }),
    on('facebook') &&
      t('Facebook: página')(() => C.facebookPage(acc.name, handle)).then((r) => {
        acc.facebook = { page: r.page || null, posts: r.posts || [], error: r.error, metrics: accountMetrics(r.page ? { followers: r.page.likes } : null, r.posts || []) };
      }),
    on('ads') &&
      t('Anúncios (Meta)')(async () => {
        const r = await collectAds(acc, { pages: pages > 1 ? 2 : 1 });
        acc.ads = { page: r.page || null, list: r.ads, summary: r.summary || null, error: r.error };
        return { cost: r.cost, results: r.ads, error: r.error, detail: r.summary ? `${r.summary.active} ativos` : '' };
      }),
    acc.profile?.link &&
      t('Site: análise')(async () => {
        const r: any = await analyzeSite(acc.profile.link);
        acc.site = r;
        return r.error ? { error: r.error } : { score: r.score, detail: `nota ${r.score}/100` };
      }),
  ].filter(Boolean));
  return acc;
}

const compact = (a) => ({
  handle: a.handle,
  nome: a.name,
  bio: a.profile?.bio,
  link_bio: a.profile?.link,
  seguidores: a.profile?.followers,
  metricas_instagram: { ...a.instagram.metrics, topHashtags: a.instagram.metrics.topHashtags.slice(0, 6) },
  melhores_posts: rankPosts(a.instagram.posts, { [a.handle]: a.profile?.followers || 0 }, 4).map((p) => ({ tipo: p.type, data: p.postedAt?.slice(0, 10), curtidas: p.likes, comentarios: p.comments, views: p.views, taxa_pct: p.rate, legenda: p.text.slice(0, 220), url: p.url })),
  tiktok: a.tiktok?.posts?.length ? { videos: a.tiktok.posts.length, media_views: a.tiktok.metrics.avgViews, media_curtidas: a.tiktok.metrics.avgLikes, exemplo: a.tiktok.posts[0]?.text.slice(0, 140) } : null,
  facebook: a.facebook?.page ? { curtidas_pagina: a.facebook.page.likes, posts: a.facebook.posts.length, media_engajamento: a.facebook.metrics.avgEngagement } : null,
  anuncios: a.ads?.summary ? { ativos: a.ads.summary.active, total_visto: a.ads.summary.total, no_ar_ha_dias_mais_antigo: a.ads.summary.oldestActiveDays, novos_30d: a.ads.summary.newLast30, formatos: a.ads.summary.formats, ctas: a.ads.summary.ctas, destinos: a.ads.summary.destinos, exemplos_longa_duracao: a.ads.list.filter((x) => a.ads.summary.longRunning.includes(x.id)).slice(0, 3).map((x) => ({ dias: daysRunning(x), formato: x.format, texto: x.body.slice(0, 220), cta: x.cta, destino: x.linkUrl })) } : undefined,
  dono: a.owner?.summary ? { quem: a.owner.summary.quem_e_o_dono, estrutura: a.owner.summary.estrutura } : undefined,
  site: a.site && !a.site.error ? { url: a.site.url, nota: a.site.score, carregamento_ms: a.site.loadMs, titulo: a.site.title, h1: a.site.h1, ctas: a.site.ctas, pixels: a.site.pixels, whatsapp: a.site.whatsapp, formularios: a.site.forms, problemas: a.site.issues, acertos: a.site.wins } : a.site?.error || null,
});

const SYS_BASE = 'Voce e um estrategista senior de marketing digital e inteligencia competitiva no Brasil. Baseie-se exclusivamente nos dados fornecidos; nunca invente numeros, perfis ou fatos. Seja especifico, direto e acionavel.';

async function understandBusiness(me, objective) {
  const data = compact(me);
  return askJSON(
    SYS_BASE,
    `Entenda o negocio deste perfil do Instagram a partir da bio, dos posts e do site.\nObjetivo declarado pelo usuario: ${objective || '(nao informado)'}\n\nDADOS:\n${JSON.stringify({ ...data, legendas_recentes: me.instagram.posts.slice(0, 8).map((p) => p.text.slice(0, 200)) })}\n\nDevolva JSON com as chaves:\n{"negocio": "o que a empresa faz em 1-2 frases","nicho": "nicho de mercado","publico_alvo": "quem compra","ofertas": ["produtos/servicos principais"],"tom_de_voz": "como se comunica","diferenciais_percebidos": ["..."],"termos_busca_concorrentes": ["3 a 4 termos curtos (2-4 palavras) para achar perfis concorrentes no Instagram, no idioma do negocio, sem citar a propria marca"],"palavras_chave_mercado": ["3 a 5 termos para ouvir o mercado no Reddit/Google/TikTok"],"perfil_concorrente_ideal": "como e um bom concorrente para comparar"}`,
  );
}

async function pickCompetitors(me, biz, candidates, manual, max, excluded = []) {
  const slots = Math.max(0, max - manual.length);
  if (!slots || !candidates.length) return [];
  const r = await askJSON(
    SYS_BASE,
    `Escolha os ${slots} melhores concorrentes para comparar com este negocio.\nNEGOCIO: ${JSON.stringify(biz)}\nPERFIL: @${me.handle} (${me.profile?.followers ?? '?'} seguidores) bio: ${me.profile?.bio}\nJA ESCOLHIDOS PELO USUARIO: ${manual.join(', ') || 'nenhum'}\nPERFIS QUE O USUARIO REJEITOU (nao sao concorrentes, nunca escolha nem perfis parecidos com eles): ${excluded.join(', ') || 'nenhum'}\n\nCANDIDATOS (handle, nome, bio):\n${JSON.stringify(candidates)}\n\nCriterios: mesmo mercado e publico, atividade real, empresas (nao pessoas aleatorias, memes ou perfis de outro setor). Misture concorrentes diretos e referencias fortes quando fizer sentido. Use apenas handles da lista.\nJSON: {"concorrentes":[{"handle":"...","tipo":"direto|indireto|referencia","motivo":"1 frase"}]}`,
  );
  const valid = new Set(candidates.map((c) => c.handle));
  return (r.concorrentes || []).filter((c) => valid.has(String(c.handle).toLowerCase())).slice(0, slots).map((c) => ({ ...c, handle: c.handle.toLowerCase() }));
}

function median(a) {
  const s = a.filter((x) => x != null).sort((x, y) => x - y);
  if (!s.length) return null;
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function benchmark(me, comps) {
  const defs: [string, string, (a: any) => any][] = [
    ['followers', 'Seguidores', (a) => a.metrics.followers],
    ['engagementRate', 'Engajamento / seguidor (%)', (a) => a.metrics.engagementRate],
    ['avgLikes', 'Curtidas por post', (a) => a.metrics.avgLikes],
    ['avgComments', 'Comentários por post', (a) => a.metrics.avgComments],
    ['postsPerWeek', 'Posts por semana', (a) => a.metrics.postsPerWeek],
    ['siteScore', 'Nota do site (0-100)', (a) => (a.site && !a.site.error ? a.site.score : null)],
  ];
  const all = [me, ...comps];
  return defs.map(([key, label, f]) => {
    const mine = f(me);
    const vals = all.map((a) => ({ handle: a.handle, v: f(a) })).filter((x) => x.v != null).sort((a, b) => b.v - a.v);
    const med = median(comps.map(f));
    return {
      key,
      label,
      me: mine,
      median: med,
      deltaPct: mine != null && med ? Math.round(((mine - med) / med) * 100) : null,
      rank: mine != null ? vals.findIndex((x) => x.handle === me.handle) + 1 : null,
      total: vals.length,
      leader: vals[0] || null,
    };
  });
}

async function buildReport(job, ctx) {
  const { me, comps, biz, benchmarkRows, listening, objective } = ctx;
  const rejected = job.input.excluded || [];
  const data = {
    objetivo_do_usuario: objective || 'Entender o que os concorrentes fazem de bom e o que eu devo fazer.',
    negocio: biz,
    perfis_rejeitados_pelo_usuario_nao_sao_concorrentes: rejected,
    meu_perfil: compact(me),
    concorrentes: comps.map((c) => ({ ...compact(c), tipo: c.kind, motivo_da_escolha: c.why })),
    benchmark: benchmarkRows.map(({ label, me, median, deltaPct, rank, total, leader }) => ({ metrica: label, eu: me, mediana_concorrentes: median, diferenca_pct: deltaPct, posicao: `${rank}/${total}`, lider: leader?.handle })),
    conversas_mercado: {
      reddit: listening.reddit.slice(0, 8).map((p) => ({ titulo: p.title, sub: p.handle, likes: p.likes, comentarios: p.comments })),
      google: listening.google.slice(0, 10).map((g) => ({ busca: g.query, titulo: g.title, fonte: g.source })),
      tiktok: listening.tiktok.slice(0, 6).map((p) => ({ autor: p.handle, views: p.views, texto: p.text.slice(0, 120) })),
    },
  };
  return askJSON(
    SYS_BASE,
    `Gere o relatorio estrategico para o time de marketing do perfil @${me.handle}. Compare com os concorrentes, explique o que esta funcionando para eles e recomende acoes concretas, inclusive sobre o site (compare nota, problemas, CTAs, pixels e velocidade).\nUse o campo 'anuncios' (Biblioteca de Anuncios da Meta): anuncio ativo ha muitos dias tende a ser vencedor; compare volume, formatos, CTAs e paginas de destino. Quando um concorrente tiver o campo 'dono', use na leitura dele (quem controla, estrutura societaria, idade e porte da empresa). Cite evidencias com @handle e, quando possivel, a URL do post. Se faltar dado, diga que falta em vez de inventar.\n\nDADOS:\n${JSON.stringify(data)}\n\nJSON no formato:\n{"resumo_executivo":"3-5 frases com a leitura geral e a principal prioridade",\n"posicionamento":{"pontos_fortes":["..."],"pontos_fracos":["..."]},\n"concorrentes":[{"handle":"...","leitura":"como ele joga","o_que_funciona":["..."],"ameaca":"baixa|media|alta"}],\n"o_que_esta_funcionando":[{"insight":"...","evidencia":"@handle + numeros + url","como_adaptar":"como o meu perfil pode aplicar"}],\n"acoes_recomendadas":[{"titulo":"...","descricao":"o que fazer, passo a passo curto","prioridade":"alta|media|baixa","impacto":"alto|medio|baixo","esforco":"alto|medio|baixo","prazo":"ex.: esta semana, 30 dias","plataforma":"instagram|tiktok|facebook|site|reddit|google|geral","kpi":"como medir"}],\n"ideias_de_conteudo":[{"formato":"reels|carrossel|foto|video|post","titulo":"...","gancho":"primeira linha/abertura","inspirado_em":"@handle ou tema"}],\n"site":{"leitura":"como meu site se compara","lacunas":["..."],"quick_wins":["..."]},\n"oportunidades_de_mercado":[{"tema":"...","oportunidade":"..."}],\n"riscos":["..."]}\nOrdene acoes_recomendadas da maior para a menor prioridade (maximo 8). Maximo 6 ideias de conteudo.`,
    { timeoutMs: 420000 },
  );
}

function computeNumbers(job) {
  const res = job.result;
  const comps = activeComps(job);
  const accounts = [res.me, ...comps];
  const followers = Object.fromEntries(accounts.map((a) => [a.handle, a.profile?.followers || 0]));
  res.benchmark = comps.length ? benchmark(res.me, comps) : [];
  res.insights = buildInsights(accounts);
  res.topPosts = {
    instagram: rankPosts(accounts.flatMap((a) => a.instagram.posts), followers, 12),
    tiktok: rankPosts(accounts.flatMap((a) => a.tiktok?.posts || []), {}, 8),
    facebook: rankPosts(accounts.flatMap((a) => a.facebook?.posts || []), {}, 8),
  };
}

async function writeReport(job) {
  const res = job.result;
  await track(job, 'Inteligência', 'IA: analisando dados e montando recomendações')(async () => {
    res.report = await buildReport(job, { me: res.me, comps: activeComps(job), biz: res.business, benchmarkRows: res.benchmark, listening: res.listening, objective: job.input.objective });
    res.reportStale = false;
    return { detail: `${res.report.acoes_recomendadas?.length || 0} ações` };
  });
}

async function collectMany(job, chosen, platforms, opts = {}) {
  const out = [];
  for (let i = 0; i < chosen.length; i += 3) {
    const batch = await Promise.all(chosen.slice(i, i + 3).map((c) => collectAccount(job, c.handle, 'concorrente', platforms, opts).then((a) => ({ ...a, kind: c.tipo, why: c.motivo }))));
    out.push(...batch);
  }
  return out;
}

// Donos/socios dos concorrentes (3 por vez). Nunca derruba a analise: erro vira estado do bloco.
async function collectOwners(job, comps) {
  const todo = comps.filter((c) => c.owner?.status !== 'done');
  for (let i = 0; i < todo.length; i += 3) {
    await Promise.all(todo.slice(i, i + 3).map((c) => track(job, 'Concorrentes', `Dono e sócios @${c.handle}`)(async () => {
      try {
        const o = await buildOwner(c, { quick: true });
        c.owner = o;
        return o.status === 'done' ? { cost: o.cost, detail: (o.company?.razao || '').slice(0, 60) } : { detail: 'CNPJ não encontrado no site (dá para informar depois)' };
      } catch (e) {
        c.owner = { status: 'error', error: e.message, at: new Date().toISOString() };
        return { error: e.message };
      }
    })));
  }
}

async function run(job) {
  const { me: meHandle, competitors: manual, objective, platforms, autoDiscover, maxCompetitors } = job.input;
  const excluded = job.input.excluded || [];
  const on = (p) => platforms.includes(p);

  // 1) Seu perfil
  const pages = job.input.depth === 'deep' ? 3 : 1;
  const me = await collectAccount(job, meHandle, 'meu', platforms, { pages });
  job.partial = { me };

  // 2) IA entende o negocio
  let biz = null;
  await track(job, 'Inteligência', 'IA: entendendo o seu negócio')(async () => {
    biz = await understandBusiness(me, objective);
    return { detail: biz.nicho };
  });

  // 3) Concorrentes: manuais + descobertos (respeitando a lista de bloqueio)
  const chosen = manual.map((h) => ({ handle: h, tipo: 'indicado', motivo: 'Indicado por você' }));
  let candidates = [];
  if (autoDiscover && biz?.termos_busca_concorrentes?.length && chosen.length < maxCompetitors) {
    await track(job, 'Inteligência', 'Buscando concorrentes no Instagram')(async () => {
      const r = await findCandidates(biz.termos_busca_concorrentes, new Set([meHandle, ...manual, ...excluded]));
      candidates = r.candidates;
      return { ...r, detail: `${r.candidates.length} candidatos` };
    });
    await track(job, 'Inteligência', 'IA: escolhendo os melhores concorrentes')(async () => {
      const picked = await pickCompetitors(me, biz, candidates, manual, maxCompetitors, excluded);
      chosen.push(...picked);
      return { detail: picked.map((p) => '@' + p.handle).join(', ') || 'nenhum', candidates: picked };
    });
  }
  job.partial.chosen = chosen;

  // 4) Coleta dos concorrentes
  let comps = await collectMany(job, chosen, platforms, { pages });
  const dead = platforms.includes('instagram') ? comps.filter((c) => !c.profile && !c.instagram.posts.length) : [];
  for (const c of dead) job.steps.push({ phase: 'Concorrentes', label: `@${c.handle} ignorado: perfil não encontrado`, status: 'error', detail: 'confira o @' });
  comps = comps.filter((c) => !dead.includes(c));

  // 5) Escuta de mercado (em paralelo com a busca de donos/sócios)
  const ownersP = job.input.owners !== false ? collectOwners(job, comps) : Promise.resolve();
  const terms = [...new Set([...(biz?.palavras_chave_mercado || []).slice(0, 3), me.name].filter(Boolean))].slice(0, 4);
  const listening = { terms, reddit: [], tiktok: [], google: [] };
  await Promise.all(
    terms.flatMap((t, ti) => [
      on('reddit') && track(job, 'Mercado', `Reddit: "${t}"`)(() => C.redditSearch(t)).then((r) => listening.reddit.push(...(r.posts || []))),
      on('tiktok') && ti < 2 && track(job, 'Mercado', `TikTok: "${t}"`)(() => C.tiktokSearch(t)).then((r) => listening.tiktok.push(...(r.posts || []))),
      on('google') && track(job, 'Mercado', `Google: "${t}"`)(() => C.googleSearch(t)).then((r) => listening.google.push(...(r.results || []))),
    ]).filter(Boolean),
  );
  listening.reddit.sort((a, b) => b.likes + b.comments - (a.likes + a.comments));
  listening.tiktok.sort((a, b) => b.views - a.views);
  await ownersP;

  // 6) Numeros + 7) relatorio
  job.result = { me, competitors: comps, business: biz, candidates, listening, report: null, reportStale: false };
  computeNumbers(job);
  await writeReport(job);
  job.result.balanceAfter = await balance();
  job.status = 'done';
  await persist(job);
}

// ---------- edicoes depois da analise pronta ----------
export async function excludeCompetitor(job, handle, on = true) {
  const c = job.result?.competitors.find((x) => x.handle === handle);
  if (!c) return false;
  c.excluded = on;
  await setBlocked(job.input.me, handle, on);
  job.input.excluded = await blocked(job.input.me);
  computeNumbers(job);
  job.result.reportStale = true;
  await persist(job);
  return true;
}

/** Recalcula a IA com as mudancas; opcionalmente troca os excluidos por novos candidatos e adiciona @ manuais. */
export function refreshJob(job, { replace = false, add = [] } = {}) {
  job.status = 'running';
  job.steps = [];
  const ac = new AbortController();
  controllers.set(job.id, ac);
  ctx.run({ signal: ac.signal }, () => refresh(job, { replace, add }))
    .catch((e) => {
      if (e instanceof Cancelled || ac.signal.aborted) return; // cancelJob ja restaurou o estado
      job.status = 'done';
      job.refreshError = e.message;
      persist(job);
    })
    .finally(() => controllers.delete(job.id));
}

async function refresh(job, { replace, add }) {
  const res = job.result;
  const { platforms, maxCompetitors } = job.input;
  const excluded = (job.input.excluded = await blocked(job.input.me));
  const used = new Set([res.me.handle, ...res.competitors.map((c) => c.handle), ...excluded]);
  const chosen = add.filter((h) => !used.has(h)).map((h) => ({ handle: h, tipo: 'indicado', motivo: 'Adicionado por você' }));
  const active = activeComps(job);

  if (replace && active.length + chosen.length < maxCompetitors) {
    // Sem candidatos guardados (analise antiga) ou pool esgotado: busca de novo, ja sem os bloqueados.
    const left = (res.candidates || []).filter((c) => !used.has(c.handle));
    if (left.length < 3 && res.business?.termos_busca_concorrentes?.length) {
      await track(job, 'Inteligência', 'Buscando novos candidatos no Instagram')(async () => {
        const r = await findCandidates(res.business.termos_busca_concorrentes, used);
        res.candidates = [...left, ...r.candidates.filter((c) => !left.some((l) => l.handle === c.handle))];
        return { ...r, detail: `${res.candidates.length} candidatos` };
      });
    }
    await track(job, 'Inteligência', 'IA: escolhendo substitutos')(async () => {
      const pool = (res.candidates || []).filter((c) => !used.has(c.handle) && !chosen.some((x) => x.handle === c.handle));
      const picked = await pickCompetitors(res.me, res.business, pool, [...active.map((c) => c.handle), ...chosen.map((c) => c.handle)], maxCompetitors, excluded);
      chosen.push(...picked);
      return { detail: picked.map((p) => '@' + p.handle).join(', ') || 'nenhum candidato novo' };
    });
  }
  if (chosen.length) {
    const fresh = await collectMany(job, chosen, platforms, { pages: job.input.depth === 'deep' ? 3 : 1 });
    res.competitors.push(...fresh);
    if (job.input.owners !== false) await collectOwners(job, fresh);
  }
  computeNumbers(job);
  await writeReport(job);
  job.refreshError = null;
  job.status = 'done';
  await persist(job);
}

// ---------- Quem esta por tras (donos/socios) de um concorrente ----------
export function discoverOwner(job, handle, { cnpj }: { cnpj?: string } = {}) {
  const acc = job.result?.competitors.find((c) => c.handle === handle) || (job.result?.me.handle === handle ? job.result.me : null);
  if (!acc) return false;
  acc.owner = { status: 'running', at: new Date().toISOString() };
  buildOwner(acc, { cnpj })
    .then((o) => { acc.owner = o; job.cost += o.cost || 0; })
    .catch((e) => { acc.owner = { status: 'error', error: e.message, at: new Date().toISOString() }; })
    .finally(() => persist(job));
  return true;
}

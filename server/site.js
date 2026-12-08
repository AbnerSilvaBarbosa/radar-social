// Analise de site direto no HTML (sem custo): SEO basico, conversao, rastreamento e velocidade de resposta.
const HUBS = /(linktr\.ee|bio\.link|beacons\.ai|lnk\.bio|campsite\.bio|linkin\.bio|taplink|stan\.store|solo\.to|wa\.me|api\.whatsapp|instagram\.com|l\.instagram)/i;
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15 RadarSocial';

const strip = (s) => s.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const attr = (tag, name) => tag.match(new RegExp(`${name}\\s*=\\s*["']([^"']*)["']`, 'i'))?.[1] || '';
const meta = (html, key) => {
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const t = m[0];
    if (attr(t, 'name').toLowerCase() === key || attr(t, 'property').toLowerCase() === key) return attr(t, 'content');
  }
  return '';
};

async function fetchPage(url) {
  const t0 = performance.now();
  const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(15000), headers: { 'user-agent': UA, 'accept-language': 'pt-BR,pt;q=0.9' } });
  const html = (await res.text()).slice(0, 1_500_000);
  return { res, html, ms: Math.round(performance.now() - t0) };
}

export function normalizeUrl(u) {
  if (!u) return null;
  let s = String(u).trim();
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`;
  try {
    return new URL(s).toString();
  } catch {
    return null;
  }
}

export const isHub = (u) => HUBS.test(u || '');

/** Se o link da bio for um agregador, tenta achar o primeiro site proprio listado nele. */
async function resolveBioLink(url) {
  if (!isHub(url)) return { url, hub: null };
  if (/wa\.me|whatsapp|instagram\.com/i.test(url)) return { url: null, hub: url };
  try {
    const { html } = await fetchPage(url);
    for (const m of html.matchAll(/href\s*=\s*["'](https?:\/\/[^"']+)["']/gi)) {
      if (!isHub(m[1]) && !/linktr|cdn|fonts|google|facebook\.com|tiktok\.com|youtube\.com/i.test(m[1])) return { url: m[1], hub: url };
    }
  } catch {}
  return { url: null, hub: url };
}

export async function analyzeSite(rawUrl) {
  const start = normalizeUrl(rawUrl);
  if (!start) return { error: 'sem site na bio' };
  const { url, hub } = await resolveBioLink(start);
  if (!url) return { error: hub ? 'link da bio e agregador/WhatsApp, sem site proprio' : 'sem site', hub };
  let page;
  try {
    page = await fetchPage(url);
  } catch (e) {
    return { url, error: `nao foi possivel abrir o site (${e.message})`, hub };
  }
  const { res, html, ms } = page;
  const finalUrl = res.url || url;
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '').replace(/\s+/g, ' ').trim();
  const description = meta(html, 'description');
  const h1 = [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => strip(m[1])).filter(Boolean).slice(0, 4);
  const h2Count = (html.match(/<h2\b/gi) || []).length;
  const imgs = [...html.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
  const imgsNoAlt = imgs.filter((t) => !attr(t, 'alt').trim()).length;
  const text = strip(html);
  const wordCount = text.split(' ').filter(Boolean).length;
  const scripts = (html.match(/<script\b/gi) || []).length;
  const ctaRe = /(matricul|inscre|compre|comprar|quero|fale|falar|agende|agendar|solicite|saiba mais|garanta|comece|teste|contrat|whatsapp|cadastr|baixar|download)/i;
  const ctas = [...new Set([...html.matchAll(/<(a|button)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((m) => strip(m[2])).filter((t) => t.length > 2 && t.length < 50 && ctaRe.test(t)))].slice(0, 6);
  const pixels = {
    meta: /fbq\(|connect\.facebook\.net\/.*fbevents/i.test(html),
    googleAnalytics: /gtag\(|google-analytics\.com|googletagmanager\.com\/gtag/i.test(html),
    tagManager: /googletagmanager\.com\/gtm/i.test(html),
    tiktok: /analytics\.tiktok\.com|ttq\./i.test(html),
    hotjar: /hotjar/i.test(html),
  };
  const out = {
    url: finalUrl,
    hub,
    status: res.status,
    https: finalUrl.startsWith('https://'),
    loadMs: ms,
    htmlKB: Math.round(html.length / 1024),
    title,
    description,
    h1,
    h2Count,
    canonical: /<link[^>]+rel=["']canonical["']/i.test(html),
    viewport: /<meta[^>]+name=["']viewport["']/i.test(html),
    lang: html.match(/<html[^>]*\blang=["']([^"']+)["']/i)?.[1] || '',
    ogImage: !!meta(html, 'og:image'),
    ogTitle: !!meta(html, 'og:title'),
    schema: /application\/ld\+json/i.test(html),
    images: imgs.length,
    imagesNoAlt: imgsNoAlt,
    scripts,
    forms: (html.match(/<form\b/gi) || []).length,
    whatsapp: /wa\.me|api\.whatsapp\.com|whatsapp:\/\//i.test(html),
    ctas,
    pixels,
    wordCount,
    robotsNoindex: /<meta[^>]+name=["']robots["'][^>]+noindex/i.test(html),
  };
  Object.assign(out, scoreSite(out));
  return out;
}

function scoreSite(s) {
  const issues = [];
  const wins = [];
  let score = 0;
  const add = (ok, pts, okMsg, badMsg) => {
    if (ok) { score += pts; if (okMsg) wins.push(okMsg); } else if (badMsg) issues.push(badMsg);
  };
  add(s.https, 10, null, 'Site sem HTTPS');
  add(s.title.length >= 20 && s.title.length <= 65, 8, 'Titulo bem dimensionado', s.title ? `Titulo com ${s.title.length} caracteres (ideal 20-65)` : 'Sem <title>');
  add(s.description.length >= 70 && s.description.length <= 165, 8, 'Meta description adequada', s.description ? `Meta description com ${s.description.length} caracteres (ideal 70-165)` : 'Sem meta description');
  add(s.h1.length === 1, 8, 'Um H1 claro', s.h1.length === 0 ? 'Sem H1' : 'Mais de um H1');
  add(s.viewport, 8, null, 'Sem meta viewport (risco no mobile)');
  add(s.ogImage && s.ogTitle, 6, 'Preview social configurado (Open Graph)', 'Sem Open Graph: o link compartilhado fica sem imagem/titulo');
  add(s.schema, 4, 'Dados estruturados (schema.org)', 'Sem dados estruturados (schema.org)');
  add(s.canonical, 3, null, 'Sem URL canonica');
  const altOk = s.images ? s.imagesNoAlt / s.images <= 0.1 : true;
  add(altOk, 6, null, `${s.imagesNoAlt} de ${s.images} imagens sem texto alternativo`);
  add(s.loadMs < 1500, 10, 'Resposta rapida', null);
  if (s.loadMs >= 1500 && s.loadMs < 3000) score += 5;
  if (s.loadMs >= 3000) issues.push(`Resposta lenta (${(s.loadMs / 1000).toFixed(1)}s)`);
  const tracking = Object.values(s.pixels).some(Boolean);
  add(tracking, 6, 'Rastreamento instalado', 'Nenhum pixel/analytics detectado');
  add(s.pixels.meta, 3, null, 'Sem Pixel da Meta (sem remarketing no Instagram/Facebook)');
  add(s.ctas.length > 0, 6, 'CTAs claros', 'Nenhum CTA de conversao detectado');
  add(s.forms > 0 || s.whatsapp, 6, 'Canal de conversao (formulario ou WhatsApp)', 'Sem formulario nem WhatsApp na pagina');
  add(s.wordCount >= 150, 4, null, s.wordCount < 50 && s.scripts > 15 ? 'Pouco texto no HTML: site pode depender de JavaScript e prejudicar SEO' : 'Pouco conteudo textual na pagina');
  if (s.robotsNoindex) { score -= 15; issues.push('Pagina marcada como noindex'); }
  return { score: Math.max(0, Math.min(100, score)), issues, wins };
}

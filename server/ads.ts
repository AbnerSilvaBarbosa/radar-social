// Anuncios dos concorrentes na Biblioteca de Anuncios da Meta (via Monid).
import { runEndpoint } from './monid.js';

const FORMATS = { DCO: 'dinâmico', VIDEO: 'vídeo', IMAGE: 'imagem', CAROUSEL: 'carrossel', MULTI_IMAGES: 'carrossel', MULTI_VIDEOS: 'vídeos', DPA: 'catálogo', MEME: 'imagem' };
const brandOf = (acc) => String(acc.name || acc.handle).split(/[|•·—–-]/)[0].trim() || acc.handle;
const slug = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
const text = (v) => (typeof v === 'string' ? v : v?.text || '');

export function normAd(x) {
  const s = x.snapshot || {};
  const c0 = s.cards?.[0] || {};
  return {
    id: String(x.ad_archive_id),
    active: !!x.is_active,
    start: x.start_date || null,
    end: x.end_date || null,
    platforms: Array.isArray(x.publisher_platform) ? x.publisher_platform.map((p) => String(p).toLowerCase()) : [],
    format: FORMATS[s.display_format] || String(s.display_format || '').toLowerCase() || null,
    cards: s.cards?.length || 0,
    variants: x.collation_count || 1,
    body: (text(s.body) || text(c0.body)).trim(),
    title: s.title || c0.title || '',
    cta: s.cta_text || c0.cta_text || '',
    linkUrl: s.link_url || c0.link_url || '',
    thumb: s.images?.[0]?.resized_image_url || s.images?.[0]?.original_image_url || s.videos?.[0]?.video_preview_image_url || c0.resized_image_url || c0.original_image_url || c0.video_preview_image_url || null,
    url: `https://www.facebook.com/ads/library/?id=${x.ad_archive_id}`,
  };
}

export const daysRunning = (ad, now = Date.now() / 1000) => (ad.start ? Math.max(0, Math.round((ad.end && !ad.active ? ad.end - ad.start : now - ad.start) / 86400)) : null);

function tally(list) {
  const c: Record<string, number> = {};
  for (const k of list.filter(Boolean)) c[k] = (c[k] || 0) + 1;
  return Object.entries(c).sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count }));
}

export function summarize(ads, hasMore) {
  const now = Date.now() / 1000;
  const active = ads.filter((a) => a.active);
  const d = active.map((a) => daysRunning(a, now)).filter((x) => x != null).sort((a, b) => a - b);
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return null; } };
  return {
    total: ads.length,
    active: active.length,
    hasMore: !!hasMore,
    oldestActiveDays: d.length ? d.at(-1) : null,
    medianActiveDays: d.length ? d[Math.floor(d.length / 2)] : null,
    newLast7: ads.filter((a) => a.start && now - a.start <= 7 * 86400).length,
    newLast30: ads.filter((a) => a.start && now - a.start <= 30 * 86400).length,
    formats: tally(ads.map((a) => a.format)).slice(0, 5),
    platforms: tally(ads.flatMap((a) => a.platforms)).slice(0, 6),
    ctas: tally(ads.map((a) => a.cta)).slice(0, 4),
    destinos: tally(ads.map((a) => host(a.linkUrl))).slice(0, 4),
    longRunning: [...active].filter((a) => daysRunning(a, now) >= 30).sort((a, b) => daysRunning(b, now) - daysRunning(a, now)).slice(0, 5).map((a) => a.id),
  };
}

async function findPage(acc) {
  if (acc.facebook?.page?.id) return { id: acc.facebook.page.id, name: acc.facebook.page.name, cost: 0 };
  const brand = brandOf(acc);
  // Busca pelo @ (ex.: "minha marca") e pela marca; so aceita pagina LIGADA ao Instagram do perfil,
  // ou, na falta disso, um nome identico a marca. Atribuir anuncios de outra empresa e pior do que nao ter dado.
  const queries = [...new Set([acc.handle.replace(/[._]+/g, ' '), brand])];
  let cost = 0;
  const all = [];
  for (const q of queries) {
    const r = await runEndpoint({ provider: 'litescrape', endpoint: '/facebook/search-pages', query: { query: q, limit: 8, country: 'BR' } });
    cost += r.cost;
    all.push(...(r.output?.pages || []).map((p) => ({ ...p, q })));
  }
  const hit = all.find((p) => String(p.ig_username || '').toLowerCase() === acc.handle);
  if (hit) return { id: String(hit.page_id), name: hit.name, cost };
  const byName = all.filter((p) => p.q === brand && slug(p.name) === slug(brand));
  if (byName.length === 1) return { id: String(byName[0].page_id), name: byName[0].name, cost, uncertain: true };
  return { error: 'Página do Facebook ligada a este perfil não encontrada', cost };
}

/** Coleta ate `pages` paginas (30 anuncios cada) do anunciante. Nunca lanca. */
export async function collectAds(acc, { pages = 1 } = {}) {
  const pg = await findPage(acc);
  let cost = pg.cost || 0;
  if (!pg.id) return { ads: [], cost, error: pg.error };
  const raw = [];
  let cursor, hasMore = false;
  for (let i = 0; i < pages; i++) {
    const r = await runEndpoint({ provider: 'scrapecreators', endpoint: '/facebook-ads/company-ads', query: { pageId: pg.id, country: 'BR', status: 'ALL', ...(cursor ? { cursor } : {}) } });
    cost += r.cost;
    if (!r.ok) { if (!raw.length) return { ads: [], cost, error: r.error, page: pg }; break; }
    raw.push(...(r.output?.results || []));
    cursor = r.output?.cursor;
    hasMore = !!cursor;
    if (!cursor) break;
  }
  const seen = new Set();
  const ads = raw.map(normAd).filter((a) => (seen.has(a.id) ? false : seen.add(a.id)));
  return { ads, cost, page: { id: pg.id, name: pg.name, uncertain: !!pg.uncertain }, summary: summarize(ads, hasMore), error: ads.length ? undefined : 'Nenhum anúncio encontrado para esta página (no Brasil)' };
}

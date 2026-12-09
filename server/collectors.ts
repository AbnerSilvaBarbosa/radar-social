// Coletores por plataforma. Cada um devolve dados normalizados e nunca lanca: erro vira { error }.
import { runEndpoint, runWithFallback } from './monid.js';

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

export const cleanHandle = (h) =>
  String(h || '')
    .trim()
    .replace(/^https?:\/\/(www\.)?(instagram|tiktok)\.com\/@?/i, '')
    .replace(/^@/, '')
    .replace(/[/?#].*$/, '')
    .toLowerCase();

// ---------- Instagram ----------
export async function instagramProfile(handle) {
  const r = await runEndpoint({ provider: 'sft', endpoint: '/free/instagram/profile', body: { handle } });
  if (!r.ok) return { error: r.error, cost: r.cost };
  const o = r.output || {};
  return {
    cost: r.cost,
    profile: {
      handle: o.handle || handle,
      name: o.displayName || handle,
      bio: o.bio || '',
      followers: num(o.followers),
      following: num(o.following),
      postsCount: num(o.posts),
      verified: !!o.verified,
      avatar: o.avatarUrl || null,
      url: o.url || `https://www.instagram.com/${handle}/`,
      link: o.externalUrl || null,
    },
  };
}

// O Instagram entrega `3` como curtida falsa (placeholder) para scrapers em posts recentes ou em colaborações.
// Esse numero nao e real: marca como indisponivel em vez de usar um valor errado nas contas.
export function markHiddenLikes(posts) {
  for (const p of posts) {
    if (p.platform === 'instagram' && p.likes === 3) { p.likes = null; p.likesHidden = true; }
  }
  return posts;
}

const IG_TYPES = { 1: 'foto', 2: 'video', 8: 'carrossel' };

function normSftPosts(o, handle, type?: string) {
  const list = o?.posts || o?.reels || o?.items || [];
  return list.map((p) => ({
    platform: 'instagram',
    id: String(p.id),
    handle,
    url: p.url,
    text: p.text || '',
    type: type || p.mediaType || 'post',
    likes: num(p.likes),
    comments: num(p.comments),
    shares: 0,
    views: num(p.views),
    postedAt: p.postedAt || null,
    thumb: p.thumbnailUrl || null,
  }));
}

function normCreatorsPosts(o, handle) {
  return (o?.items || []).map((p) => ({
    platform: 'instagram',
    id: String(p.id),
    handle,
    url: p.code ? `https://www.instagram.com/p/${p.code}/` : p.url,
    text: p.caption?.text || '',
    type: IG_TYPES[p.media_type] || 'post',
    likes: num(p.like_count),
    comments: num(p.comment_count),
    shares: 0,
    views: num(p.play_count),
    postedAt: p.created_at || (p.taken_at ? new Date(p.taken_at * 1000).toISOString() : null),
    thumb: p.image_versions2?.candidates?.[0]?.url || null,
  }));
}

export async function instagramPosts(handle, { pages = 1 } = {}) {
  let cost = 0;
  if (pages > 1) {
    // Historico profundo: paginas de 12 posts via ScrapeCreators (pago, ~US$ 0,002 por pagina)
    const posts = [];
    let cursor;
    for (let i = 0; i < pages; i++) {
      const r = await runEndpoint({ provider: 'scrapecreators', endpoint: '/instagram/user-posts', query: { handle, ...(cursor ? { next_max_id: cursor } : {}) } });
      cost += r.cost;
      if (!r.ok) break;
      posts.push(...normCreatorsPosts(r.output, handle));
      cursor = r.output?.next_max_id;
      if (!r.output?.more_available || !cursor) break;
    }
    const seen = new Set();
    const uniq = posts.filter((p) => (seen.has(p.id) ? false : seen.add(p.id)));
    if (uniq.length) return { posts: markHiddenLikes(uniq), cost, source: `scrapecreators (${uniq.length} posts)` };
  }
  const a = await runEndpoint({ provider: 'sft', endpoint: '/free/instagram/posts', body: { handle, limit: 12 } });
  cost += a.cost;
  if (a.ok) {
    const posts = normSftPosts(a.output, handle);
    if (posts.length) return { posts: markHiddenLikes(posts), cost, source: 'sft/free/instagram/posts' };
  }
  // Fallback pago (~US$ 0,002): ScrapeCreators
  const b = await runEndpoint({
    provider: 'scrapecreators',
    endpoint: '/instagram/user-posts',
    query: { handle, trim: true },
  });
  cost += b.cost;
  if (b.ok) {
    const posts = normCreatorsPosts(b.output, handle);
    if (posts.length) return { posts: markHiddenLikes(posts), cost, source: 'scrapecreators/instagram/user-posts' };
  }
  return { posts: [], cost, error: `${a.error || 'vazio'} | ${b.error || 'vazio'}` };
}

// ---------- TikTok ----------
function normAweme(v, handle) {
  const st = v.statistics || {};
  return {
    platform: 'tiktok',
    id: String(v.aweme_id),
    handle,
    url: v.url || `https://www.tiktok.com/@${handle}/video/${v.aweme_id}`,
    text: v.desc || '',
    type: v.video?.duration ? 'video' : 'foto',
    likes: num(st.digg_count),
    comments: num(st.comment_count),
    shares: num(st.share_count),
    views: num(st.play_count),
    postedAt: v.create_time ? new Date(v.create_time * 1000).toISOString() : null,
    thumb: v.video?.cover?.url_list?.[0] || v.video?.origin_cover?.url_list?.[0] || null,
  };
}

export async function tiktokVideos(handle, { pages = 1 } = {}) {
  if (pages > 1) {
    let cost = 0;
    const posts = [];
    let cursor;
    for (let i = 0; i < pages; i++) {
      const r = await runEndpoint({ provider: 'scrapecreators', endpoint: '/tiktok/profile-videos', query: { handle, ...(cursor ? { max_cursor: cursor } : {}) } });
      cost += r.cost;
      if (!r.ok) break;
      posts.push(...(r.output?.aweme_list || []).map((v) => normAweme(v, handle)));
      cursor = r.output?.max_cursor;
      if (!r.output?.has_more || !cursor) break;
    }
    if (posts.length) return { posts, cost, source: `scrapecreators (${posts.length} vídeos)` };
  }
  const r = await runEndpoint({ provider: 'sft', endpoint: '/free/tiktok/videos', body: { handle, limit: 10 } });
  if (!r.ok) return { posts: [], error: r.error, cost: r.cost };
  const posts = (r.output?.videos || []).map((v) => ({
    platform: 'tiktok',
    id: String(v.id),
    handle,
    url: v.url,
    text: v.text || '',
    type: v.durationSeconds ? 'video' : 'foto',
    likes: num(v.likes),
    comments: num(v.comments),
    shares: num(v.shares),
    views: num(v.views),
    postedAt: v.postedAt || null,
    thumb: v.thumbnailUrl || null,
  }));
  return { posts, cost: r.cost };
}

export async function tiktokSearch(keyword) {
  const r = await runEndpoint({ provider: 'sft', endpoint: '/free/tiktok/search', body: { query: keyword, limit: 10 } });
  if (!r.ok) return { posts: [], error: r.error, cost: r.cost };
  const list = r.output?.videos || r.output?.posts || [];
  return {
    cost: r.cost,
    posts: list.map((v) => ({
      platform: 'tiktok',
      id: String(v.id),
      handle: v.author?.handle || '',
      url: v.url,
      text: v.text || '',
      type: 'video',
      likes: num(v.likes),
      comments: num(v.comments),
      shares: num(v.shares),
      views: num(v.views),
      postedAt: v.postedAt || null,
      thumb: v.thumbnailUrl || null,
    })),
  };
}

// ---------- Facebook ----------
// Acha a pagina pelo nome e prefere a que esta ligada ao @ do Instagram informado.
export async function facebookPage(name, igHandle) {
  let cost = 0;
  const s = await runEndpoint({
    provider: 'litescrape',
    endpoint: '/facebook/search-pages',
    query: { query: name, limit: 5, country: 'BR' },
  });
  cost += s.cost;
  if (!s.ok) return { posts: [], error: s.error, cost };
  const pages = s.output?.pages || [];
  const page = pages.find((x) => String(x.ig_username || '').toLowerCase() === igHandle) || pages[0];
  if (!page) return { posts: [], error: 'pagina nao encontrada', cost };
  const url = page.page_alias ? `https://www.facebook.com/${page.page_alias}` : `https://www.facebook.com/${page.page_id}`;
  const p = await runEndpoint({ provider: 'scrapecreators', endpoint: '/facebook/profile-posts', query: { url } });
  cost += p.cost;
  const info = { name: page.name, id: String(page.page_id), url, likes: num(page.likes), category: page.category || null, verified: !!page.verification };
  if (!p.ok) return { posts: [], error: p.error, cost, page: info };
  const posts = (p.output?.posts || []).map((x) => ({
    platform: 'facebook',
    id: String(x.id),
    handle: igHandle,
    url: x.url,
    text: x.text || '',
    type: x.videoDetails && Object.keys(x.videoDetails).length ? 'video' : 'post',
    likes: num(x.reactionCount),
    comments: num(x.commentCount),
    shares: num(x.share_count),
    views: num(x.videoViewCount),
    postedAt: x.creation_time || (x.publishTime ? new Date(Number(x.publishTime) * 1000).toISOString() : null),
    thumb: x.image || null,
  }));
  return { cost, page: info, posts, error: posts.length ? undefined : 'pagina sem posts publicos' };
}

// ---------- Reddit ----------
export async function redditSearch(query) {
  const r = await runEndpoint({ provider: 'sft', endpoint: '/free/reddit/search', body: { query, limit: 10 } });
  if (!r.ok) return { posts: [], error: r.error, cost: r.cost };
  return {
    cost: r.cost,
    posts: (r.output?.posts || []).map((p) => ({
      platform: 'reddit',
      id: String(p.id),
      handle: p.subreddit ? `r/${p.subreddit}` : '',
      url: p.url,
      title: p.title,
      text: p.text || '',
      likes: num(p.likes),
      comments: num(p.comments),
      postedAt: p.postedAt || null,
      query,
    })),
  };
}

// ---------- Google ----------
export async function googleSearch(query) {
  const r = await runWithFallback(
    [
      { provider: 'mrscraper', endpoint: '/serp/google', body: { query, region: 'br', language: 'pt' } },
      { provider: 'litescrape', endpoint: '/google/search', query: { query, country: 'br', language: 'pt' } },
    ],
    (o) => (o?.organic || o?.results || []).length > 0,
  );
  if (!r.ok) return { results: [], error: r.error, cost: r.cost };
  const list = r.output.organic || r.output.results || [];
  return {
    cost: r.cost,
    results: list.slice(0, 10).map((x, i) => ({
      position: i + 1,
      title: x.title,
      url: x.link || x.url,
      source: x.source || '',
      description: x.description || x.snippet || '',
      query,
    })),
  };
}

// ---------- Comentarios de um post (sob demanda, endpoints gratuitos) ----------
export async function postComments(platform, url) {
  const map = {
    instagram: { endpoint: '/free/instagram/comments', body: { post: url, limit: 30 } },
    tiktok: { endpoint: '/free/tiktok/comments', body: { video: url, limit: 30 } },
  };
  const m = map[platform];
  if (!m) return { error: 'Comentários só estão disponíveis para Instagram e TikTok.', comments: [] };
  const r = await runEndpoint({ provider: 'sft', ...m });
  if (!r.ok) return { error: r.error, comments: [], cost: r.cost };
  const raw = r.output?.comments || r.output?.items || (Array.isArray(r.output) ? r.output : []);
  const comments = raw
    .map((c) => ({ author: c.author?.handle || c.author?.displayName || c.author || '', text: c.text || '', likes: num(c.likes), replies: num(c.replies), postedAt: c.postedAt || null }))
    .filter((c) => c.text)
    .sort((a, b) => b.likes - a.likes);
  return { comments, cost: r.cost, cached: r.cached };
}

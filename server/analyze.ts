// Metricas de comparacao e insights em portugues, calculados sem IA (deterministicos e baratos).
import type { Bucket } from '../shared/types.ts';
const TZ = 'America/Sao_Paulo';
const DAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];

const eng = (p) => (p.likes || 0) + (p.comments || 0) + (p.shares || 0);
const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

function localParts(iso) {
  const d = new Date(iso);
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', hour: '2-digit', hour12: false });
  const parts = Object.fromEntries(fmt.formatToParts(d).map((p) => [p.type, p.value]));
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday);
  return { weekday: wd, hour: Number(parts.hour) % 24 };
}

function topKey(counter: Record<string, { score: number; n: number }>) {
  let best: { key: string; score: number; n: number } | null = null;
  for (const [k, v] of Object.entries(counter)) if (!best || v.score > best.score) best = { key: k, ...v };
  return best;
}

export function hashtags(posts, n = 8) {
  const c: Record<string, number> = {};
  for (const p of posts)
    for (const t of new Set<string>((p.text || '').toLowerCase().match(/#[\p{L}\p{N}_]+/gu) || []))
      c[t] = (c[t] || 0) + 1;
  return Object.entries(c)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([tag, count]) => ({ tag, count }));
}

export function accountMetrics(profile, allPosts) {
  // Posts com curtidas indisponiveis ficam fora das medias de curtida/engajamento (nao da pra calcular certo).
  const posts = allPosts.filter((p) => !p.likesHidden);
  const hiddenLikes = allPosts.length - posts.length;
  const followers = profile?.followers || 0;
  const withDate = posts.filter((p) => p.postedAt).sort((a, b) => new Date(b.postedAt).getTime() - new Date(a.postedAt).getTime());
  const likes = avg(posts.map((p) => p.likes));
  const comments = avg(posts.map((p) => p.comments));
  const engagement = avg(posts.map(eng));
  let perWeek = null;
  const allDated = allPosts.filter((p) => p.postedAt).sort((a, b) => new Date(b.postedAt).getTime() - new Date(a.postedAt).getTime());
  if (allDated.length >= 2) {
    const span = (new Date(allDated[0].postedAt).getTime() - new Date(allDated.at(-1).postedAt).getTime()) / 86400000;
    if (span > 0) perWeek = round(((allDated.length - 1) / span) * 7);
  }
  const byDay: Record<string, Bucket> = {};
  const byHour: Record<string, Bucket> = {};
  for (const p of withDate) {
    const { weekday, hour } = localParts(p.postedAt);
    const e = eng(p);
    for (const [map, k] of [[byDay, DAYS[weekday]], [byHour, `${String(hour).padStart(2, '0')}h`]] as [Record<string, Bucket>, string][]) {
      map[k] ||= { score: 0, n: 0 };
      map[k].score += e;
      map[k].n++;
    }
  }
  for (const m of [byDay, byHour]) for (const v of Object.values(m)) v.score = v.score / v.n;
  const byType: Record<string, Bucket> = {};
  for (const p of posts) {
    byType[p.type] ||= { score: 0, n: 0 };
    byType[p.type].score += eng(p);
    byType[p.type].n++;
  }
  for (const v of Object.values(byType)) v.score = v.score / v.n;

  return {
    followers,
    postsAnalyzed: allPosts.length,
    hiddenLikes,
    avgLikes: Math.round(likes),
    avgComments: Math.round(comments),
    avgViews: Math.round(avg(allPosts.map((p) => p.views).filter(Boolean))),
    avgEngagement: Math.round(engagement),
    engagementRate: followers && posts.length ? round((engagement / followers) * 100, 2) : null,
    postsPerWeek: perWeek,
    avgCaptionLength: Math.round(avg(posts.map((p) => (p.text || '').length))),
    bestDay: withDate.length >= 4 ? topKey(byDay)?.key : null,
    bestHour: withDate.length >= 4 ? topKey(byHour)?.key : null,
    bestType: Object.keys(byType).length > 1 ? topKey(byType)?.key : null,
    topHashtags: hashtags(posts),
  };
}

/** Rankeia posts de varias contas; quando ha seguidores, normaliza pela base de cada conta. */
export function rankPosts(posts, followersByHandle, limit = 12) {
  return posts
    .map((p) => {
      const f = followersByHandle[p.handle] || 0;
      if (p.likesHidden) return { ...p, engagement: null, rate: null };
      return { ...p, engagement: eng(p), rate: f ? round((eng(p) / f) * 100, 3) : null };
    })
    .sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1) || (b.engagement ?? -1) - (a.engagement ?? -1))
    .slice(0, limit);
}

const fmt = (n) => new Intl.NumberFormat('pt-BR').format(n);

export function buildInsights(accounts) {
  const out = [];
  const withRate = accounts.filter((a) => a.metrics.engagementRate != null && a.metrics.postsAnalyzed > 0);
  const mine = accounts.find((a) => a.role === 'meu');
  const rivals = accounts.filter((a) => a.role !== 'meu');

  if (withRate.length >= 2) {
    const best = [...withRate].sort((a, b) => b.metrics.engagementRate - a.metrics.engagementRate)[0];
    out.push(`@${best.handle} tem o maior engajamento por seguidor (${best.metrics.engagementRate}%) entre os perfis analisados.`);
  }
  const freq = accounts.filter((a) => a.metrics.postsPerWeek != null);
  if (freq.length >= 2) {
    const top = [...freq].sort((a, b) => b.metrics.postsPerWeek - a.metrics.postsPerWeek)[0];
    out.push(`@${top.handle} e quem posta com mais frequencia: ~${top.metrics.postsPerWeek} posts por semana.`);
  }
  if (mine && rivals.length) {
    const m = mine.metrics;
    for (const r of rivals) {
      const x = r.metrics;
      if (m.followers && x.followers) {
        const ratio = x.followers / m.followers;
        if (ratio >= 1.5) out.push(`@${r.handle} tem ${round(ratio)}x a sua audiencia (${fmt(x.followers)} vs ${fmt(m.followers)} seguidores).`);
      }
      if (m.engagementRate != null && x.engagementRate != null && x.engagementRate > m.engagementRate * 1.2)
        out.push(`@${r.handle} engaja ${round(x.engagementRate / m.engagementRate)}x mais por seguidor que @${mine.handle}. Vale estudar os posts de maior destaque dele.`);
      if (m.postsPerWeek != null && x.postsPerWeek != null && x.postsPerWeek > m.postsPerWeek * 1.3)
        out.push(`@${r.handle} posta mais que voce (${x.postsPerWeek} vs ${m.postsPerWeek} por semana).`);
    }
  }
  for (const a of accounts) {
    const m = a.metrics;
    if (m.bestType && m.bestDay) out.push(`@${a.handle}: formato que mais rende e ${m.bestType}; melhor dia ${m.bestDay}${m.bestHour ? ` por volta das ${m.bestHour}` : ''}.`);
  }
  return out;
}

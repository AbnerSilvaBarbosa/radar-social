// Monitoramento recorrente: tira "fotos" periodicas da analise, calcula o que mudou e pede a IA um resumo.
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { activeComps, collectAccount, loadJob } from './jobs.js';
import { askJSON } from './ai.js';
import { daysRunning } from './ads.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'data', 'monitors');
export const FREQ = { daily: 86400e3, weekly: 7 * 86400e3, monthly: 30 * 86400e3 };
const running = new Set();
const file = (id) => path.join(DIR, `${id}.json`);

async function load(id) {
  try { return JSON.parse(await readFile(file(id), 'utf8')); } catch { return { jobId: id, enabled: false, frequency: 'weekly', snapshots: [], runs: [], totalCost: 0 }; }
}
async function save(m) {
  await mkdir(DIR, { recursive: true });
  await writeFile(file(m.jobId), JSON.stringify(m));
}

// ---------- snapshots ----------
function accSnap(a) {
  const m = a.metrics || {};
  return {
    handle: a.handle, role: a.role, name: a.name,
    followers: a.profile?.followers ?? null, following: a.profile?.following ?? null, postsCount: a.profile?.postsCount ?? null,
    fbLikes: a.facebook?.page?.likes ?? null,
    engagementRate: m.engagementRate ?? null, postsPerWeek: m.postsPerWeek ?? null, avgLikes: m.avgLikes ?? null, avgComments: m.avgComments ?? null, avgViews: m.avgViews ?? null,
    siteScore: a.site && !a.site.error ? a.site.score : null,
    adsActive: a.ads?.summary?.active ?? null, adsTotal: a.ads?.summary?.total ?? null,
    activeAdIds: (a.ads?.list || []).filter((x) => x.active).map((x) => x.id),
    posts: (a.instagram?.posts || []).slice(0, 40).map((p) => ({ id: p.id, url: p.url, likes: p.likes, likesHidden: !!p.likesHidden, comments: p.comments, views: p.views, postedAt: p.postedAt, type: p.type, text: (p.text || '').slice(0, 140), thumb: p.thumb })),
  };
}
const snapshotFromJob = (job) => ({ at: job.createdAt, baseline: true, accounts: [job.result.me, ...activeComps(job)].map(accSnap) });

// ---------- diff ----------
function diffAccount(p, c, fresh) {
  const d: Record<string, any> = { handle: c.handle, role: c.role, name: c.name, followers: c.followers };
  if (p?.followers != null && c.followers != null) {
    d.followersDelta = c.followers - p.followers;
    d.followersPct = p.followers ? +(((c.followers - p.followers) / p.followers) * 100).toFixed(2) : null;
  }
  const prevIds = new Set((p?.posts || []).map((x) => x.id));
  const avgEng = (p?.avgLikes || 0) + (p?.avgComments || 0);
  d.newPosts = p?.posts?.length
    ? c.posts.filter((x) => !prevIds.has(x.id)).map((x) => x.likesHidden ? { ...x, engagement: null, rate: null, viral: false } : ({ ...x, engagement: x.likes + x.comments, rate: c.followers ? +(((x.likes + x.comments) / c.followers) * 100).toFixed(3) : null, viral: avgEng > 0 && x.likes + x.comments >= avgEng * 2 }))
    : [];
  for (const k of ['engagementRate', 'postsPerWeek', 'siteScore', 'adsActive']) {
    if (p?.[k] != null && c[k] != null && p[k] !== c[k]) d[k] = { from: p[k], to: c[k] };
  }
  if (p?.adsActive != null && c.adsActive != null) {
    const before = new Set(p.activeAdIds || []), now = new Set(c.activeAdIds || []);
    const list = fresh?.ads?.list || [];
    d.adsStarted = [...now].filter((id) => !before.has(id)).map((id) => list.find((a) => a.id === id)).filter(Boolean).map((a) => ({ id: a.id, body: a.body.slice(0, 180), format: a.format, cta: a.cta, linkUrl: a.linkUrl, thumb: a.thumb, url: a.url }));
    d.adsStopped = [...before].filter((id) => !now.has(id)).length;
  }
  return d;
}

function alertsOf(diffs) {
  const out = [];
  for (const d of diffs) {
    const who = `@${d.handle}${d.role === 'meu' ? ' (você)' : ''}`;
    if (d.followersPct != null && Math.abs(d.followersPct) >= 1) out.push({ tone: d.followersDelta < 0 ? 'red' : 'green', text: `${who} ${d.followersDelta > 0 ? 'ganhou' : 'perdeu'} ${Math.abs(d.followersDelta).toLocaleString('pt-BR')} seguidores (${d.followersPct > 0 ? '+' : ''}${d.followersPct}%)` });
    for (const p of d.newPosts.filter((x) => x.viral)) out.push({ tone: d.role === 'meu' ? 'green' : 'amber', text: `${who} publicou um post acima do normal (${p.likes.toLocaleString('pt-BR')} curtidas)`, url: p.url });
    if (d.adsStarted?.length >= 3) out.push({ tone: 'amber', text: `${who} iniciou ${d.adsStarted.length} anúncios novos` });
    if (d.siteScore && Math.abs(d.siteScore.to - d.siteScore.from) >= 10) out.push({ tone: d.siteScore.to < d.siteScore.from ? 'red' : 'green', text: `Site de ${who}: nota ${d.siteScore.from} → ${d.siteScore.to}` });
    if (d.postsPerWeek && d.postsPerWeek.from > 0 && Math.abs(d.postsPerWeek.to - d.postsPerWeek.from) / d.postsPerWeek.from >= 0.5) out.push({ tone: 'amber', text: `${who} mudou o ritmo: ${d.postsPerWeek.from} → ${d.postsPerWeek.to} posts/semana` });
  }
  return out;
}

async function aiSummary(job, diffs, alerts) {
  const compactD = diffs.map((d) => ({ conta: `@${d.handle}`, papel: d.role === 'meu' ? 'eu' : 'concorrente', seguidores: d.followers, variacao_seguidores: d.followersDelta, novos_posts: d.newPosts.slice(0, 3).map((p) => ({ curtidas: p.likes, comentarios: p.comments, viral: p.viral, tipo: p.type, texto: p.text })), anuncios_novos: (d.adsStarted || []).slice(0, 3).map((a) => ({ formato: a.format, texto: a.body, cta: a.cta, destino: a.linkUrl })), anuncios_pausados: d.adsStopped, mudancas: { engajamento: d.engagementRate, posts_semana: d.postsPerWeek, nota_site: d.siteScore, anuncios_ativos: d.adsActive } }));
  return askJSON(
    'Voce e um analista de inteligencia competitiva em marketing digital no Brasil. Use apenas os dados fornecidos. Seja breve e acionavel.',
    `Resuma o que mudou desde a ultima coleta para o time de marketing do perfil @${job.result.me.handle} (negocio: ${job.result.business?.nicho || 'n/d'}).\nALERTAS: ${JSON.stringify(alerts.map((a) => a.text))}\nMUDANCAS POR CONTA: ${JSON.stringify(compactD)}\nJSON: {"resumo":"2-4 frases com o principal movimento do mercado","destaques":[{"conta":"@...","titulo":"...","detalhe":"o que aconteceu e por que importa"}],"para_agir":["1-3 acoes concretas para esta semana"]}`,
    { timeoutMs: 180000 },
  );
}

// ---------- execucao ----------
export async function runMonitor(jobId, { manual = false } = {}) {
  if (running.has(jobId)) return false;
  running.add(jobId);
  const m = await load(jobId);
  m.running = true; m.lastError = null;
  await save(m);
  try {
    const job = await loadJob(jobId);
    if (!job?.result) throw new Error('Análise não encontrada');
    if (!m.snapshots.length) m.snapshots.push(snapshotFromJob(job));
    const tmp = { steps: [], cost: 0 };
    const targets = [job.result.me, ...activeComps(job)];
    const fresh = [];
    for (let i = 0; i < targets.length; i += 3) {
      fresh.push(...(await Promise.all(targets.slice(i, i + 3).map((a) => collectAccount(tmp, a.handle, a.role, job.input.platforms, { pages: 1 })))));
    }
    const cur = { at: new Date().toISOString(), accounts: fresh.map(accSnap) };
    const prev = m.snapshots.at(-1);
    const diffs = cur.accounts.map((c, i) => diffAccount(prev.accounts.find((x) => x.handle === c.handle), c, fresh[i]));
    const alerts = alertsOf(diffs);
    let summary = null;
    if (alerts.length || diffs.some((d) => d.newPosts.length || d.adsStarted?.length)) summary = await aiSummary(job, diffs, alerts).catch(() => null);
    m.snapshots.push(cur);
    if (m.snapshots.length > 120) m.snapshots.splice(1, m.snapshots.length - 120);
    m.runs.push({ at: cur.at, manual, cost: tmp.cost, diffs, alerts, summary, errors: tmp.steps.filter((s) => s.status === 'error').map((s) => `${s.label}: ${s.detail}`).slice(0, 6) });
    if (m.runs.length > 120) m.runs.shift();
    m.lastRunAt = cur.at;
    m.totalCost = (m.totalCost || 0) + tmp.cost;
  } catch (e) {
    m.lastError = e.message;
  } finally {
    m.running = false;
    m.nextRunAt = m.enabled ? new Date(Date.now() + FREQ[m.frequency]).toISOString() : null;
    await save(m);
    running.delete(jobId);
  }
  return true;
}

export async function setMonitor(jobId, { enabled, frequency }) {
  const job = await loadJob(jobId);
  if (!job?.result) throw new Error('Análise não encontrada');
  const m = await load(jobId);
  if (frequency && FREQ[frequency]) m.frequency = frequency;
  if (typeof enabled === 'boolean') m.enabled = enabled;
  if (m.enabled && !m.snapshots.length) m.snapshots.push(snapshotFromJob(job)); // ponto zero: a propria analise
  m.nextRunAt = m.enabled ? new Date(Date.now() + FREQ[m.frequency]).toISOString() : null;
  await save(m);
  return publicMonitor(m);
}

export const isRunning = (id) => running.has(id);

export async function getMonitor(jobId) { return publicMonitor(await load(jobId)); }

function publicMonitor(m) {
  return {
    jobId: m.jobId, enabled: !!m.enabled, frequency: m.frequency, running: !!m.running || running.has(m.jobId), nextRunAt: m.nextRunAt || null, lastRunAt: m.lastRunAt || null, lastError: m.lastError || null, totalCost: m.totalCost || 0,
    snapshots: m.snapshots.map((s) => ({ at: s.at, baseline: !!s.baseline, accounts: s.accounts.map(({ posts, activeAdIds, ...rest }) => rest) })),
    runs: m.runs.slice(-30).reverse(),
  };
}

// ---------- agendador (processo precisa estar no ar) ----------
async function tick() {
  let files = [];
  try { files = await readdir(DIR); } catch { return; }
  for (const f of files.filter((x) => x.endsWith('.json'))) {
    const m = JSON.parse(await readFile(path.join(DIR, f), 'utf8'));
    if (m.running && !running.has(m.jobId)) { m.running = false; await save(m); } // sobrou de uma queda do servidor
    if (m.enabled && !running.has(m.jobId) && m.nextRunAt && new Date(m.nextRunAt) <= new Date()) await runMonitor(m.jobId).catch(() => {});
  }
}
export function startScheduler() {
  setTimeout(tick, 20000);
  setInterval(tick, 5 * 60 * 1000);
}

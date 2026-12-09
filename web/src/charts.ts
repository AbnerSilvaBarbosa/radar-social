// Dashboard de posts: gráficos em SVG/HTML puro, sem bibliotecas. Funções puras (string -> string).
import { esc, fmt, date, safeUrl } from './util.js';

export const PALETTE = ['#98a2b3', '#b692f6', '#7cd4fd', '#fdb022', '#f670c7', '#6ce9a6', '#f97066', '#a3e635'];
export const ME_COLOR = '#6941c6';
export const METRICS = { rate: 'Engajamento relativo (%)', likes: 'Curtidas', comments: 'Comentários', views: 'Visualizações' };

const DAYS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
const PERIODS: [string, string, number, number][] = [['Madrugada', '0–6h', 0, 6], ['Manhã', '6–12h', 6, 12], ['Tarde', '12–18h', 12, 18], ['Noite', '18–24h', 18, 24]];
const TZ = 'America/Sao_Paulo';
const WEEK = 7 * 86400000;

const postsOf = (a, tab) => (tab === 'instagram' ? a.instagram.posts : a[tab]?.posts || []);
const baseOf = (a, tab) => (tab === 'facebook' ? a.facebook?.page?.likes || 0 : a.profile?.followers || 0);
const metricsOf = (a, tab) => (tab === 'instagram' ? a.metrics : a[tab]?.metrics);
const eng = (p) => (p.likes || 0) + (p.comments || 0) + (p.shares || 0);
const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };

export function valueOf(p, base, key) {
  if (p.likesHidden && (key === 'rate' || key === 'likes')) return null;
  if (key === 'rate') return base ? (eng(p) / base) * 100 : null;
  if (key === 'views') return p.views > 0 ? p.views : null;
  return p[key] ?? 0;
}
export const fmtVal = (v, key) => (v == null ? '–' : key === 'rate' ? `${v.toLocaleString('pt-BR', { maximumFractionDigits: v < 1 ? 3 : 2 })}%` : fmt(Math.round(v)));

export function localDH(iso) {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', hour: '2-digit', hour12: false }).formatToParts(new Date(iso));
  const g = (t) => f.find((x) => x.type === t)?.value;
  return { d: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(g('weekday')), h: Number(g('hour')) % 24 };
}

/** Prepara um registro por conta com os valores da métrica escolhida. */
export function prep(job, pf) {
  const r = job.result;
  const accs = [r.me, ...r.competitors.filter((c) => !c.excluded)];
  const key = pf.metric || 'rate';
  const entries = accs.map((a, i) => {
    const base = baseOf(a, pf.tab);
    const vals = postsOf(a, pf.tab).map((p) => ({ p, v: valueOf(p, base, key) })).filter((x) => x.v != null);
    const top = vals.reduce((b, x) => (!b || x.v > b.v ? x : b), null);
    return { acc: a, me: a.role === 'meu', color: a.role === 'meu' ? ME_COLOR : PALETTE[i % PALETTE.length], base, posts: postsOf(a, pf.tab), vals, avg: mean(vals.map((x) => x.v)), top, m: metricsOf(a, pf.tab) };
  });
  return { entries: entries.filter((e) => e.posts.length), key, all: entries };
}

const empty = (msg) => `<div class="empty">${esc(msg)}</div>`;
const dcard = (title, sub, body, cls = '') => `<section class="dc ${cls}"><header><h3>${title}</h3>${sub ? `<p class="sub">${sub}</p>` : ''}</header>${body}</section>`;

// ---------- 1. Resumo ----------
export function kpiStrip({ entries, key }) {
  const me = entries.find((e) => e.me);
  const rivals = entries.filter((e) => !e.me && e.top);
  if (!entries.length) return '';
  const best = [...rivals].sort((a, b) => b.top.v - a.top.v)[0];
  const ranked = [...entries].filter((e) => e.vals.length).sort((a, b) => b.avg - a.avg);
  const myRank = me ? ranked.findIndex((e) => e.me) + 1 : 0;
  const ratio = me?.top && best ? best.top.v / (me.top.v || 1) : null;
  return `<div class="dkpis">
    <div class="dk"><span>Posts analisados</span><b>${entries.reduce((n, e) => n + e.posts.length, 0)}</b><small>${entries.length} perfis</small></div>
    <div class="dk me"><span>Seu melhor post</span><b>${me?.top ? fmtVal(me.top.v, key) : '–'}</b><small>${me?.top ? `<a href="#" data-act="post" data-arg="${esc(me.top.p.platform)}|${esc(me.top.p.id)}">ver post</a>` : 'sem dados'}</small></div>
    <div class="dk"><span>Melhor do mercado</span><b>${best ? fmtVal(best.top.v, key) : '–'}</b><small>${best ? `@${esc(best.acc.handle)}${ratio ? ` · ${ratio.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}× o seu` : ''}` : 'sem concorrentes'}</small></div>
    <div class="dk"><span>Sua posição (média)</span><b>${myRank ? `${myRank}º` : '–'}</b><small>${myRank ? `de ${ranked.length} perfis` : 'sem dados'}</small></div>
  </div>`;
}

// ---------- 2. Ranking por média ----------
export function rankBars({ entries, key }) {
  const list = entries.filter((e) => e.vals.length).sort((a, b) => b.avg - a.avg);
  if (!list.length) return empty('Sem dados para esta métrica.');
  const max = list[0].avg || 1;
  const med = median(list.filter((e) => !e.me).map((e) => e.avg));
  return `<div class="hbars">${list.map((e, i) => `<div class="hb ${e.me ? 'me' : ''}" data-act="drill" data-arg="acc|${esc(e.acc.handle)}" tabindex="0" role="button" title="Ver os posts de @${esc(e.acc.handle)}"><span class="hl"><span class="hn">@${esc(e.acc.handle)}</span>${e.me ? '<em>você</em>' : ''}</span><span class="ht"><i style="--w:${((e.avg / max) * 100).toFixed(1)}%;--d:${i * 70}ms;${e.me ? '' : `background:${e.color}`}"></i>${med ? `<u style="left:${Math.min(100, (med / max) * 100).toFixed(1)}%" title="mediana dos concorrentes"></u>` : ''}</span><b>${fmtVal(e.avg, key)}</b></div>`).join('')}</div>
  ${med ? `<p class="legend-note"><u></u> mediana dos concorrentes: ${fmtVal(med, key)}</p>` : ''}`;
}

// ---------- 3. Campeões ----------
export function champions({ entries, key }) {
  const list = entries.filter((e) => e.top).sort((a, b) => b.top.v - a.top.v);
  if (!list.length) return empty('Sem posts nesta plataforma.');
  const mine = list.find((e) => e.me)?.top.v;
  return `<div class="champs">${list.map((e, i) => {
    const p = e.top.p;
    return `<article class="champ ${e.me ? 'me' : ''}" data-act="post" data-arg="${esc(p.platform)}|${esc(p.id)}" tabindex="0" role="button">
      <span class="pos">${i + 1}º</span>${p.thumb ? `<div class="cth"><img loading="lazy" referrerpolicy="no-referrer" src="${esc(p.thumb)}" alt="" onerror="this.remove()"></div>` : '<div class="cth"></div>'}
      <div class="cbody"><b>@${esc(e.acc.handle)}${e.me ? ' <em>você</em>' : ''}</b><strong>${fmtVal(e.top.v, key)}</strong>
      <small>${mine && !e.me ? `${(e.top.v / (mine || 1)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}× o seu melhor` : date(p.postedAt)}</small></div></article>`;
  }).join('')}</div>`;
}

// ---------- 4/5. Linhas ----------
export function lineChart(series, { yFmt = (v) => String(Math.round(v)), id = 'c', unit = '', xIsWeek = false } = {}) {
  const live = series.filter((s) => s.pts.length > 1);
  if (!live.length) return empty('Poucos posts com data para traçar a linha.');
  const W = 1000, H = 280, L = 48, R = 14, T = 12, B = 28;
  const all = live.flatMap((s) => s.pts);
  const t0 = Math.min(...all.map((p) => p.t)), t1 = Math.max(...all.map((p) => p.t));
  const ymax = (Math.max(...all.map((p) => p.y)) || 1) * 1.15;
  const x = (t) => L + ((t - t0) / (t1 - t0 || 1)) * (W - L - R);
  const y = (v) => T + (1 - v / ymax) * (H - T - B);
  const grid = [0, 0.5, 1].map((f) => `<line x1="${L}" x2="${W - R}" y1="${y(ymax * f)}" y2="${y(ymax * f)}" class="gl"/><text x="${L - 8}" y="${y(ymax * f) + 4}" class="gt" text-anchor="end">${esc(yFmt(ymax * f))}</text>`).join('');
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => `<text x="${L + f * (W - L - R)}" y="${H - 8}" class="gt" text-anchor="middle">${new Date(t0 + f * (t1 - t0)).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '')}</text>`).join('');
  const line = (s) => s.pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.y).toFixed(1)}`).join('');
  const paths = [...live].sort((a, b) => a.me - b.me).map((s, i) => {
    const d = line(s);
    const area = s.me ? `<path d="${d}L${x(s.pts.at(-1).t)},${H - B}L${x(s.pts[0].t)},${H - B}Z" fill="url(#a-${id})" class="area"/>` : '';
    return `${area}<path d="${d}" class="ln ${s.me ? 'me' : ''}" style="--d:${i * 90}ms" pathLength="1" ${s.me ? `stroke="url(#l-${id})"` : `stroke="${s.color}"`}/>`;
  }).join('');
  const dots = live.flatMap((s) => s.pts.map((p) => `<circle cx="${x(p.t).toFixed(1)}" cy="${y(p.y).toFixed(1)}" r="${s.me ? 3.5 : 2.5}" fill="${s.color}" class="pt" data-h="${esc(s.handle)}" data-t="${p.t}" data-l="${esc(`${yFmt(p.y)}${unit}`)}" data-pa="${esc(p.pa || '')}" data-th="${esc(p.th || '')}" data-tx="${esc(p.tx || '')}" data-w="${xIsWeek ? 1 : 0}"/>`)).join('');
  return `<div class="chart-wrap"><svg viewBox="0 0 ${W} ${H}" class="chart" role="img">
    <defs><linearGradient id="l-${id}" x1="0" x2="1"><stop offset="0" stop-color="#7a5af8"/><stop offset=".5" stop-color="#2e90fa"/><stop offset="1" stop-color="#ee46bc"/></linearGradient>
    <linearGradient id="a-${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#7a5af8" stop-opacity=".22"/><stop offset="1" stop-color="#7a5af8" stop-opacity="0"/></linearGradient></defs>
    ${grid}${ticks}${paths}${dots}</svg><div class="tip" hidden></div></div>
    <div class="legend">${live.map((s) => `<span><i style="background:${s.color}"></i>@${esc(s.handle)}${s.me ? ' (você)' : ''}</span>`).join('')}</div>`;
}

export function trendChart({ entries, key }) {
  const series = entries.map((e) => ({
    handle: e.acc.handle, me: e.me, color: e.color,
    pts: e.vals.filter((x) => x.p.postedAt).map((x) => ({ t: new Date(x.p.postedAt).getTime(), y: x.v, pa: `${x.p.platform}|${x.p.id}`, th: x.p.thumb || '', tx: (x.p.text || '').slice(0, 90) })).sort((a, b) => a.t - b.t),
  }));
  return lineChart(series, { yFmt: (v) => fmtVal(v, key), id: 'trend' });
}

export function cadenceChart({ entries }) {
  const dated = entries.map((e) => ({ e, ts: e.posts.filter((p) => p.postedAt).map((p) => new Date(p.postedAt).getTime()) })).filter((x) => x.ts.length);
  if (!dated.length) return empty('Sem datas de publicação.');
  const all = dated.flatMap((x) => x.ts);
  const t0 = Math.min(...all), t1 = Math.max(...all);
  const weeks = Math.min(26, Math.max(2, Math.ceil((t1 - t0) / WEEK) + 1));
  const start = t1 - (weeks - 1) * WEEK;
  const series = dated.map(({ e, ts }) => {
    const counts = Array(weeks).fill(0);
    ts.forEach((t) => { const i = Math.floor((t - start) / WEEK); if (i >= 0 && i < weeks) counts[i]++; });
    return { handle: e.acc.handle, me: e.me, color: e.color, pts: counts.map((c, i) => ({ t: start + i * WEEK, y: c })) };
  });
  return lineChart(series, { yFmt: (v) => v.toLocaleString('pt-BR', { maximumFractionDigits: 0 }), unit: ' posts', id: 'cad', xIsWeek: true });
}

// ---------- 6. Heatmap dia x período ----------
function heatGrid(entriesSubset, key) {
  const cells = Array.from({ length: 7 }, () => Array.from({ length: 4 }, () => ({ s: 0, n: 0 })));
  for (const e of entriesSubset) {
    if (!e.avg) continue;
    for (const { p, v } of e.vals) {
      if (!p.postedAt) continue;
      const { d, h } = localDH(p.postedAt);
      const c = cells[d][PERIODS.findIndex(([, , a, b]) => h >= a && h < b)];
      c.s += v / e.avg; c.n++;
    }
  }
  const vals = cells.flat().filter((c) => c.n).map((c) => c.s / c.n);
  if (!vals.length) return null;
  return { cells, max: Math.max(...vals), total: cells.flat().reduce((n, c) => n + c.n, 0) };
}

function heatHtml(g, title, scope) {
  if (!g) return `<div class="heatbox"><h4>${title}</h4>${empty('Poucos posts com data.')}</div>`;
  let best = null;
  g.cells.forEach((row, d) => row.forEach((c, pi) => { if (c.n && (!best || c.s / c.n > best.v)) best = { d, pi, v: c.s / c.n }; }));
  const body = g.cells.map((row, d) => `<div class="hrow"><span class="hd">${DAYS[d]}</span>${row.map((c, pi) => {
    const v = c.n ? c.s / c.n : 0;
    const a = c.n ? 0.12 + 0.88 * (v / g.max) : 0;
    const isBest = best && best.d === d && best.pi === pi;
    return `<span class="hc ${isBest ? 'best' : ''} ${c.n ? '' : 'none'}" ${c.n ? `data-act="drill" data-arg="slot|${d}|${pi}|${scope}" tabindex="0" role="button"` : ''} style="--a:${a.toFixed(2)}" title="${c.n ? `${c.n} post(s) · ${v.toFixed(1)}× a média` : 'sem posts'}">${c.n ? `${v.toFixed(1)}×` : ''}</span>`;
  }).join('')}</div>`).join('');
  return `<div class="heatbox"><h4>${title} <small>${g.total} posts</small></h4>
    <div class="hrow hhead"><span class="hd"></span>${PERIODS.map(([n, r]) => `<span class="hh">${n}<small>${r}</small></span>`).join('')}</div>${body}
    ${best ? `<p class="sub">Melhor janela: <b>${DAYS[best.d]} · ${PERIODS[best.pi][0].toLowerCase()}</b> (${best.v.toFixed(1)}× a média de cada perfil)</p>` : ''}</div>`;
}

export function heatmaps({ entries }, key) {
  const market = heatGrid(entries, key);
  const mine = heatGrid(entries.filter((e) => e.me), key);
  return `<div class="two heats">${heatHtml(market, 'Mercado (todos os perfis)', 'all')}${heatHtml(mine && mine.total >= 5 ? mine : null, 'Seu perfil', 'me')}</div>
  <p class="sub">Clique numa célula para ver os posts. Cada célula é o desempenho médio dos posts naquele dia/horário em relação à média do próprio perfil, então contas grandes não dominam. 1,0× é o normal.</p>`;
}

// ---------- 7. Formatos ----------
export function formatBars({ entries }) {
  const rows: Record<string, { all: number[]; mine: number[] }> = {};
  for (const e of entries) {
    if (!e.avg) continue;
    for (const { p, v } of e.vals) {
      const t = p.type || 'post';
      rows[t] ||= { all: [], mine: [] };
      rows[t].all.push(v / e.avg);
      if (e.me) rows[t].mine.push(v / e.avg);
    }
  }
  const list = Object.entries(rows).map(([t, r]) => ({ t, n: r.all.length, all: mean(r.all), mine: r.mine.length ? mean(r.mine) : null, nm: r.mine.length })).sort((a, b) => b.all - a.all);
  if (list.length < 2) return empty('Só um formato nos dados — sem o que comparar.');
  const max = Math.max(...list.flatMap((r) => [r.all, r.mine || 0]), 1);
  return `<div class="fbars">${list.map((r, i) => `<div class="fb" data-act="drill" data-arg="fmt|${esc(r.t)}" tabindex="0" role="button" title="Ver os posts deste formato"><span class="fl">${esc(r.t)} <small>${r.n} posts</small></span>
    <div class="fbb"><div class="bl"><i style="--w:${((r.all / max) * 100).toFixed(1)}%;--d:${i * 70}ms"></i><b>${r.all.toFixed(1)}×</b><small>mercado</small></div>
    <div class="bl me"><i style="--w:${(((r.mine || 0) / max) * 100).toFixed(1)}%;--d:${i * 70 + 40}ms"></i><b>${r.mine != null ? r.mine.toFixed(1) + '×' : '–'}</b><small>você${r.nm ? ` (${r.nm})` : ''}</small></div></div></div>`).join('')}</div>
  <p class="sub">Desempenho do formato em relação à média de cada perfil (1,0× = normal).</p>`;
}

// ---------- 8. Posicionamento ----------
export function positioning({ all }, tab) {
  const pts = all.map((e) => ({ e, x: e.m?.postsPerWeek, y: e.m?.engagementRate, f: e.base })).filter((p) => p.x != null && p.y != null);
  if (pts.length < 2) return empty('Esta plataforma não tem base de seguidores/ritmo suficiente para o mapa. Veja o Instagram.');
  const W = 1000, H = 340, L = 56, R = 24, T = 18, B = 40;
  const xmax = Math.max(...pts.map((p) => p.x)) * 1.2 || 1, ymax = Math.max(...pts.map((p) => p.y)) * 1.2 || 1;
  const fmax = Math.max(...pts.map((p) => p.f)) || 1;
  const x = (v) => L + (v / xmax) * (W - L - R), y = (v) => T + (1 - v / ymax) * (H - T - B);
  const mx = median(pts.filter((p) => !p.e.me).map((p) => p.x)), my = median(pts.filter((p) => !p.e.me).map((p) => p.y));
  const grid = [0, 0.5, 1].map((f) => `<line x1="${L}" x2="${W - R}" y1="${y(ymax * f)}" y2="${y(ymax * f)}" class="gl"/><text x="${L - 8}" y="${y(ymax * f) + 4}" class="gt" text-anchor="end">${(ymax * f).toFixed(ymax < 1 ? 2 : 1)}%</text>`).join('')
    + [0, 0.5, 1].map((f) => `<text x="${x(xmax * f)}" y="${H - 20}" class="gt" text-anchor="middle">${(xmax * f).toFixed(1)}</text>`).join('')
    + `<text x="${(L + W - R) / 2}" y="${H - 4}" class="gt" text-anchor="middle">posts por semana →</text><text x="12" y="${H / 2}" class="gt" transform="rotate(-90 12 ${H / 2})" text-anchor="middle">engajamento por seguidor →</text>`;
  const med = (mx != null && my != null) ? `<line x1="${x(mx)}" x2="${x(mx)}" y1="${T}" y2="${H - B}" class="gl dash"/><line x1="${L}" x2="${W - R}" y1="${y(my)}" y2="${y(my)}" class="gl dash"/>` : '';
  const bubbles = [...pts].sort((a, b) => b.f - a.f).map((p) => {
    const r = 9 + Math.sqrt(p.f / fmax) * 24;
    return `<g class="bub" data-act="drill" data-arg="acc|${esc(p.e.acc.handle)}" tabindex="0" role="button"><circle cx="${x(p.x).toFixed(1)}" cy="${y(p.y).toFixed(1)}" r="${r.toFixed(1)}" fill="${p.e.color}" fill-opacity="${p.e.me ? 0.85 : 0.45}" stroke="${p.e.color}" stroke-width="${p.e.me ? 3 : 1.5}"><title>@${esc(p.e.acc.handle)} · ${p.x} posts/sem · ${p.y}% · ${fmt(p.f)} seguidores</title></circle>
      <text x="${x(p.x).toFixed(1)}" y="${(y(p.y) - r - 6).toFixed(1)}" class="bl-t ${p.e.me ? 'me' : ''}" text-anchor="middle">@${esc(p.e.acc.handle)}</text></g>`;
  }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="chart scatter" role="img" aria-label="Mapa de posicionamento">${grid}${med}${bubbles}</svg>
  <p class="sub">O tamanho da bolha é a audiência. As linhas tracejadas são a mediana dos concorrentes: <b>acima e à direita</b> = posta mais e engaja mais que o mercado.</p>`;
}

// ---------- Dashboard completo ----------
export function dashboard(job, pf) {
  const d = prep(job, pf);
  if (!d.entries.length) return empty('Nenhum post coletado nesta plataforma.');
  const m = METRICS[d.key];
  const noViews = d.key === 'views' && !d.entries.some((e) => e.vals.length);
  return `${noViews ? '<div class="banner"><div><b>Sem visualizações nesta plataforma.</b><span>Escolha outra métrica acima.</span></div></div>' : ''}
  ${kpiStrip(d)}
  <div class="dash-grid">
    ${dcard('Quem mais entrega', `Média de <b>${m.toLowerCase()}</b> por post · clique numa barra para ver os posts`, rankBars(d))}
    ${dcard('Formatos que funcionam', 'Mercado vs. você · clique para ver os posts', formatBars(d))}
    ${dcard('Post campeão de cada perfil', 'Clique para ver os detalhes', champions(d), 'wide')}
    ${dcard('Tendência ao longo do tempo', `<b>${m}</b> de cada post. Passe o mouse para ver o post e clique para abrir`, trendChart(d), 'wide')}
    ${dcard('Ritmo de publicação', 'Posts por semana', cadenceChart(d), 'wide')}
    ${dcard('Melhores dias e horários', 'Quando os posts rendem acima da média', heatmaps(d, d.key), 'wide')}
    ${dcard('Mapa de posicionamento', 'Frequência × engajamento × audiência · clique numa bolha para ver os posts', positioning(d, pf.tab), 'wide')}
  </div>`;
}

// ---------- Drill: posts por tras de um numero ----------
export function drillPosts(job, pf, kind, val) {
  const d = prep(job, pf);
  const [a1, a2, a3] = String(val).split('|');
  let rows = [];
  let title = '', sub = '';
  if (kind === 'acc') {
    const e = d.entries.find((x) => x.acc.handle === val);
    rows = (e?.vals || []).map((x) => ({ ...x, e }));
    title = `Posts de @${val}`; sub = `Ordenados por ${METRICS[d.key].toLowerCase()}.`;
  } else if (kind === 'fmt') {
    rows = d.entries.flatMap((e) => e.vals.filter((x) => (x.p.type || 'post') === a1 || (x.p.type || 'post') === val.replace(/^fmt\|/, '')).map((x) => ({ ...x, e })));
    title = `Posts em formato ${val}`; sub = 'De todos os perfis, ordenados pela métrica escolhida.';
  } else if (kind === 'slot') {
    const dd = +a1, pi = +a2, scope = a3;
    const [pn, pr, lo, hi] = PERIODS[pi];
    rows = d.entries.filter((e) => scope === 'all' || e.me).flatMap((e) => e.vals.filter((x) => { if (!x.p.postedAt) return false; const t = localDH(x.p.postedAt); return t.d === dd && t.h >= lo && t.h < hi; }).map((x) => ({ ...x, e })));
    title = `${DAYS[dd]} · ${pn.toLowerCase()} (${pr})`; sub = scope === 'all' ? 'Posts de todos os perfis nessa janela.' : 'Seus posts nessa janela.';
  }
  const posts = rows.sort((a, b) => b.v - a.v).map(({ p, e }) => ({ ...p, rate: e.base && !p.likesHidden ? +((eng(p) / e.base) * 100).toFixed(3) : null }));
  return { title, sub, posts: posts.slice(0, 48) };
}

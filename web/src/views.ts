// Renderizadores puros (string HTML). Sem acesso a DOM, para poderem ser testados fora do navegador.
import { esc, fmt, date, safeUrl, initials } from './util.js';
import { dashboard, METRICS, drillPosts, lineChart, PALETTE, ME_COLOR } from './charts.js';
export { esc, fmt, date, safeUrl, initials };

const ICONS = {
  plus: 'M12 5v14M5 12h14',
  home: 'M3 11l9-8 9 8M5 10v10h14V10',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0',
  users: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21a7 7 0 0114 0M17 3.5a4 4 0 010 7M22 21a7 7 0 00-4-6.3',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M9 9.5h.01',
  globe: 'M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18',
  chat: 'M21 12a8 8 0 01-11.5 7.2L4 20l1-4.5A8 8 0 1121 12z',
  spark: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 15l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z',
  dots: 'M12 5h.01M12 12h.01M12 19h.01',
  link: 'M14 4h6v6M20 4l-9 9M18 14v5H5V6h5',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  up: 'M12 19V5M6 11l6-6 6 6',
  down: 'M12 5v14M6 13l6 6 6-6',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4',
  clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2',
  heart: 'M12 20s-7-4.6-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.4-7 10-7 10z',
  msg: 'M4 5h16v11H9l-5 4z',
  play: 'M7 4l13 8-13 8z',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  folder: 'M3 6h6l2 2h10v11H3z',
  gear: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z',
  target: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 16a4 4 0 100-8 4 4 0 000 8zM12 12h.01',
};
export const icon = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[n] || ''}"/></svg>`;

export const activeComps = (r) => (r.competitors || []).filter((c) => !c.excluded);

export const pill = (text, tone = 'gray', dot = true) => `<span class="pill ${tone}">${dot ? '<i></i>' : ''}${esc(text)}</span>`;
const PRIO = { alta: 'red', media: 'amber', baixa: 'gray', alto: 'red', medio: 'amber', baixo: 'gray' };
const THREAT = { alta: 'red', media: 'amber', baixa: 'green' };

export function avatar(acc, size = 40) {
  const src = acc?.profile?.avatar;
  const ini = initials(acc?.name || acc?.handle);
  return `<span class="av" style="--s:${size}px">${src ? `<img src="${esc(src)}" alt="" referrerpolicy="no-referrer" data-ini="${esc(ini)}" loading="lazy">` : `<b>${esc(ini)}</b>`}</span>`;
}

// Numero que anima ate o valor no navegador; o texto final ja vai no HTML.
export const num = (v, opts: Record<string, any> = {}) => (v == null ? '–' : `<span data-count="${v}" data-dec="${opts.dec ?? 0}" data-suffix="${esc(opts.suffix || '')}">${opts.dec ? v.toLocaleString('pt-BR', { minimumFractionDigits: opts.dec, maximumFractionDigits: opts.dec }) : fmt(v)}${esc(opts.suffix || '')}</span>`);

export const card = (inner, cls = '', i = 0) => `<section class="card rise ${cls}" style="--i:${i}">${inner}</section>`;
export const cardHead = (title, sub = '', right = '') => `<header class="card-h"><div><h2>${title}</h2>${sub ? `<p class="sub">${sub}</p>` : ''}</div>${right}</header>`;
export const empty = (msg) => `<div class="empty">${esc(msg)}</div>`;

export function menu(items) {
  return `<div class="menu-wrap"><button class="kebab" data-menu aria-label="Ações">${icon('dots')}</button><div class="menu" role="menu">${items
    .map((it) => (it.href ? `<a role="menuitem" href="${safeUrl(it.href)}" target="_blank" rel="noopener">${icon(it.icon || 'link')}${esc(it.label)}</a>` : `<button role="menuitem" class="${it.danger ? 'danger' : ''}" data-act="${esc(it.act)}" data-arg="${esc(it.arg || '')}">${icon(it.icon || 'user')}${esc(it.label)}</button>`))
    .join('')}</div></div>`;
}

export function staleBanner(job) {
  if (!job.result?.reportStale) return '';
  return `<div class="banner rise">${icon('spark')}<div><b>Você mudou a lista de concorrentes.</b><span>Os números já foram recalculados. As recomendações da IA ainda consideram a lista antiga.</span></div><div class="bn-a"><button class="btn sm2" data-act="refresh" data-arg="">Atualizar recomendações</button><button class="btn sm2 primary" data-act="refresh" data-arg="replace">Atualizar e buscar substituto</button></div></div>`;
}

// ---------- Nova analise ----------
export function setupBanner(st) {
  if (!st) return '';
  const miss = [!st.monid?.authenticated && 'a chave do Monid (dados das redes)', !st.ai?.ready && 'uma IA (análise e recomendações)'].filter(Boolean);
  if (!miss.length) return '';
  return `<div class="banner rise">${icon('gear')}<div><b>Falta configurar antes de analisar.</b><span>Conecte ${miss.join(' e ')}.</span></div><div class="bn-a"><button class="btn sm2 primary" data-view="settings">Abrir configurações</button></div></div>`;
}

export function newView({ history = [], draft = {}, setup = null }: { history?: any[]; draft?: Record<string, any>; setup?: any }) {
  const plats = { instagram: 'Instagram', tiktok: 'TikTok', facebook: 'Facebook', ads: 'Anúncios (Meta)', reddit: 'Reddit', google: 'Google' };
  const chips = (draft.competitors || []).map((h, i) => `<span class="chip">@${esc(h)}<button data-act="rm-comp" data-arg="${i}" aria-label="remover">×</button></span>`).join('');
  return `
  ${setupBanner(setup)}
  ${card(`
    <div class="hero-form">
      <div class="eyebrow">${icon('spark')} Radar com IA</div>
      <h2 class="big">Qual perfil você quer analisar?</h2>
      <p class="sub">Informe o seu @ no Instagram. A IA entende o seu negócio, encontra concorrentes, compara números e site, e diz o que fazer.</p>
      <label class="field">Seu perfil
        <div class="input-pre"><span>@</span><input id="me" placeholder="seuperfil" value="${esc(draft.me || '')}" autocomplete="off" autocapitalize="off" spellcheck="false" /></div>
      </label>
      <label class="field">O que você quer que a IA faça? <em>(opcional)</em>
        <textarea id="objective" rows="3" placeholder="Ex.: Quero vender mais pós-graduações. Descubra quem são meus concorrentes, o que está dando certo para eles e como está o meu site perto do deles.">${esc(draft.objective || '')}</textarea>
      </label>
      <div class="split">
        <div>
          <div class="lbl">Concorrentes que você já conhece <em>(opcional)</em></div>
          <div class="row"><div class="input-pre grow"><span>@</span><input id="comp" placeholder="adicione e aperte Enter" autocomplete="off" autocapitalize="off" spellcheck="false" /></div><button class="btn ghost" data-act="add-comp">Adicionar</button></div>
          <div class="chips">${chips}</div>
        </div>
        <div>
          <div class="lbl">Descoberta automática</div>
          <label class="switch"><input type="checkbox" id="auto" ${draft.autoDiscover === false ? '' : 'checked'}><i></i><span>A IA procura concorrentes pra mim</span></label>
          <label class="switch sw2"><input type="checkbox" id="owners" ${draft.owners === false ? '' : 'checked'}><i></i><span>Descobrir donos e sócios dos concorrentes <small class="muted">(CNPJ, grátis)</small></span></label>
          <div class="seg" id="max" role="radiogroup" aria-label="Quantidade de concorrentes">
            ${[3, 4, 5].map((n) => `<button data-act="max" data-arg="${n}" class="${(draft.maxCompetitors || 4) === n ? 'on' : ''}">${n}</button>`).join('')}<span class="muted">concorrentes</span>
          </div>
        </div>
      </div>
      <div class="lbl">Profundidade do histórico</div>
      <div class="seg2 depth" role="radiogroup">${[['quick', 'Rápido', '12 posts por perfil, grátis'], ['deep', 'Profundo', '36 posts por perfil, cerca de US$ 0,01 cada']].map(([k, n, h]) => `<button data-act="depth" data-arg="${k}" class="${(draft.depth || 'quick') === k ? 'on' : ''}" title="${h}">${n}</button>`).join('')}</div>
      <p class="sub" id="depth-hint">${(draft.depth || 'quick') === 'deep' ? '36 posts por perfil (mais tendência e histórico), cerca de US$ 0,01 por perfil.' : '12 posts por perfil, sem custo. Dá para começar assim.'}</p>
      <div class="lbl">Onde buscar</div>
      <div class="plats">${Object.entries(plats).map(([k, v]) => `<label class="tog"><input type="checkbox" value="${k}" ${draft.platforms ? (draft.platforms.includes(k) ? 'checked' : '') : 'checked'}><span>${v}</span></label>`).join('')}</div>
      <div class="foot"><span class="muted" id="msg"></span><button class="btn primary lg" id="go">Analisar ${icon('spark')}</button></div>
    </div>`, 'hero', 0)}
  ${history.length ? card(`${cardHead('Análises anteriores', 'Abra uma análise já feita sem gastar nada.')}<div class="scroll"><table class="tbl"><thead><tr><th>Perfil</th><th>Concorrentes</th><th>Data</th><th>Custo</th><th></th></tr></thead><tbody>${history
    .map((j) => `<tr data-act="open" data-arg="${j.id}" class="clickable"><td><b>@${esc(j.me)}</b></td><td class="muted">${esc(j.competitors.map((c) => '@' + c).join(', ') || '–')}</td><td class="muted">${new Date(j.createdAt).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</td><td>${pill(j.status === 'done' ? `US$ ${j.cost.toFixed(3)}` : j.status, j.status === 'done' ? 'green' : j.status === 'running' ? 'blue' : 'red')}</td><td class="r">${menu([{ label: 'Abrir análise', act: 'open', arg: j.id, icon: 'folder' }, { href: `/api/jobs/${j.id}`, label: 'Baixar JSON', icon: 'link' }])}</td></tr>`)
    .join('')}</tbody></table></div>`, '', 1) : ''}`;
}

// ---------- Progresso ----------
export const stepLi = (s, i) => `<li class="s-${s.status}" data-i="${i}" data-s="${esc(s.status + '|' + s.detail)}"><span class="dot">${s.status === 'done' ? icon('check') : s.status === 'error' ? '×' : '<i class="spin"></i>'}</span><span>${esc(s.label)}</span><span class="d">${esc(s.detail)}</span></li>`;
export const progressPct = (job) => Math.min(96, 8 + job.steps.filter((s) => s.status !== 'running').length * 3.2);

export function runningView(job) {
  const phases = [...new Set(job.steps.map((s) => s.phase))];
  const me = job.partial?.me || job.result?.me;
  return `<div id="run-root">
  ${card(`${cardHead(job.result ? 'Atualizando…' : 'Analisando…', 'Isso leva alguns minutos. Você pode acompanhar cada etapa abaixo.', `<span class="rrow"><span class="pill blue" id="run-cost"><i></i>US$ ${job.cost.toFixed(4)}</span><button class="btn sm2 danger" data-act="cancel-job">${job.result ? 'Cancelar atualização' : 'Cancelar análise'}</button></span>`)}
    <div class="bar"><i id="run-bar" style="width:${progressPct(job)}%"></i></div>`, '', 0)}
  <div id="run-hero">${me?.profile ? card(profileHero(me, null), '', 1) : ''}</div>
  ${card(`<div id="run-steps">${phases.map((ph) => `<div class="phase" data-ph="${esc(ph)}"><h3>${esc(ph)}</h3><ul class="steps">${job.steps.map((s, i) => (s.phase === ph ? stepLi(s, i) : '')).join('')}</ul></div>`).join('')}</div>`, '', 2)}
  </div>`;
}

// ---------- Perfil (hero) ----------
export function profileHero(a, bench) {
  const p = a.profile;
  const row = (key) => bench?.find((b) => b.key === key);
  const tile = (label, key, value, opts = {}) => {
    const b = row(key);
    const d = b?.deltaPct;
    return `<div class="kpi"><div class="k-l">${label}</div><div class="k-v">${value == null ? '–' : num(value, opts)}</div>${d != null ? `<div class="k-d">${pill(`${d > 0 ? '+' : ''}${d}% vs mediana`, d >= 0 ? 'green' : 'red', false)}${b.rank ? `<span class="muted">${b.rank}º de ${b.total}</span>` : ''}</div>` : '<div class="k-d"></div>'}</div>`;
  };
  return `
    <div class="me-wrap">
      <div class="me-id">${avatar(a, 72)}
        <div><div class="me-n">${esc(a.name)} ${p?.verified ? '<span class="vf" title="Verificado">✔</span>' : ''}</div>
        <div class="muted">@${esc(a.handle)} · ${pill('Seu perfil', 'purple', false)}</div>
        <p class="bio">${esc(p?.bio || 'Perfil não carregado')}</p>
        ${p?.link ? `<a class="lnk" href="${safeUrl(p.link)}" target="_blank" rel="noopener">${icon('link')}${esc(p.link.replace(/^https?:\/\/(www\.)?/, '').slice(0, 48))}</a>` : ''}</div>
      </div>
      <div class="kpis">
        ${tile('Seguidores', 'followers', a.metrics.followers)}
        ${tile('Engajamento por seguidor', 'engagementRate', a.metrics.engagementRate, { dec: 2, suffix: '%' })}
        ${tile('Posts por semana', 'postsPerWeek', a.metrics.postsPerWeek, { dec: 1 })}
        ${tile('Nota do site', 'siteScore', a.site && !a.site.error ? a.site.score : null)}
      </div>
    </div>`;
}

// ---------- Grafico ----------
const SERIES_COLORS = ['#98a2b3', '#b692f6', '#7cd4fd', '#fdb022', '#f670c7', '#6ce9a6'];

export function chartData(accounts) {
  return accounts
    .map((a, i) => ({
      handle: a.handle,
      me: a.role === 'meu',
      color: a.role === 'meu' ? '#6941c6' : SERIES_COLORS[i % SERIES_COLORS.length],
      pts: a.instagram.posts
        .filter((p) => p.postedAt && a.profile?.followers && !p.likesHidden)
        .map((p) => ({ t: new Date(p.postedAt).getTime(), y: ((p.likes + p.comments) / a.profile.followers) * 100, url: p.url, pa: `instagram|${p.id}`, th: p.thumb || '', tx: (p.text || '').slice(0, 90) }))
        .sort((x, y) => x.t - y.t),
    }))
    .filter((s) => s.pts.length > 1);
}

export function chartSvg(accounts) {
  const series = chartData(accounts);
  if (!series.length) return empty('Sem posts com data suficientes para o gráfico.');
  const W = 1000, H = 300, L = 44, R = 12, T = 12, B = 28;
  const all = series.flatMap((s) => s.pts);
  const t0 = Math.min(...all.map((p) => p.t)), t1 = Math.max(...all.map((p) => p.t));
  const ymax = Math.max(...all.map((p) => p.y)) * 1.15 || 1;
  const x = (t) => L + ((t - t0) / (t1 - t0 || 1)) * (W - L - R);
  const y = (v) => T + (1 - v / ymax) * (H - T - B);
  const grid = [0, 0.5, 1].map((f) => `<line x1="${L}" x2="${W - R}" y1="${y(ymax * f)}" y2="${y(ymax * f)}" class="gl"/><text x="${L - 8}" y="${y(ymax * f) + 4}" class="gt" text-anchor="end">${(ymax * f).toFixed(ymax < 1 ? 2 : 1)}%</text>`).join('');
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => `<text x="${L + f * (W - L - R)}" y="${H - 8}" class="gt" text-anchor="middle">${new Date(t0 + f * (t1 - t0)).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '')}</text>`).join('');
  const line = (s) => s.pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.y).toFixed(1)}`).join('');
  const paths = [...series].sort((a, b) => a.me - b.me).map((s, i) => {
    const d = line(s);
    const area = s.me ? `<path d="${d}L${x(s.pts.at(-1).t)},${H - B}L${x(s.pts[0].t)},${H - B}Z" fill="url(#gArea)" class="area"/>` : '';
    return `${area}<path d="${d}" class="ln ${s.me ? 'me' : ''}" style="--c:${s.color};--d:${i * 90}ms" pathLength="1" ${s.me ? 'stroke="url(#gLine)"' : `stroke="${s.color}"`}/>`;
  }).join('');
  const dots = series.flatMap((s) => s.pts.map((p) => `<circle cx="${x(p.t).toFixed(1)}" cy="${y(p.y).toFixed(1)}" r="${s.me ? 3.5 : 2.5}" fill="${s.color}" class="pt" data-h="${esc(s.handle)}" data-l="${p.y.toFixed(2)}%" data-t="${p.t}" data-pa="${esc(p.pa || '')}" data-th="${esc(p.th || '')}" data-tx="${esc(p.tx || '')}"/>`)).join('');
  return `<div class="chart-wrap"><svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="Engajamento por post ao longo do tempo">
    <defs><linearGradient id="gLine" x1="0" x2="1"><stop offset="0" stop-color="#7a5af8"/><stop offset=".5" stop-color="#2e90fa"/><stop offset="1" stop-color="#ee46bc"/></linearGradient>
    <linearGradient id="gArea" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#7a5af8" stop-opacity=".22"/><stop offset="1" stop-color="#7a5af8" stop-opacity="0"/></linearGradient></defs>
    ${grid}${ticks}${paths}${dots}</svg><div class="tip" hidden></div></div>
    <div class="legend">${series.map((s) => `<span><i style="background:${s.color}"></i>@${esc(s.handle)}${s.me ? ' (você)' : ''}</span>`).join('')}</div>`;
}

// ---------- Benchmark ----------
export function benchmarkTable(rows) {
  if (!rows?.length) return empty('Sem concorrentes para comparar.');
  const f = (b, v) => (v == null ? '–' : b.key === 'engagementRate' ? `${v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%` : b.key === 'postsPerWeek' ? v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : fmt(Math.round(v)));
  return `<div class="scroll"><table class="tbl"><thead><tr><th>Métrica</th><th class="r">Você</th><th class="r">Mediana dos concorrentes</th><th class="r">Diferença</th><th class="r">Posição</th><th>Líder</th></tr></thead><tbody>${rows
    .map((b) => `<tr><td><b>${esc(b.label)}</b></td><td class="r"><b>${f(b, b.me)}</b></td><td class="r muted">${f(b, b.median)}</td><td class="r">${b.deltaPct == null ? '–' : pill(`${b.deltaPct > 0 ? '+' : ''}${b.deltaPct}%`, b.deltaPct >= 0 ? 'green' : 'red', false)}</td><td class="r">${b.rank ? `${b.rank}º de ${b.total}` : '–'}</td><td>${b.leader ? `@${esc(b.leader.handle)} <span class="muted">${f(b, b.leader.v)}</span>` : '–'}</td></tr>`)
    .join('')}</tbody></table></div>`;
}

// ---------- IA: blocos ----------
export function aiUnavailable(job) {
  const st = [...job.steps].reverse().find((s) => s.phase === 'Inteligência' && s.status === 'error');
  return empty(`A IA não conseguiu gerar este bloco${st ? `: ${st.detail}` : '.'}`);
}

export function summaryCard(r, job) {
  const rep = r.report;
  if (!rep) return card(`${cardHead(`${icon('spark')} Resumo da IA`)}${aiUnavailable(job)}`, 'ai', 3);
  return card(`${cardHead(`${icon('spark')} Resumo da IA`, r.business?.negocio ? esc(r.business.negocio) : '')}
    <p class="lead">${esc(rep.resumo_executivo)}</p>
    ${(rep.acoes_recomendadas || []).slice(0, 3).length ? `<h3>Prioridades</h3><ol class="prio">${rep.acoes_recomendadas.slice(0, 3).map((a) => `<li><b>${esc(a.titulo)}</b> ${pill(a.prioridade, PRIO[a.prioridade] || 'gray', false)}<span class="muted">${esc(a.descricao)}</span></li>`).join('')}</ol>` : ''}
    <button class="btn ghost sm" data-act="view" data-arg="ia">Ver todas as recomendações</button>`, 'ai', 3);
}

export function recsView(job, done = new Set()) {
  const r = job.result;
  const stale = staleBanner(job);
  const rep = r.report;
  if (!rep) return card(`${cardHead(`${icon('spark')} Recomendações da IA`)}${aiUnavailable(job)}`, 'ai', 0);
  const list = (arr) => (arr?.length ? `<ul class="bul">${arr.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : empty('–'));
  return `
  ${stale}
  ${card(`${cardHead(`${icon('spark')} Resumo executivo`)}<p class="lead">${esc(rep.resumo_executivo)}</p>
    <div class="two"><div><h3>${pill('Pontos fortes', 'green')}</h3>${list(rep.posicionamento?.pontos_fortes)}</div><div><h3>${pill('Pontos fracos', 'red')}</h3>${list(rep.posicionamento?.pontos_fracos)}</div></div>`, 'ai', 0)}
  ${card(`${cardHead('Ações recomendadas', 'Marque o que já foi feito. Fica salvo neste navegador.')}
    <div class="acts">${(rep.acoes_recomendadas || []).map((a, i) => `<label class="act ${done.has(i) ? 'done' : ''}"><input type="checkbox" data-act="done" data-arg="${i}" ${done.has(i) ? 'checked' : ''}><span class="cb">${icon('check')}</span>
      <div class="ab"><div class="at"><b>${esc(a.titulo)}</b> ${pill(`Prioridade ${a.prioridade}`, PRIO[a.prioridade] || 'gray')} ${a.plataforma ? pill(a.plataforma, 'gray', false) : ''}</div>
      <p>${esc(a.descricao)}</p><div class="am"><span>Impacto ${pill(a.impacto, { alto: 'green', medio: 'amber', baixo: 'gray' }[a.impacto] || 'gray', false)}</span><span>Esforço ${pill(a.esforco, { alto: 'red', medio: 'amber', baixo: 'green' }[a.esforco] || 'gray', false)}</span><span class="muted">${icon('clock')} ${esc(a.prazo || '')}</span><span class="muted">${icon('target')} ${esc(a.kpi || '')}</span></div></div></label>`).join('') || empty('Sem ações.')}</div>`, '', 1)}
  ${card(`${cardHead('O que está funcionando para os concorrentes')}<div class="stack">${(rep.o_que_esta_funcionando || []).map((x) => `<div class="ins"><b>${esc(x.insight)}</b><p class="muted">${esc(x.evidencia)}</p><p>${icon('spark')} ${esc(x.como_adaptar)}</p></div>`).join('') || empty('–')}</div>`, '', 2)}
  ${card(`${cardHead('Ideias de conteúdo')}<div class="ideas">${(rep.ideias_de_conteudo || []).map((x) => `<div class="idea">${pill(x.formato, 'purple', false)}<b>${esc(x.titulo)}</b><p class="muted">“${esc(x.gancho)}”</p><small>Inspirado em ${esc(x.inspirado_em)}</small></div>`).join('') || empty('–')}</div>`, '', 3)}
  ${rep.site ? card(`${cardHead('Seu site frente aos concorrentes')}<p class="lead">${esc(rep.site.leitura)}</p><div class="two"><div><h3>Lacunas</h3>${list(rep.site.lacunas)}</div><div><h3>Ganhos rápidos</h3>${list(rep.site.quick_wins)}</div></div>`, '', 4) : ''}
  ${(rep.oportunidades_de_mercado || []).length ? card(`${cardHead('Oportunidades no mercado')}<div class="stack">${rep.oportunidades_de_mercado.map((x) => `<div class="ins"><b>${esc(x.tema)}</b><p>${esc(x.oportunidade)}</p></div>`).join('')}</div>`, '', 5) : ''}
  ${(rep.riscos || []).length ? card(`${cardHead('Riscos')}${list(rep.riscos)}`, '', 6) : ''}`;
}

// ---------- Visao geral ----------
export function overviewView(job) {
  const r = job.result;
  const accounts = [r.me, ...activeComps(r)];
  return `
  ${staleBanner(job)}
  ${card(profileHero(r.me, r.benchmark), 'hero-me', 0)}
  ${summaryCard(r, job)}
  ${card(`${cardHead('Engajamento por post', 'Curtidas + comentários divididos pelos seguidores de cada conta (%), nos posts mais recentes.')}${chartSvg(accounts)}`, '', 4)}
  ${card(`${cardHead('Você contra os concorrentes')}${benchmarkTable(r.benchmark)}`, '', 5)}
  ${r.insights.length ? card(`${cardHead('Leituras rápidas')}<ul class="bul">${r.insights.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`, '', 6) : ''}`;
}

// ---------- Seu perfil ----------
export function siteCard(a, title) {
  const s = a.site;
  if (!s || s.error) return card(`${cardHead(title || 'Site')}${empty(s?.error || 'Sem site na bio.')}`);
  const ring = `<div class="ring" style="--p:${s.score}"><b>${num(s.score)}</b><small>/100</small></div>`;
  return card(`${cardHead(title || 'Site', `<a href="${safeUrl(s.url)}" target="_blank" rel="noopener">${esc(s.url.replace(/^https?:\/\//, '').slice(0, 60))}</a>`)}
    <div class="site-top">${ring}<div class="site-m"><div>${pill(`${(s.loadMs / 1000).toFixed(1)}s resposta`, s.loadMs < 1500 ? 'green' : s.loadMs < 3000 ? 'amber' : 'red')} ${pill(s.https ? 'HTTPS' : 'Sem HTTPS', s.https ? 'green' : 'red')} ${pill(s.pixels.meta ? 'Pixel Meta' : 'Sem Pixel Meta', s.pixels.meta ? 'green' : 'red')} ${pill(s.whatsapp ? 'WhatsApp' : 'Sem WhatsApp', s.whatsapp ? 'green' : 'gray')}</div>
    <p class="muted"><b>Título:</b> ${esc(s.title || '–')}</p><p class="muted"><b>H1:</b> ${esc(s.h1.join(' | ') || '–')}</p><p class="muted"><b>CTAs:</b> ${esc(s.ctas.join(' · ') || 'nenhum detectado')}</p></div></div>
    <div class="two"><div><h3>${pill('A melhorar', 'red')}</h3>${s.issues.length ? `<ul class="bul">${s.issues.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : empty('Nada crítico.')}</div><div><h3>${pill('Está bom', 'green')}</h3>${s.wins.length ? `<ul class="bul">${s.wins.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : empty('–')}</div></div>`);
}

export function postCard(p, i = 0) {
  return `<article class="post rise" style="--i:${Math.min(i, 12)}" data-act="post" data-arg="${esc(p.platform)}|${esc(p.id)}" tabindex="0" role="button" aria-label="Ver detalhes do post de @${esc(p.handle)}">${p.thumb ? `<div class="th"><img loading="lazy" referrerpolicy="no-referrer" src="${esc(p.thumb)}" alt="" onerror="this.parentNode.classList.add('noimg');this.remove()"></div>` : '<div class="th noimg"></div>'}
    <div class="pb"><div class="ph"><b>@${esc(p.handle)}</b>${pill(p.platform, 'gray', false)}${p.type ? `<span class="muted">${esc(p.type)}</span>` : ''}<span class="muted">${date(p.postedAt)}</span></div>
    <p class="pt">${esc(p.text) || '<i class="muted">sem legenda</i>'}</p>
    <div class="pm"><span${p.likesHidden ? ' title="O Instagram não informa as curtidas deste post"' : ''}>${icon('heart')}${p.likesHidden ? '–' : fmt(p.likes)}</span><span>${icon('msg')}${fmt(p.comments)}</span>${p.views ? `<span>${icon('play')}${fmt(p.views)}</span>` : ''}${p.rate != null ? `<span class="rt" title="engajamento ÷ seguidores">${p.rate}%</span>` : ''}</div></div></article>`;
}

export function profileView(job) {
  const r = job.result;
  const me = r.me;
  const posts = me.instagram.posts.map((p) => ({ ...p, rate: me.profile?.followers && !p.likesHidden ? +(((p.likes + p.comments) / me.profile.followers) * 100).toFixed(3) : null })).sort((a, b) => (b.likesHidden ? -1 : b.likes + b.comments) - (a.likesHidden ? -1 : a.likes + a.comments));
  const m = me.metrics;
  return `
  ${card(profileHero(me, r.benchmark), 'hero-me', 0)}
  ${r.business ? card(`${cardHead(`${icon('spark')} Como a IA entendeu o seu negócio`)}<div class="two"><div><h3>Negócio</h3><p>${esc(r.business.negocio)}</p><h3>Público</h3><p>${esc(r.business.publico_alvo)}</p><h3>Tom de voz</h3><p>${esc(r.business.tom_de_voz)}</p></div><div><h3>Ofertas</h3>${(r.business.ofertas || []).length ? `<ul class="bul">${r.business.ofertas.map((o) => `<li>${esc(o)}</li>`).join('')}</ul>` : '–'}<h3>Diferenciais percebidos</h3>${(r.business.diferenciais_percebidos || []).length ? `<ul class="bul">${r.business.diferenciais_percebidos.map((o) => `<li>${esc(o)}</li>`).join('')}</ul>` : '–'}</div></div>`, 'ai', 1) : ''}
  ${card(`${cardHead('Como você publica')}<div class="facts"><div><span>Melhor formato</span><b>${esc(m.bestType || '–')}</b></div><div><span>Melhor dia</span><b>${esc(m.bestDay || '–')}</b></div><div><span>Melhor horário</span><b>${esc(m.bestHour || '–')}</b></div><div><span>Legenda média</span><b>${m.avgCaptionLength} car.</b></div><div><span>Curtidas / post</span><b>${fmt(m.avgLikes)}</b></div><div><span>Comentários / post</span><b>${fmt(m.avgComments)}</b></div></div>
    ${m.topHashtags.length ? `<div class="tags">${m.topHashtags.map((h) => `<span class="tag">${esc(h.tag)} <small>${h.count}</small></span>`).join('')}</div>` : ''}`, '', 2)}
  ${siteCard(me, 'Seu site')}
  ${card(`${cardHead('Seus posts recentes', 'Ordenados por engajamento.')}<div class="grid">${posts.slice(0, 8).map(postCard).join('') || empty('Sem posts.')}</div>`, '', 4)}`;
}

// ---------- Concorrentes ----------
export function competitorsView(job) {
  const r = job.result;
  const rep = r.report?.concorrentes || [];
  const comps = activeComps(r);
  const ignored = r.competitors.filter((c) => c.excluded);
  const leadOf = (c) => rep.find((x) => String(x.handle).replace('@', '').toLowerCase() === c.handle);
  const addForm = `<div class="addrow"><button class="btn" data-act="owners-all" title="Consulta CNPJ, sócios e perfis de todos">${icon('users')} Donos de todos</button><div class="input-pre"><span>@</span><input id="add-comp" placeholder="adicionar concorrente" autocomplete="off" autocapitalize="off" spellcheck="false" /></div><button class="btn" data-act="add-rival">Adicionar</button></div>`;
  const rows = comps.map((c) => {
    const lead = leadOf(c);
    return `<tr><td><div class="who">${avatar(c, 36)}<div><b>@${esc(c.handle)}</b><div class="muted">${esc(c.name)}</div></div></div></td>
      <td>${pill(c.kind || 'concorrente', c.kind === 'direto' ? 'red' : c.kind === 'indicado' ? 'purple' : 'gray', false)}</td>
      <td class="r">${fmt(c.metrics.followers)}</td><td class="r">${c.metrics.engagementRate != null ? c.metrics.engagementRate + '%' : '–'}</td><td class="r">${c.metrics.postsPerWeek ?? '–'}</td>
      <td class="r">${c.site && !c.site.error ? c.site.score : '–'}</td><td>${lead ? pill(`Ameaça ${lead.ameaca}`, THREAT[lead.ameaca] || 'gray') : ''}</td>
      <td class="r">${menu([{ href: c.profile?.url || `https://instagram.com/${c.handle}`, label: 'Abrir Instagram' }, ...(c.site && !c.site.error ? [{ href: c.site.url, label: 'Abrir site', icon: 'globe' }] : []), { act: 'posts-of', arg: c.handle, label: 'Ver posts', icon: 'image' }, { act: 'exclude', arg: c.handle, label: 'Não é concorrente', icon: 'trash', danger: true }])}</td></tr>`;
  }).join('');
  return `
  ${staleBanner(job)}
  ${card(`${cardHead('Concorrentes analisados', `${comps.length} perfis${r.business?.perfil_concorrente_ideal ? ' · ' + esc(r.business.perfil_concorrente_ideal) : ''}`, addForm)}
    ${comps.length ? `<div class="scroll"><table class="tbl"><thead><tr><th>Perfil</th><th>Tipo</th><th class="r">Seguidores</th><th class="r">Engajamento</th><th class="r">Posts/sem</th><th class="r">Site</th><th></th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : empty('Nenhum concorrente ativo. Adicione um @ acima ou peça substitutos à IA.')}`, '', 0)}
  ${comps.map((c, i) => {
    const lead = leadOf(c);
    return card(`<div class="who big">${avatar(c, 52)}<div class="grow"><h2>@${esc(c.handle)} ${lead ? pill(`Ameaça ${lead.ameaca}`, THREAT[lead.ameaca] || 'gray') : ''}</h2><p class="sub">${esc(c.why || '')}</p></div><button class="btn ghost sm2" data-act="exclude" data-arg="${esc(c.handle)}">Não é concorrente</button></div>
      ${lead ? `<p class="lead">${esc(lead.leitura)}</p>${(lead.o_que_funciona || []).length ? `<ul class="bul">${lead.o_que_funciona.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}` : ''}
      <div class="facts"><div><span>Melhor formato</span><b>${esc(c.metrics.bestType || '–')}</b></div><div><span>Melhor dia</span><b>${esc(c.metrics.bestDay || '–')}</b></div><div><span>Curtidas / post</span><b>${fmt(c.metrics.avgLikes)}</b></div><div><span>Comentários / post</span><b>${fmt(c.metrics.avgComments)}</b></div></div>
      ${c.metrics.topHashtags.length ? `<div class="tags">${c.metrics.topHashtags.slice(0, 6).map((h) => `<span class="tag">${esc(h.tag)} <small>${h.count}</small></span>`).join('')}</div>` : ''}
      ${ownerBlock(c)}`, '', i + 1);
  }).join('')}
  ${ignored.length ? card(`${cardHead('Ignorados', 'Perfis que você marcou como não concorrentes. A IA não vai sugeri-los de novo nas próximas análises.')}<div class="ign">${ignored.map((c) => `<div class="ig">${avatar(c, 32)}<b>@${esc(c.handle)}</b><span class="muted">${esc(c.name)}</span><button class="btn sm2" data-act="restore" data-arg="${esc(c.handle)}">Restaurar</button></div>`).join('')}</div>`, '', comps.length + 2) : ''}`;
}

// ---------- Posts ----------
export const SORTS = { relevant: 'Mais relevantes', views: 'Mais vistos', comments: 'Mais comentados', likes: 'Mais curtidos', shares: 'Mais compartilhados', recent: 'Mais recentes' };
const TABS = { instagram: 'Instagram', tiktok: 'TikTok', facebook: 'Facebook' };
const eng = (p) => (p.likes || 0) + (p.comments || 0) + (p.shares || 0);
const postsOf = (a, tab) => (tab === 'instagram' ? a.instagram.posts : a[tab]?.posts || []);
const baseOf = (a, tab) => (tab === 'facebook' ? a.facebook?.page?.likes || 0 : a.profile?.followers || 0);

function scopePosts(job, pf) {
  const r = job.result;
  const accs = [r.me, ...activeComps(r)];
  const scoped = accs.filter((a) => !pf.who || (pf.who === 'me' ? a.role === 'meu' : pf.who === 'rivals' ? a.role !== 'meu' : a.handle === pf.who));
  return { accs, scoped };
}

export function listPosts(job, pf) {
  const { accs, scoped } = scopePosts(job, pf);
  const fol = Object.fromEntries(accs.map((a) => [a.handle, baseOf(a, pf.tab)]));
  let posts = scoped.flatMap((a) => postsOf(a, pf.tab)).map((p) => ({ ...p, rate: fol[p.handle] && !p.likesHidden ? +((eng(p) / fol[p.handle]) * 100).toFixed(3) : null }));
  const types = [...new Set(posts.map((p) => p.type).filter(Boolean))];
  if (pf.type) posts = posts.filter((p) => p.type === pf.type);
  const key = { relevant: (p) => p.rate ?? -1, views: (p) => p.views, comments: (p) => p.comments, likes: (p) => (p.likesHidden ? -1 : p.likes), shares: (p) => p.shares || 0, recent: (p) => (p.postedAt ? new Date(p.postedAt).getTime() : 0) }[pf.sort] || ((p) => p.rate ?? -1);
  posts.sort((a, b) => key(b) - key(a) || (b.likes ?? -1) - (a.likes ?? -1));
  return { posts, types, total: posts.length };
}

export function postsControls(job, pf) {
  const { accs } = scopePosts(job, { ...pf, who: '' });
  const counts = Object.fromEntries(Object.keys(TABS).map((k) => [k, accs.reduce((n, a) => n + postsOf(a, k).length, 0)]));
  const dash = pf.mode === 'dash';
  const head = `<div class="ctl-top"><div class="seg2" role="tablist">${[['gallery', 'Galeria'], ['dash', 'Dashboard']].map(([k, v]) => `<button data-act="pmode" data-arg="${k}" class="${(dash ? 'dash' : 'gallery') === k ? 'on' : ''}">${v}</button>`).join('')}</div>
    <div class="tabs-pill">${Object.entries(TABS).map(([k, v]) => `<button data-act="ptab" data-arg="${k}" class="${pf.tab === k ? 'on' : ''}">${v} <span>${counts[k]}</span></button>`).join('')}</div></div>`;
  if (dash) return `${head}<div class="filters single"><label>Métrica dos gráficos<select data-f="metric">${Object.entries(METRICS).map(([k, v]) => `<option value="${k}" ${(pf.metric || 'rate') === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>`;
  const { types } = listPosts(job, { ...pf, type: '' });
  return `${head}
  <div class="filters">
    <label>Perfil<select data-f="who"><option value="">Todos</option><option value="me" ${pf.who === 'me' ? 'selected' : ''}>Só o meu perfil</option><option value="rivals" ${pf.who === 'rivals' ? 'selected' : ''}>Só concorrentes</option>${accs.map((a) => `<option value="${esc(a.handle)}" ${pf.who === a.handle ? 'selected' : ''}>@${esc(a.handle)}${a.role === 'meu' ? ' (você)' : ''}</option>`).join('')}</select></label>
    <label>Ordenar por<select data-f="sort">${Object.entries(SORTS).map(([k, v]) => `<option value="${k}" ${pf.sort === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <label>Formato<select data-f="type"><option value="">Todos</option>${types.map((t) => `<option value="${esc(t)}" ${pf.type === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
    <label>Mostrar<select data-f="limit">${[24, 48, 999].map((n) => `<option value="${n}" ${+pf.limit === n ? 'selected' : ''}>${n === 999 ? 'Todos' : n}</option>`).join('')}</select></label>
  </div>`;
}

export function postsBody(job, pf) {
  if (pf.mode === 'dash') return `<div class="dash">${dashboard(job, pf)}</div>`;
  const { posts, total } = listPosts(job, pf);
  const shown = posts.slice(0, +pf.limit || 24);
  const hint = { relevant: 'engajamento relativo ao tamanho de cada conta', views: 'visualizações', comments: 'comentários', likes: 'curtidas', shares: 'compartilhamentos', recent: 'data de publicação' }[pf.sort];
  return `<p class="sub count">${total} post${total === 1 ? '' : 's'} · ordenados por ${hint}. Clique num post para ver os detalhes.</p>
  <div class="grid">${shown.map(postCard).join('') || empty('Nada coletado com esses filtros.')}</div>`;
}

export function postsView(job, pf) {
  return card(`<div id="posts-top">${postsControls(job, pf)}</div><div id="posts-body">${postsBody(job, pf)}</div>`, '', 0);
}

// ---------- Detalhe do post ----------
export function findPost(job, platform, id) {
  const r = job.result;
  for (const a of [r.me, ...r.competitors]) {
    const p = postsOf(a, platform).find((x) => String(x.id) === String(id));
    if (p) return { post: p, acc: a };
  }
  const p = (r.listening?.tiktok || []).find((x) => x.platform === platform && String(x.id) === String(id));
  return p ? { post: p, acc: null } : null;
}

const TZ = 'America/Sao_Paulo';
export function when(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  const f = new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, weekday: 'short', hour: '2-digit', hour12: false }).formatToParts(d);
  const g = (t) => f.find((x) => x.type === t)?.value;
  return { day: String(g('weekday')).replace('.', '').toLowerCase(), hour: `${String(Number(g('hour')) % 24).padStart(2, '0')}h`, full: d.toLocaleString('pt-BR', { timeZone: TZ, day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) };
}

const ratioPill = (v, avg) => {
  if (!avg || v == null) return '<span class="muted">–</span>';
  const x = v / avg;
  return pill(`${x.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}× a média`, x >= 1.2 ? 'green' : x <= 0.8 ? 'red' : 'gray', false);
};

export function postModal(job, found) {
  const { post: p, acc } = found;
  const tab = p.platform;
  const list = acc ? postsOf(acc, tab) : [];
  const usable = (k) => (k === 'likes' ? list.filter((x) => !x.likesHidden) : list);
  const avg = (k) => { const l = usable(k); return l.length ? l.reduce((s, x) => s + (x[k] || 0), 0) / l.length : 0; };
  const hidden = !!p.likesHidden;
  const base = acc ? baseOf(acc, tab) : 0;
  const rank = list.length && !hidden ? [...list].filter((x) => !x.likesHidden).sort((a, b) => eng(b) - eng(a)).findIndex((x) => x.id === p.id) + 1 : null;
  const w = when(p.postedAt);
  const m = acc?.metrics;
  const tags = (p.text.toLowerCase().match(/#[\p{L}\p{N}_]+/gu) || []);
  const bestDay = m?.bestDay && w ? w.day.startsWith(m.bestDay.slice(0, 3)) : null;
  const bestHour = m?.bestHour && w ? w.hour === m.bestHour : null;
  const tile = (label, v, extra = '') => `<div class="mt"><span>${label}</span><b>${fmt(v)}</b>${extra}</div>`;
  const row = (label, v, k) => `<tr><td>${label}</td><td class="r"><b>${fmt(v)}</b></td><td class="r muted">${fmt(Math.round(avg(k)))}</td><td class="r">${ratioPill(v, avg(k))}</td></tr>`;
  const rate = base && !hidden ? +((eng(p) / base) * 100).toFixed(3) : null;
  const canComment = ['instagram', 'tiktok'].includes(p.platform) && /^https?:/.test(p.url || '');
  return `<div class="modal-back" data-act="close-modal"><div class="modal" role="dialog" aria-modal="true" aria-label="Detalhes do post" data-modal="${esc(p.platform)}|${esc(p.id)}">
    <button class="x" data-act="close-modal" aria-label="Fechar">×</button>
    <div class="m-head">${p.thumb ? `<div class="m-th"><img src="${esc(p.thumb)}" alt="" referrerpolicy="no-referrer" onerror="this.parentNode.classList.add('noimg');this.remove()"></div>` : ''}
      <div class="m-info"><div class="who">${acc ? avatar(acc, 40) : ''}<div><b>@${esc(p.handle)}</b>${acc?.role === 'meu' ? ' ' + pill('Seu perfil', 'purple', false) : ''}<div class="muted">${esc(TABS[p.platform] || p.platform)}${p.type ? ' · ' + esc(p.type) : ''}</div></div></div>
        ${w ? `<p class="muted">${esc(w.full)}</p>` : ''}
        <div class="pills">${w ? pill(`${w.day} às ${w.hour}`, bestDay && bestHour ? 'green' : 'gray', false) : ''}${bestDay && bestHour ? pill('No melhor dia e horário do perfil', 'green', false) : bestHour ? pill('No melhor horário do perfil', 'green', false) : bestDay ? pill('No melhor dia do perfil', 'green', false) : ''}${rank ? pill(`${rank}º de ${list.length} posts do perfil`, rank <= 3 ? 'green' : 'gray', false) : ''}</div>
        <a class="btn sm2" href="${safeUrl(p.url)}" target="_blank" rel="noopener">${icon('link')} Abrir no ${esc(TABS[p.platform] || p.platform)}</a></div></div>
    <div class="m-tiles">${hidden ? `<div class="mt" title="O Instagram não informa as curtidas deste post"><span>Curtidas</span><b>–</b></div>` : tile('Curtidas', p.likes)}${tile('Comentários', p.comments)}${p.views ? tile('Visualizações', p.views) : ''}${p.shares ? tile('Compartilhamentos', p.shares) : ''}${rate != null ? `<div class="mt"><span>Engajamento</span><b>${rate.toLocaleString('pt-BR')}%</b></div>` : ''}</div>
    ${list.length > 1 ? `<h3>Contra a média do perfil <small class="muted">(${list.length} posts analisados)</small></h3><table class="tbl mini"><thead><tr><th></th><th class="r">Este post</th><th class="r">Média</th><th class="r">Diferença</th></tr></thead><tbody>${hidden ? '' : row('Curtidas', p.likes, 'likes')}${row('Comentários', p.comments, 'comments')}${p.views ? row('Visualizações', p.views, 'views') : ''}</tbody></table>` : ''}
    ${hidden ? `<p class="muted">As curtidas deste post não estão disponíveis: o Instagram esconde o número de quem lê os dados de fora (comum em posts recentes e em colaborações). Por isso ele fica fora das médias e do cálculo de engajamento. Os comentários e as visualizações abaixo são reais.</p>` : ''}
    <div class="m-derived">${p.likes ? `<span>${pill(`${Math.round((p.comments / p.likes) * 1000)} comentários por 1.000 curtidas`, 'gray', false)}</span>` : ''}${p.views && p.likes ? `<span>${pill(`${((p.likes / p.views) * 100).toFixed(1)}% de quem viu curtiu`, 'gray', false)}</span>` : ''}${p.views && base ? `<span>${pill(`Views = ${(p.views / base).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}× os seguidores`, 'gray', false)}</span>` : ''}</div>
    <h3>Legenda <small class="muted">${p.text.length} caracteres</small></h3>
    <p class="cap">${esc(p.text) || '<i class="muted">sem legenda</i>'}</p>
    ${tags.length ? `<div class="tags">${[...new Set(tags)].slice(0, 12).map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>` : ''}
    ${canComment ? `<h3>Comentários</h3><div id="m-comments"><button class="btn sm2" data-act="load-comments" data-arg="${esc(p.platform)}|${esc(p.url)}">Carregar comentários mais curtidos</button></div>` : ''}
    <p class="note">${icon('spark')} Alcance, tempo médio assistido, retenção e horários de pico são métricas privadas (só aparecem dentro da conta). Para o <b>seu</b> perfil dá para trazê-las conectando a API oficial da Meta; dos concorrentes não é possível.</p>
  </div></div>`;
}

export function commentsList(res) {
  if (res.error) return `<div class="empty">${esc(res.error)}</div>`;
  if (!res.comments.length) return '<div class="empty">Nenhum comentário público encontrado.</div>';
  return `<ul class="cmts">${res.comments.slice(0, 15).map((c) => `<li><div class="ch"><b>${esc(String(c.author).replace(/^@/, '@'))}</b><span class="muted">${c.likes ? `♥ ${fmt(c.likes)}` : ''}${c.replies ? ` · ${fmt(c.replies)} respostas` : ''}</span></div><p>${esc(c.text)}</p></li>`).join('')}</ul>`;
}

// ---------- Sites ----------
export function sitesView(job) {
  const r = job.result;
  const accs = [r.me, ...activeComps(r)];
  const yes = (v) => pill(v ? 'Sim' : 'Não', v ? 'green' : 'red', false);
  const rows: [string, (x: any) => string][] = [
    ['Nota geral', (s) => `<b>${s.score}</b>/100`],
    ['Tempo de resposta', (s) => `${(s.loadMs / 1000).toFixed(1)}s`],
    ['HTTPS', (s) => yes(s.https)], ['Pixel da Meta', (s) => yes(s.pixels.meta)], ['Google Analytics / Tag Manager', (s) => yes(s.pixels.googleAnalytics || s.pixels.tagManager)],
    ['Pixel TikTok', (s) => yes(s.pixels.tiktok)], ['WhatsApp na página', (s) => yes(s.whatsapp)], ['Formulário', (s) => yes(s.forms > 0)],
    ['Dados estruturados', (s) => yes(s.schema)], ['Open Graph', (s) => yes(s.ogImage && s.ogTitle)], ['Meta description', (s) => yes(!!s.description)],
    ['CTAs detectados', (s) => (s.ctas.length ? esc(s.ctas.slice(0, 2).join(' · ')) : '–')],
    ['Título (H1)', (s) => esc(s.h1[0] || '–').slice(0, 60)],
  ];
  const okAcc = accs.filter((a) => a.site && !a.site.error);
  return `
  ${card(`${cardHead('Comparativo de sites', 'Análise direta do HTML do link da bio de cada perfil.')}${okAcc.length ? `<div class="scroll"><table class="tbl"><thead><tr><th></th>${accs.map((a) => `<th class="r">@${esc(a.handle)}${a.role === 'meu' ? ' ★' : ''}</th>`).join('')}</tr></thead><tbody>${rows.map(([l, f]) => `<tr><td><b>${l}</b></td>${accs.map((a) => `<td class="r">${a.site && !a.site.error ? f(a.site) : '<span class="muted">–</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : empty('Nenhum site pôde ser analisado.')}`, '', 0)}
  ${accs.map((a, i) => siteCard(a, `${a.role === 'meu' ? 'Seu site' : '@' + a.handle}`)).join('')}`;
}

// ---------- Mercado ----------
export function marketView(job) {
  const l = job.result.listening;
  const opp = job.result.report?.oportunidades_de_mercado || [];
  return `
  ${opp.length ? card(`${cardHead(`${icon('spark')} Oportunidades segundo a IA`)}<div class="stack">${opp.map((x) => `<div class="ins"><b>${esc(x.tema)}</b><p>${esc(x.oportunidade)}</p></div>`).join('')}</div>`, 'ai', 0) : ''}
  ${card(`${cardHead('Conversas no Reddit', `Termos: ${esc(l.terms.join(', '))}`)}${l.reddit.length ? `<div class="scroll"><table class="tbl"><thead><tr><th>Post</th><th>Comunidade</th><th class="r">Votos</th><th class="r">Comentários</th></tr></thead><tbody>${l.reddit.slice(0, 20).map((p) => `<tr><td><a href="${safeUrl(p.url)}" target="_blank" rel="noopener">${esc(p.title)}</a></td><td class="muted">${esc(p.handle)}</td><td class="r">${fmt(p.likes)}</td><td class="r">${fmt(p.comments)}</td></tr>`).join('')}</tbody></table></div>` : empty('Nada encontrado.')}`, '', 1)}
  ${card(`${cardHead('Google (Brasil)')}${[...new Set(l.google.map((g) => g.query))].map((q) => `<h3>“${esc(q)}”</h3><ol class="serp">${l.google.filter((g) => g.query === q).map((g) => `<li><a href="${safeUrl(g.url)}" target="_blank" rel="noopener">${esc(g.title)}</a><span class="muted">${esc(g.source)}</span></li>`).join('')}</ol>`).join('') || empty('Nada encontrado.')}`, '', 2)}
  ${card(`${cardHead('Em alta no TikTok')}<div class="grid">${l.tiktok.slice(0, 8).map(postCard).join('') || empty('Nada encontrado.')}</div>`, '', 3)}`;
}

// ---------- Lista de posts por tras de um numero do dashboard ----------
export function drillModal(job, pf, kind, val) {
  const d = drillPosts(job, pf, kind, val);
  return `<div class="modal-back" data-act="close-modal"><div class="modal wide" role="dialog" aria-modal="true" aria-label="${esc(d.title)}">
    <button class="x" data-act="close-modal" aria-label="Fechar">×</button>
    <h2 class="dm-t">${esc(d.title)}</h2><p class="sub">${esc(d.sub)} Clique num post para ver os detalhes.</p>
    <div class="grid sm">${d.posts.map((p, i) => postCard(p, i)).join('') || empty('Nenhum post.')}</div></div></div>`;
}

// ---------- Quem esta por tras (donos/socios) ----------
const brl = (v) => (v == null ? '–' : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(v));
const maskCnpj = (d) => String(d).replace(/\D/g, '').replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
const ageOf = (iso) => { if (!iso) return ''; const y = (Date.now() - new Date(iso).getTime()) / 31557600000; return y < 1 ? `${Math.max(1, Math.round(y * 12))} meses` : `${y.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} anos`; };

export function ownerBlock(c) {
  const o = c.owner, h = esc(c.handle);
  const cnpjForm = `<div class="addrow"><div class="input-pre"><span>CNPJ</span><input id="cnpj-${h}" placeholder="00.000.000/0000-00" autocomplete="off" inputmode="numeric" /></div><button class="btn sm2" data-act="owner-cnpj" data-arg="${h}">Consultar</button></div>`;
  let body;
  if (!o) body = `<p class="sub">Descubra quem é o dono, como a sociedade está montada e o que a empresa faz, a partir do CNPJ (cadastro público da Receita Federal).</p><button class="btn sm2" data-act="owner" data-arg="${h}">${icon('users')} Descobrir donos e sócios</button>`;
  else if (o.status === 'running') body = `<div class="cm-load"><i class="spin"></i> Consultando o CNPJ, os sócios e os perfis profissionais… leva cerca de 30 segundos.</div>`;
  else if (o.status === 'need-cnpj') body = `<p class="sub">${esc((o.notes || [])[0] || 'Não achei o CNPJ.')}</p>${(o.candidates || []).length ? `<div class="cands">${o.candidates.map((k) => `<div class="cand"><div><b>${esc(k.razao)}</b><div class="muted sm">CNPJ ${maskCnpj(k.cnpj)} · ${esc(k.cidade || '')}/${esc(k.uf || '')} · ${esc(k.cnae || '')}${k.abertura ? ' · desde ' + k.abertura.slice(0, 4) : ''}</div></div><button class="btn sm2" data-act="owner-pick" data-arg="${h}|${k.cnpj}">É este</button></div>`).join('')}</div>` : ''}${cnpjForm}`;
  else if (o.status === 'error') body = `<div class="empty">${esc(o.error)}</div>${cnpjForm}`;
  else {
    const co = o.company, sm = o.summary;
    const confirmed = new Map((sm?.linkedin_confirmado || []).filter((x) => x.url).map((x) => [x.nome, x.url]));
    const lead = (v) => (v ? `<p class="lead">${esc(v)}</p>` : '');
    const list = (a) => (a?.length ? `<ul class="bul">${a.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '');
    body = `
      <div class="co"><b>${esc(co.razao)}</b><div class="pills">${pill(co.situacao, /ativa/i.test(co.situacao) ? 'green' : 'red')}${pill(`CNPJ ${maskCnpj(co.cnpj)}`, 'gray', false)}${co.abertura ? pill(`Aberta em ${new Date(co.abertura + 'T12:00').toLocaleDateString('pt-BR')} (${ageOf(co.abertura)})`, 'gray', false) : ''}${pill(`Capital ${brl(co.capital)}`, 'gray', false)}${co.porte ? pill(co.porte, 'gray', false) : ''}${co.cidade ? pill(`${co.cidade}/${co.uf}`, 'gray', false) : ''}</div>
      ${o.cnpjConfidence === 'media' ? `<div class="banner" style="margin:8px 0"><div><b>CNPJ provável, não confirmado.</b><span>Confira se a razão social acima é mesmo da marca. Se não for, informe o CNPJ certo abaixo.</span></div></div>` : ''}<p class="muted sm">${esc(co.cnae || '')} · CNPJ obtido via ${esc(o.cnpjSource || '')}${o.otherCnpjs?.length ? ` · outros CNPJs vistos no site: ${esc(o.otherCnpjs.join(', '))}` : ''}</p></div>
      ${sm ? `<div class="oai">${lead(sm.quem_e_o_dono)}<div class="two"><div><h4>Estrutura</h4><p>${esc(sm.estrutura)}</p><h4>O que a empresa faz</h4><p>${esc(sm.o_que_a_empresa_faz)}</p></div><div><h4>Sinais para o marketing</h4>${list(sm.sinais)}<h4>Para aprofundar</h4>${list(sm.proximos_passos)}</div></div><p class="sub">Confiança da leitura: ${pill(sm.confianca || '–', { alta: 'green', media: 'amber', baixa: 'red' }[sm.confianca] || 'gray')} <span class="muted">${esc(sm.confianca_motivo || '')}</span></p></div>` : `<div class="empty">${esc((o.notes || []).join(' ') || 'Sem leitura da IA.')}</div>`}
      <h4>Quadro societário</h4>
      <div class="scroll"><table class="tbl mini"><thead><tr><th>Nome</th><th>Qualificação</th><th>Tipo</th><th>Desde</th></tr></thead><tbody>${co.socios.map((s) => `<tr><td><b>${esc(s.nome)}</b>${s.holding ? `<div class="muted sm">holding: ${esc(s.holding.socios.map((x) => x.nome).join(', ') || '–')}</div>` : ''}</td><td>${esc(s.qualificacao)}</td><td>${pill(s.tipo === 'PJ' ? 'Empresa' : s.tipo === 'PF' ? 'Pessoa' : s.tipo, s.tipo === 'PJ' ? 'purple' : 'gray', false)}</td><td class="muted">${s.desde ? new Date(s.desde + 'T12:00').toLocaleDateString('pt-BR') : '–'}</td></tr>`).join('')}</tbody></table></div>
      ${(o.people || []).length ? `<h4>Perfis profissionais</h4><div class="ppl">${o.people.map((p) => {
        const url = confirmed.get(p.nome);
        const li = p.linkedin.find((x) => x.url === url) || null;
        const rest = p.linkedin.filter((x) => x !== li);
        return `<div class="pp"><b>${esc(p.nome)}</b> <span class="muted">${esc(p.qualificacao)}${p.via ? ` · via ${esc(p.via)}` : ''}</span>
          ${li ? `<a class="lnk" href="${safeUrl(li.url)}" target="_blank" rel="noopener">${icon('link')}${esc(li.name)} · ${esc(li.headline || li.title || '')}</a>${pill('Confirmado pela IA', 'green', false)}` : '<p class="muted sm">Nenhum perfil público confirmado.</p>'}
          ${rest.length ? `<details><summary>Outros resultados (podem ser homônimos)</summary>${rest.map((x) => `<a class="lnk" href="${safeUrl(x.url)}" target="_blank" rel="noopener">${esc(x.name)} · ${esc(x.headline || x.title || '')}</a>`).join('')}</details>` : ''}</div>`;
      }).join('')}</div>` : ''}
      ${o.cnpjConfidence ? cnpjForm : ''}<button class="btn ghost sm2" data-act="owner" data-arg="${h}">Atualizar</button>`;
  }
  return `<div class="owner" data-h="${h}"><h3>${icon('users')} Quem está por trás</h3>${body}</div>`;
}

// ---------- Configuracoes ----------
export function settingsView(st, ui: Record<string, any> = {}) {
  if (!st) return `<div class="cm-load"><i class="spin"></i> Carregando configurações…</div>`;
  const m = st.monid;
  return `
  ${card(`${cardHead('Dados das redes sociais (Monid)', 'O Monid fornece os dados de Instagram, TikTok, Facebook, Reddit e Google, e cobra por chamada.')}
    <div class="pills">${pill(m.installed ? 'CLI do Monid instalado' : 'CLI do Monid não encontrado', m.installed ? 'green' : 'red')}${m.installed ? pill(m.authenticated ? 'Chave ativa' : 'Sem chave ativa', m.authenticated ? 'green' : 'amber') : ''}${m.authenticated ? pill(`Saldo US$ ${m.balance != null ? m.balance.toFixed(2) : '–'}`, 'gray', false) : ''}${m.workspace ? pill(m.workspace, 'gray', false) : ''}</div>
    ${!m.installed ? `<p class="sub">Instale o CLI uma vez: <code>npm i -g @monid-ai/cli</code> e recarregue esta página.</p>` : `
      <label class="field">Chave do Monid ${m.authenticated ? '<em>(já configurada; cole outra para trocar)</em>' : ''}<div class="row"><input type="password" id="s-monid" placeholder="monid_live_…" autocomplete="off" /><button class="btn primary" data-act="save-monid">Salvar e testar</button></div></label>
      <p class="sub">Crie a chave em <a href="https://app.monid.ai/access/api-keys" target="_blank" rel="noopener">app.monid.ai</a> e adicione saldo na carteira (a maioria dos endpoints usados aqui é grátis ou custa frações de centavo).</p>`}
    ${ui.monidMsg ? `<p class="${ui.monidMsg.ok ? 'okmsg' : 'errmsg'}">${esc(ui.monidMsg.text)}</p>` : ''}`, '', 0)}
  ${card(`${cardHead(`${icon('spark')} Inteligência artificial`, 'Usada para entender o seu negócio, escolher concorrentes e escrever as recomendações.')}${settingsAi(st, ui)}`, 'ai', 1)}
  ${card(`${cardHead('Segurança')}<ul class="bul"><li>As chaves ficam só no seu computador: a do Monid no cofre do próprio CLI e a da IA em <code>data/settings.json</code> (fora do Git, permissão restrita).</li><li>O servidor só aceita alterar configurações a partir da própria máquina. Para expor na rede, defina <code>SETTINGS_TOKEN</code> e não compartilhe a porta sem proteção.</li><li>Cada análise grava dados de perfis públicos em <code>data/</code>; apague a pasta para limpar tudo.</li></ul>`, '', 2)}`;
}

// ---------- Anuncios (Biblioteca da Meta) ----------
export const adDays = (ad, now = Date.now() / 1000) => (ad.start ? Math.max(0, Math.round((ad.end && !ad.active ? ad.end - ad.start : now - ad.start) / 86400)) : null);
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };

export function adCard(ad, i = 0) {
  const d = adDays(ad);
  return `<article class="ad rise" style="--i:${Math.min(i, 12)}">${ad.thumb ? `<a class="th" href="${safeUrl(ad.url)}" target="_blank" rel="noopener"><img loading="lazy" referrerpolicy="no-referrer" src="${esc(ad.thumb)}" alt="" onerror="this.parentNode.classList.add('noimg');this.remove()"></a>` : '<div class="th noimg"></div>'}
    <div class="pb"><div class="ph"><b>@${esc(ad.handle)}</b>${pill(ad.active ? 'Ativo' : 'Encerrado', ad.active ? 'green' : 'gray')}${ad.format ? pill(ad.format, 'gray', false) : ''}</div>
    <div class="ph">${d != null ? pill(ad.active ? `no ar há ${d} dia${d === 1 ? '' : 's'}` : `rodou ${d} dia${d === 1 ? '' : 's'}`, ad.active && d >= 30 ? 'purple' : 'gray', false) : ''}${ad.active && d >= 30 ? '<span class="muted sm">provável vencedor</span>' : ''}</div>
    ${ad.title ? `<b class="at2">${esc(ad.title)}</b>` : ''}<p class="pt">${esc(ad.body) || '<i class="muted">sem texto</i>'}</p>
    <div class="pm">${ad.cta ? `<span>${esc(ad.cta)}</span>` : ''}${ad.linkUrl ? `<a href="${safeUrl(ad.linkUrl)}" target="_blank" rel="noopener" title="${esc(ad.linkUrl)}">${esc(host(ad.linkUrl))}</a>` : ''}<a class="rt2" href="${safeUrl(ad.url)}" target="_blank" rel="noopener">Biblioteca</a></div>
    ${ad.platforms?.length ? `<div class="muted sm">${esc(ad.platforms.join(' · '))}${ad.variants > 1 ? ` · ${ad.variants} variações` : ''}</div>` : ''}</div></article>`;
}

function adsList(job, af) {
  const r = job.result;
  const accs = [r.me, ...activeComps(r)];
  const scoped = accs.filter((a) => !af.who || a.handle === af.who);
  let list = scoped.flatMap((a) => (a.ads?.list || []).map((x) => ({ ...x, handle: a.handle })));
  if (af.status !== 'all') list = list.filter((x) => x.active);
  const key = af.sort === 'recent' ? (x) => x.start || 0 : (x) => (adDays(x) ?? -1);
  list.sort((a, b) => key(b) - key(a));
  return { accs, list };
}

export function adsControls(job, af) {
  const { accs } = adsList(job, af);
  return `<div class="filters">
    <label>Perfil<select data-fa="who"><option value="">Todos</option>${accs.map((a) => `<option value="${esc(a.handle)}" ${af.who === a.handle ? 'selected' : ''}>@${esc(a.handle)}${a.role === 'meu' ? ' (você)' : ''}</option>`).join('')}</select></label>
    <label>Ordenar por<select data-fa="sort"><option value="long" ${af.sort !== 'recent' ? 'selected' : ''}>Mais tempo no ar (prováveis vencedores)</option><option value="recent" ${af.sort === 'recent' ? 'selected' : ''}>Mais recentes</option></select></label>
    <label>Status<select data-fa="status"><option value="active" ${af.status !== 'all' ? 'selected' : ''}>Só ativos</option><option value="all" ${af.status === 'all' ? 'selected' : ''}>Ativos e encerrados</option></select></label>
  </div>`;
}

export function adsBody(job, af) {
  const { list } = adsList(job, af);
  return `<p class="sub count">${list.length} anúncio${list.length === 1 ? '' : 's'}. Anúncio que continua no ar por muito tempo costuma estar dando resultado, porque ninguém mantém anúncio que não converte.</p>
  <div class="grid">${list.slice(0, 48).map(adCard).join('') || empty('Nenhum anúncio com esses filtros.')}</div>`;
}

export function adsView(job, af) {
  const r = job.result;
  const accs = [r.me, ...activeComps(r)];
  if (!accs.some((a) => a.ads)) return card(`${cardHead('Anúncios dos concorrentes')}${empty('Esta análise foi feita sem a coleta de anúncios. Rode uma nova análise com "Anúncios (Meta)" marcado.')}`);
  const rows: [string, (x: any) => string][] = [
    ['Anúncios ativos', (s) => `<b>${s.active}</b>${s.hasMore ? '+' : ''}`],
    ['Novos nos últimos 30 dias', (s) => s.newLast30],
    ['Mais antigo no ar', (s) => (s.oldestActiveDays != null ? `${s.oldestActiveDays} dias` : '–')],
    ['Mediana no ar', (s) => (s.medianActiveDays != null ? `${s.medianActiveDays} dias` : '–')],
    ['Formato principal', (s) => esc(s.formats[0]?.name || '–')],
    ['CTA principal', (s) => esc(s.ctas[0]?.name || '–')],
    ['Destino principal', (s) => esc(s.destinos[0]?.name || '–')],
    ['Plataformas', (s) => esc(s.platforms.slice(0, 3).map((x) => x.name).join(', ') || '–')],
  ];
  return `
  ${card(`${cardHead('Anúncios na Biblioteca da Meta', 'O que cada perfil está anunciando agora no Brasil. Mostra até os 30 mais recentes de cada página.')}
    <div class="scroll"><table class="tbl"><thead><tr><th></th>${accs.map((a) => `<th class="r">@${esc(a.handle)}${a.role === 'meu' ? ' ★' : ''}</th>`).join('')}</tr></thead><tbody>${rows.map(([l, f]) => `<tr><td><b>${l}</b></td>${accs.map((a) => `<td class="r">${a.ads?.summary ? f(a.ads.summary) : `<span class="muted sm" title="${esc(a.ads?.error || '')}">${a.ads?.error ? 'não encontrado' : '–'}</span>`}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    ${accs.some((a) => a.ads?.page?.uncertain) ? `<p class="sub">Atenção: a página de anúncios de ${accs.filter((a) => a.ads?.page?.uncertain).map((a) => '@' + esc(a.handle)).join(', ')} foi associada só pelo nome. Confira.</p>` : ''}`, '', 0)}
  ${card(`<div id="ads-top">${adsControls(job, af)}</div><div id="ads-body">${adsBody(job, af)}</div>`, '', 1)}`;
}

// ---------- Monitoramento ----------
const MON_METRICS = { followers: ['Seguidores', (v) => fmt(Math.round(v))], engagementRate: ['Engajamento por seguidor (%)', (v) => `${v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`], postsPerWeek: ['Posts por semana', (v) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })], adsActive: ['Anúncios ativos', (v) => String(Math.round(v))], siteScore: ['Nota do site', (v) => String(Math.round(v))] };
const FREQS = { daily: 'Todo dia', weekly: 'Toda semana', monthly: 'Todo mês' };
const when2 = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '–');

export function monitorChart(mon, metric) {
  const [label, f] = MON_METRICS[metric] || MON_METRICS.followers;
  const handles = [...new Set(mon.snapshots.flatMap((s) => s.accounts.map((a) => a.handle)))];
  const series = handles.map((h, i) => {
    const me = mon.snapshots.some((s) => s.accounts.find((a) => a.handle === h)?.role === 'meu');
    return { handle: h, me, color: me ? ME_COLOR : PALETTE[(i + 1) % PALETTE.length], pts: mon.snapshots.map((s) => ({ t: new Date(s.at).getTime(), y: s.accounts.find((a) => a.handle === h)?.[metric] })).filter((p) => p.y != null) };
  });
  if (mon.snapshots.length < 2) return empty('O gráfico aparece a partir da segunda coleta. Clique em "Rodar agora" para tirar a primeira foto nova.');
  return lineChart(series, { yFmt: f, id: `mon-${metric}` });
}

function runCard(r, i) {
  const chip = (d) => (d.followersDelta == null ? '' : `<span class="dchip ${d.followersDelta < 0 ? 'neg' : d.followersDelta > 0 ? 'pos' : ''}">@${esc(d.handle)} ${d.followersDelta > 0 ? '+' : ''}${d.followersDelta.toLocaleString('pt-BR')}</span>`);
  const posts = r.diffs.flatMap((d) => d.newPosts.map((p) => ({ ...p, handle: d.handle }))).sort((a, b) => b.engagement - a.engagement).slice(0, 6);
  const ads = r.diffs.flatMap((d) => (d.adsStarted || []).map((a) => ({ ...a, handle: d.handle }))).slice(0, 6);
  const sm = r.summary;
  return `<article class="run card rise" style="--i:${Math.min(i, 8)}"><header class="card-h"><div><h2>${when2(r.at)}</h2><p class="sub">${r.manual ? 'Coleta manual' : 'Coleta agendada'} · custo US$ ${r.cost.toFixed(4)}</p></div>${r.errors?.length ? pill(`${r.errors.length} falha${r.errors.length > 1 ? 's' : ''}`, 'amber') : ''}</header>
    ${r.alerts.length ? `<div class="alerts">${r.alerts.map((a) => `<div class="al ${a.tone}">${a.url ? `<a href="${safeUrl(a.url)}" target="_blank" rel="noopener">${esc(a.text)}</a>` : esc(a.text)}</div>`).join('')}</div>` : '<p class="muted">Sem mudanças relevantes desde a última coleta.</p>'}
    ${sm ? `<div class="oai"><p class="lead">${esc(sm.resumo)}</p>${(sm.destaques || []).length ? `<h4>Destaques</h4><ul class="bul">${sm.destaques.map((x) => `<li><b>${esc(x.conta)}</b> · ${esc(x.titulo)}: ${esc(x.detalhe)}</li>`).join('')}</ul>` : ''}${(sm.para_agir || []).length ? `<h4>Para agir</h4><ul class="bul">${sm.para_agir.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>` : ''}
    <div class="chips2">${r.diffs.map(chip).join('')}</div>
    ${posts.length ? `<h4 class="h4">Posts novos</h4><div class="mini">${posts.map((p) => `<a class="mp" href="${safeUrl(p.url)}" target="_blank" rel="noopener">${p.thumb ? `<img loading="lazy" referrerpolicy="no-referrer" src="${esc(p.thumb)}" alt="" onerror="this.remove()">` : ''}<span><b>@${esc(p.handle)}</b>${p.viral ? ' 🔥' : ''}<small>♥ ${fmt(p.likes)} · 💬 ${fmt(p.comments)}</small></span></a>`).join('')}</div>` : ''}
    ${ads.length ? `<h4 class="h4">Anúncios novos</h4><ul class="bul">${ads.map((a) => `<li><b>@${esc(a.handle)}</b> ${a.format ? `(${esc(a.format)}) ` : ''}<a href="${safeUrl(a.url)}" target="_blank" rel="noopener">${esc(a.body.slice(0, 110) || 'ver anúncio')}</a></li>`).join('')}</ul>` : ''}</article>`;
}

export function monitorView(job, mon, ui: Record<string, any> = {}) {
  if (!mon) return `<div class="cm-load"><i class="spin"></i> Carregando monitoramento…</div>`;
  const metric = ui.metric || 'followers';
  const ctl = `<div class="mon-ctl">
    <label class="switch"><input type="checkbox" data-act="mon-toggle" ${mon.enabled ? 'checked' : ''}><i></i><span>${mon.enabled ? 'Monitoramento ligado' : 'Monitoramento desligado'}</span></label>
    <label class="inl">Frequência<select data-mon="frequency">${Object.entries(FREQS).map(([k, v]) => `<option value="${k}" ${mon.frequency === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <button class="btn primary" data-act="mon-run" ${mon.running ? 'disabled' : ''}>${mon.running ? '<i class="spin"></i> Coletando…' : 'Rodar agora'}</button></div>`;
  return `<div id="mon-root">
  ${card(`${cardHead('Monitoramento recorrente', 'Coleta de novo seus perfis, os concorrentes, anúncios e sites no ritmo escolhido e mostra o que mudou.')}
    ${ctl}
    <div class="pills">${pill(mon.enabled ? `Próxima coleta: ${when2(mon.nextRunAt)}` : 'Desligado', mon.enabled ? 'blue' : 'gray')}${pill(`Última: ${when2(mon.lastRunAt)}`, 'gray', false)}${pill(`Gasto até agora: US$ ${mon.totalCost.toFixed(3)}`, 'gray', false)}${mon.lastError ? pill(`Erro: ${mon.lastError}`, 'red') : ''}</div>
    <p class="sub">Cada coleta custa poucos centavos, a maioria dos endpoints é grátis. As coletas agendadas só acontecem enquanto o servidor estiver ligado.</p>`, '', 0)}
  ${card(`${cardHead('Evolução', 'Cada ponto é uma coleta. Passe o mouse para ver os valores.', `<select data-mon="metric" class="selm">${Object.entries(MON_METRICS).map(([k, [l]]) => `<option value="${k}" ${metric === k ? 'selected' : ''}>${l}</option>`).join('')}</select>`)}<div id="mon-chart">${monitorChart(mon, metric)}</div>`, '', 1)}
  <div id="mon-runs">${mon.runs.length ? mon.runs.map(runCard).join('') : card(empty('Nenhuma coleta ainda. A primeira aparece depois do agendamento ou ao clicar em "Rodar agora".'), '', 2)}</div></div>`;
}

// ---------- Configuracoes: IA em dois modos ----------
export function settingsAi(st, ui) {
  const cur = st.providers[st.ai.provider];
  const mode = ui.mode || (cur.kind === 'cli' ? 'cli' : 'api');
  const apiProvs = Object.entries<any>(st.providers).filter(([, v]) => v.kind !== 'cli');
  const prov = apiProvs.some(([k]) => k === ui.provider) ? ui.provider : cur.kind !== 'cli' ? st.ai.provider : 'anthropic';
  const P = st.providers[prov];
  const c = st.claude;
  const saved = st.ai.savedKeys.includes(prov);
  const test = ui.test ? (ui.test.running ? `<span class="cm-load"><i class="spin"></i> Testando…</span>` : ui.test.ok ? pill(`Conectado · ${(ui.test.ms / 1000).toFixed(1)}s`, 'green') : pill(`Falhou: ${ui.test.error}`, 'red')) : '';
  const cli = `<button class="mode ${mode === 'cli' ? 'on' : ''}" data-act="smode" data-arg="cli" role="radio" aria-checked="${mode === 'cli'}"><b>Usar o Claude desta máquina</b><small>Você está rodando no seu computador? Use o Claude Code que já está instalado e logado. Gasta a sua própria assinatura, sem chave.</small>${c.installed && c.loggedIn ? '<em>disponível</em>' : ''}</button>`;
  const api = `<button class="mode ${mode === 'api' ? 'on' : ''}" data-act="smode" data-arg="api" role="radio" aria-checked="${mode === 'api'}"><b>Conectar uma API</b><small>Para hospedar, usar em equipe ou sem o Claude Code. Você cola a chave e paga por uso ao provedor.</small></button>`;
  const cliBody = `<div class="pills">${pill(c.installed ? `Claude Code ${c.version || ''} instalado` : 'Claude Code não encontrado', c.installed ? 'green' : 'red')}${c.installed ? pill(c.loggedIn ? 'Conectado à sua conta' : 'Não conectado', c.loggedIn ? 'green' : 'amber') : ''}</div>
    ${!c.installed ? `<p class="sub">Instale o Claude Code e recarregue: <code>npm i -g @anthropic-ai/claude-code</code>. Ou use a opção de API.</p>` : ''}
    ${c.installed && !c.loggedIn ? `<div class="row"><button class="btn primary" data-act="claude-login">Conectar com Claude</button><button class="btn" data-act="recheck">Já conectei, verificar</button></div><p class="sub">Abre o login oficial da Anthropic no navegador. Se nada abrir, rode <code>claude auth login</code> no terminal.</p>` : ''}
    <p class="sub">A ferramenta só chama o <code>claude</code> do seu computador e nunca vê o seu login. Esse modo é para uso pessoal na sua máquina.</p>`;
  const apiBody = `<label class="field">Provedor<select data-s="provider">${apiProvs.map(([k, v]) => `<option value="${esc(k)}" ${prov === k ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}</select></label>
    <div class="grid2">
      <label class="field">Chave de API ${saved ? `<em>(salva ${esc(st.ai.provider === prov ? st.ai.keyHint : '')}; deixe vazio para manter)</em>` : ''}<input type="password" id="s-key" autocomplete="off" placeholder="${saved ? '••••••••••••' : prov === 'custom' ? 'opcional' : 'cole aqui'}" /></label>
      <label class="field">Modelo <em>(padrão: ${esc(P.model || 'informe o modelo')})</em><input id="s-model" data-s="model" value="${esc(ui.model ?? (st.ai.provider === prov ? st.ai.model : ''))}" placeholder="${esc(P.model || 'ex.: llama3.1')}" autocomplete="off" /></label>
      ${prov === 'custom' || P.baseUrl ? `<label class="field">URL da API <em>(compatível com OpenAI)</em><input id="s-base" data-s="baseUrl" value="${esc(ui.baseUrl ?? (st.ai.provider === prov ? st.ai.baseUrl : P.baseUrl))}" autocomplete="off" /></label>` : ''}
    </div>${P.keyUrl ? `<p class="sub">Não tem uma chave? <a href="${esc(P.keyUrl)}" target="_blank" rel="noopener">Criar chave</a>.</p>` : ''}`;
  return `<div class="modes" role="radiogroup">${cli}${api}</div><div class="pbody">${mode === 'cli' ? cliBody : apiBody}</div>
    <div class="foot"><span class="row" style="margin:0">${test}</span><span class="row" style="margin:0"><button class="btn" data-act="test-ai" ${ui.test?.running ? 'disabled' : ''}>Testar conexão</button><button class="btn primary" data-act="save-ai">Salvar IA</button></span></div>
    ${ui.aiMsg ? `<p class="${ui.aiMsg.ok ? 'okmsg' : 'errmsg'}">${esc(ui.aiMsg.text)}</p>` : ''}`;
}

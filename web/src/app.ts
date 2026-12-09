import * as V from './views.js';
import type { Job } from '../../shared/types';

const $ = (s: string, r: ParentNode = document): any => r.querySelector(s);
const TITLES = { ads: 'Anúncios', monitor: 'Monitoramento', settings: 'Configurações', new: 'Nova análise', running: 'Analisando…', overview: 'Visão geral', profile: 'Seu perfil', competitors: 'Concorrentes', posts: 'Posts', sites: 'Sites', market: 'Mercado', ia: 'Recomendações da IA' };
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

interface State {
  view: string; job: Job | null; history: any[]; balance: number | null; timer: any; lastKey: string;
  draft: Record<string, any>; settings: any; sdraft: Record<string, any>; sui: Record<string, any>;
  af: Record<string, any>; monitor: any; mui: Record<string, any>; pf: Record<string, any>;
}
const state: State = {
  view: 'new', job: null, history: [], balance: null, timer: null, lastKey: '',
  draft: { competitors: [], maxCompetitors: 4, autoDiscover: true },
  settings: null, sdraft: {}, sui: {}, af: { who: '', sort: 'long', status: 'active' }, monitor: null, mui: { metric: 'followers' },
  pf: { mode: 'gallery', metric: 'rate', tab: 'instagram', who: '', sort: 'relevant', type: '', limit: 24 },
};

const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const api = async (url: string, opts?: { method?: string; body?: any }): Promise<any> => {
  const r = await fetch(url, opts && { ...opts, headers: { 'content-type': 'application/json' }, body: opts.body && JSON.stringify(opts.body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || j.summary || `Erro ${r.status}`);
  return j;
};

// ---------- render ----------
// Re-renderiza a tela. As animacoes de entrada so rodam quando a tela (ou a analise) muda;
// atualizacoes dentro da mesma tela nao reiniciam nada.
function render() {
  if (state.view === 'new') captureDraft();
  if (state.view === 'settings') captureSettingsDraft();
  const job = state.job;
  const done = job?.status === 'done';
  const v = state.view;
  const key = `${v}:${job?.id || ''}`;
  const animate = key !== state.lastKey;
  state.lastKey = key;

  $('#title').textContent = TITLES[v] || '';
  document.querySelectorAll<HTMLButtonElement>('.nav [data-view]').forEach((b) => {
    b.classList.toggle('on', b.dataset.view === v);
    if (b.dataset.view !== 'new' && b.dataset.view !== 'settings') b.disabled = !done;
    if (b.dataset.view === 'settings') b.classList.toggle('alert', !!state.settings && (!state.settings.monid.authenticated || !state.settings.ai.ready));
  });

  const doneSet = new Set(store.get(`radar-done-${job?.id}`, []));
  let html = '';
  if (v === 'settings') html = V.settingsView(state.settings, { ...state.sui, ...state.sdraft });
  else if (v === 'new') html = V.newView({ history: state.history, draft: state.draft, setup: state.settings });
  else if (v === 'running') html = V.runningView(job);
  else if (done) {
    html = {
      overview: () => V.overviewView(job), profile: () => V.profileView(job), competitors: () => V.competitorsView(job),
      ads: () => V.adsView(job, state.af), monitor: () => V.monitorView(job, state.monitor, state.mui),
      posts: () => V.postsView(job, state.pf), sites: () => V.sitesView(job), market: () => V.marketView(job), ia: () => V.recsView(job, doneSet),
    }[v]();
  }
  const root = $('#view');
  clearTimeout(root._t);
  root.classList.toggle('still', !animate);
  root.innerHTML = html;
  if (animate && !REDUCED) {
    root.classList.remove('enter'); void root.offsetWidth; root.classList.add('enter');
    root._t = setTimeout(() => root.classList.add('still'), 1500);
  }
  const me = job?.result?.me || (job as any)?.partial?.me;
  const whoKey = me ? me.handle : '';
  if ($('#who-n').dataset.k !== whoKey) {
    $('#who-n').dataset.k = whoKey;
    $('#who-av').innerHTML = me ? V.avatar(me, 32) : '';
    $('#who-n').textContent = me ? `@${me.handle}` : '';
  }
  if (animate) postRender(root);
  renderHistory();
}

function renderHistory() {
  const html = state.history.length
    ? state.history.slice(0, 8).map((j) => `<button class="hi ${state.job?.id === j.id ? 'on' : ''}" data-act="open" data-arg="${j.id}"><i class="d ${j.status}"></i><span>@${V.esc(j.me)}</span></button>`).join('')
    : '<span class="muted sm">Nenhuma ainda.</span>';
  const el = $('#hist');
  if (el._h !== html) { el._h = html; el.innerHTML = html; }
  const b = state.balance;
  $('#bal').textContent = b != null ? `US$ ${b.toFixed(2)}` : '–';
  $('#bal-bar').style.width = `${b != null ? Math.max(4, Math.min(100, (b / 5) * 100)) : 0}%`;
}

function postRender(root) {
  root.querySelectorAll('[data-count]').forEach((el) => {
    const to = Number(el.dataset.count), dec = Number(el.dataset.dec || 0), suf = el.dataset.suffix || '';
    const show = (v) => (el.textContent = (dec ? v.toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : V.fmt(Math.round(v))) + suf);
    if (REDUCED || !Number.isFinite(to)) return;
    const t0 = performance.now(), dur = 800;
    const step = (t) => { const p = Math.min(1, (t - t0) / dur); show(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); else show(to); };
    requestAnimationFrame(step);
  });
}

// ---------- progresso: atualiza no lugar, sem refazer a tela ----------
function patchRunning(job) {
  const root = $('#run-root');
  if (!root) return false;
  const cost = `<i></i>US$ ${job.cost.toFixed(4)}`;
  const c = $('#run-cost');
  if (c.innerHTML !== cost) c.innerHTML = cost;
  $('#run-bar').style.width = `${V.progressPct(job)}%`;
  const me = job.partial?.me || job.result?.me;
  const hero = $('#run-hero');
  if (!hero.firstElementChild && me?.profile) hero.innerHTML = V.card(V.profileHero(me, null), '', 0);
  const box = $('#run-steps');
  job.steps.forEach((s, i) => {
    const key = `${s.status}|${s.detail}`;
    const li = box.querySelector(`li[data-i="${i}"]`);
    if (!li) {
      let sec = [...box.querySelectorAll('.phase')].find((x) => x.dataset.ph === s.phase);
      if (!sec) {
        sec = document.createElement('div');
        sec.className = 'phase'; sec.dataset.ph = s.phase;
        sec.innerHTML = `<h3>${V.esc(s.phase)}</h3><ul class="steps"></ul>`;
        box.append(sec);
      }
      sec.querySelector('ul').insertAdjacentHTML('beforeend', V.stepLi(s, i));
    } else if (li.dataset.s !== key) {
      li.dataset.s = key; li.className = `s-${s.status}`;
      li.querySelector('.dot').innerHTML = s.status === 'done' ? V.icon('check') : s.status === 'error' ? '×' : '<i class="spin"></i>';
      li.querySelector('.d').textContent = s.detail;
    }
  });
  return true;
}

// ---------- dados ----------
async function loadHistory() { try { state.history = await api('/api/jobs'); } catch {} }
async function loadBalance() { try { state.balance = (await api('/api/balance')).balance; } catch {} renderHistory(); }

async function open(id, { poll = false } = {}) {
  clearTimeout(state.timer);
  let job;
  try { job = await api(`/api/jobs/${id}`); } catch { state.view = 'new'; state.job = null; render(); return; }
  const sameRun = poll && state.job?.id === id && state.view === 'running';
  state.job = job;
  history.replaceState(null, '', `#${id}`);
  if (job.status === 'running') {
    state.view = 'running';
    if (!(sameRun && patchRunning(job))) render();
    state.timer = setTimeout(() => open(id, { poll: true }), 2200);
    return;
  }
  if (job.status === 'error') {
    state.job = null; state.view = 'new'; history.replaceState(null, '', location.pathname);
    render();
    const msg = $('#msg'); if (msg) msg.textContent = job.error;
    $('#me')?.focus();
    toast(job.error);
    return;
  }
  if (job.status === 'cancelled') { state.job = null; state.view = 'new'; render(); return; }
  if (state.view === 'running' || state.view === 'new') state.view = 'overview';
  if (job.refreshError) toast(`A atualização falhou: ${job.refreshError}`);
  if ((job.result?.competitors || []).some((c) => c.owner?.status === 'running')) pollOwners();
  await loadHistory(); loadBalance();
  render();
}

function captureSettingsDraft() {
  const d = state.sdraft;
  if ($('#s-model')) d.model = $('#s-model').value;
  if ($('#s-base')) d.baseUrl = $('#s-base').value;
}
async function loadSettings(force?: boolean) {
  try { state.settings = await api('/api/settings'); } catch (e: any) { if (force) toast(e.message); }
  if (state.view === 'settings' || state.view === 'new') render();
  else document.querySelectorAll<HTMLElement>('.nav [data-view="settings"]').forEach((b) => b.classList.toggle('alert', !!state.settings && (!state.settings.monid.authenticated || !state.settings.ai.ready)));
}
const sfeedback = (key, ok, text) => { state.sui[key] = { ok, text }; render(); };

function captureDraft() {
  if (!$('#me')) return;
  const d = state.draft;
  d.me = $('#me').value;
  d.objective = $('#objective').value;
  d.autoDiscover = $('#auto').checked;
  d.owners = $('#owners').checked;
  d.platforms = [...document.querySelectorAll<HTMLInputElement>('.plats input:checked')].map((i) => i.value);
}

async function start() {
  captureDraft();
  const d = state.draft;
  const msg = $('#msg');
  const me = (d.me || '').trim();
  if (!me) { msg.textContent = 'Informe o seu @ do Instagram.'; $('#me').focus(); return; }
  if (!(d.platforms || ['x']).length) { msg.textContent = 'Escolha ao menos uma plataforma.'; return; }
  $('#go').disabled = true;
  try {
    const j = await api('/api/jobs', { method: 'POST', body: { me, objective: d.objective, competitors: d.competitors, autoDiscover: d.autoDiscover !== false, owners: d.owners !== false, depth: d.depth || 'quick', maxCompetitors: d.maxCompetitors, platforms: d.platforms } });
    state.view = 'running'; state.job = null;
    open(j.id);
  } catch (e: any) { msg.textContent = e.message; $('#go').disabled = false; }
}

function toast(t) {
  const el = document.createElement('div');
  el.className = 'toast'; el.textContent = t;
  document.body.append(el);
  const ms = 4200 + Math.min(t.length, 200) * 40; // mensagens longas ficam mais tempo
  setTimeout(() => el.classList.add('out'), ms);
  setTimeout(() => el.remove(), ms + 400);
}

async function cancelRun() {
  const id = state.job?.id;
  if (!id) return;
  const isRefresh = !!state.job.result;
  clearTimeout(state.timer);
  const btn = $('[data-act="cancel-job"]');
  if (btn) { btn.disabled = true; btn.textContent = 'Cancelando…'; }
  try {
    const r = await api(`/api/jobs/${id}/cancel`, { method: 'POST', body: {} });
    toast(`${isRefresh ? 'Atualização' : 'Análise'} cancelada. Gasto até aqui: US$ ${r.cost.toFixed(4)}.`);
    if (isRefresh) { state.view = 'overview'; await open(id); }
    else { state.job = null; state.view = 'new'; history.replaceState(null, '', location.pathname); loadBalance(); render(); $('#me')?.focus(); }
  } catch (e: any) {
    toast(e.message);
    open(id, { poll: true }); // ja terminou ou algo deu errado: volta a acompanhar
  }
}

// ---------- formulario (atualizacoes pontuais, sem refazer a tela) ----------
const cleanH = (v) => (v || '').trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '').toLowerCase();
function paintChips() {
  $('.chips').innerHTML = state.draft.competitors.map((h, i) => `<span class="chip">@${V.esc(h)}<button data-act="rm-comp" data-arg="${i}" aria-label="remover">×</button></span>`).join('');
}
function addComp() {
  const el = $('#comp');
  const h = cleanH(el?.value);
  if (!h) return;
  if (!state.draft.competitors.includes(h) && state.draft.competitors.length < 6) state.draft.competitors.push(h);
  el.value = ''; paintChips(); el.focus();
}

// ---------- posts: filtros trocam so a grade ----------
function paintPostsBody() {
  $('#posts-body').innerHTML = V.postsBody(state.job, state.pf);
}
function syncTypeSelect() {
  const sel = $('select[data-f="type"]');
  if (!sel) return;
  const { types } = V.listPosts(state.job, { ...state.pf, type: '' });
  if (state.pf.type && !types.includes(state.pf.type)) state.pf.type = '';
  sel.innerHTML = `<option value="">Todos</option>${types.map((t) => `<option value="${V.esc(t)}" ${state.pf.type === t ? 'selected' : ''}>${V.esc(t)}</option>`).join('')}`;
}

// ---------- modal de post ----------
function openPost(arg) {
  const [platform, ...rest] = arg.split('|');
  const found = V.findPost(state.job, platform, rest.join('|'));
  if (!found) return;
  closeModal(true);
  document.body.insertAdjacentHTML('beforeend', V.postModal(state.job, found));
  document.body.classList.add('noscroll');
  $('.modal .x')?.focus();
}
function closeModal(instant?: boolean) {
  const m = $('.modal-back');
  if (!m) return;
  document.body.classList.remove('noscroll');
  if (instant || REDUCED) { m.remove(); return; }
  m.classList.add('out');
  setTimeout(() => m.remove(), 180);
}
async function loadComments(arg) {
  const [platform, ...rest] = arg.split('|');
  const box = $('#m-comments');
  box.innerHTML = '<div class="cm-load"><i class="spin"></i> Buscando comentários…</div>';
  try {
    box.innerHTML = V.commentsList(await api(`/api/post-comments?platform=${platform}&url=${encodeURIComponent(rest.join('|'))}`));
  } catch (e: any) { box.innerHTML = `<div class="empty">${V.esc(e.message)}</div>`; }
}

// ---------- concorrentes ----------
async function setExcluded(handle, on) {
  try {
    await api(`/api/jobs/${state.job.id}/competitors/${encodeURIComponent(handle)}/${on ? 'exclude' : 'restore'}`, { method: 'POST' });
    state.job = await api(`/api/jobs/${state.job.id}`);
    render();
    toast(on ? `@${handle} foi removido dos concorrentes. Dá para restaurar abaixo.` : `@${handle} voltou para os concorrentes.`);
  } catch (e: any) { toast(e.message); }
}
async function refresh(body) {
  try {
    const id = state.job.id;
    await api(`/api/jobs/${id}/refresh`, { method: 'POST', body });
    state.view = 'running';
    state.job = { ...state.job, status: 'running', steps: [], cost: state.job.cost };
    render();
    open(id, { poll: true });
  } catch (e: any) { toast(e.message); }
}

// ---------- donos/socios: atualiza so o bloco, sem refazer a tela ----------
let ownerTimer;
function paintOwners() {
  const comps = state.job?.result?.competitors || [];
  comps.forEach((c) => {
    const el = document.querySelector(`.owner[data-h="${CSS.escape(c.handle)}"]`);
    if (!el) return;
    const html = V.ownerBlock(c);
    if ((el as any)._h !== html) { (el as any)._h = html; el.outerHTML = html; const n = document.querySelector(`.owner[data-h="${CSS.escape(c.handle)}"]`); if (n) (n as any)._h = html; }
  });
}
function pollOwners() {
  clearTimeout(ownerTimer);
  ownerTimer = setTimeout(async () => {
    try { state.job = await api(`/api/jobs/${state.job.id}`); } catch { return; }
    paintOwners();
    if ((state.job.result?.competitors || []).some((c) => c.owner?.status === 'running')) pollOwners();
    else loadBalance();
  }, 2500);
}
async function startOwner(handle: string, cnpj?: string) {
  const c = state.job.result.competitors.find((x) => x.handle === handle);
  try {
    await api(`/api/jobs/${state.job.id}/owners/${encodeURIComponent(handle)}`, { method: 'POST', body: cnpj ? { cnpj } : {} });
    c.owner = { status: 'running' };
    paintOwners(); pollOwners();
  } catch (e: any) { toast(e.message); }
}

// ---------- monitoramento ----------
let monTimer;
function paintMonitor() {
  const root = $('#view');
  if (state.view !== 'monitor' || !root) return;
  const html = V.monitorView(state.job, state.monitor, state.mui);
  if (root._mh === html) return;
  root._mh = html;
  root.classList.add('still');
  root.innerHTML = html;
}
async function loadMonitor() {
  state.monitor = null; render();
  try { state.monitor = await api(`/api/jobs/${state.job.id}/monitor`); } catch (e: any) { toast(e.message); return; }
  paintMonitor(); pollMonitor();
}
function pollMonitor() {
  clearTimeout(monTimer);
  if (!state.monitor?.running) return;
  monTimer = setTimeout(async () => {
    try { state.monitor = await api(`/api/jobs/${state.job.id}/monitor`); } catch { return; }
    paintMonitor(); pollMonitor();
    if (!state.monitor.running) loadBalance();
  }, 3000);
}
async function monUpdate(body) {
  try { state.monitor = await api(`/api/jobs/${state.job.id}/monitor`, { method: 'POST', body }); paintMonitor(); } catch (e: any) { toast(e.message); }
}
async function monRun() {
  try {
    await api(`/api/jobs/${state.job.id}/monitor/run`, { method: 'POST', body: {} });
    state.monitor = { ...state.monitor, running: true }; paintMonitor(); pollMonitor();
  } catch (e: any) { toast(e.message); }
}

// ---------- configuracoes: acoes ----------
async function saveAiSettings() {
  captureSettingsDraft();
  const st = state.settings, curKind = st.providers[st.ai.provider].kind;
  const mode = state.sdraft.mode || (curKind === 'cli' ? 'cli' : 'api');
  const provider = mode === 'cli' ? 'claude-cli' : state.sdraft.provider || (curKind !== 'cli' ? st.ai.provider : 'anthropic');
  const body = mode === 'cli'
    ? { provider }
    : { provider, model: state.sdraft.model ?? $('#s-model')?.value ?? '', baseUrl: state.sdraft.baseUrl ?? $('#s-base')?.value ?? '', apiKey: $('#s-key')?.value || '' };
  try {
    state.settings = await api('/api/settings/ai', { method: 'POST', body });
    state.sdraft = {};
    sfeedback('aiMsg', true, 'IA salva. Clique em "Testar conexão" para confirmar.');
  } catch (e: any) { sfeedback('aiMsg', false, e.message); }
}
async function testAiSettings() {
  state.sui.test = { running: true }; render();
  try { state.sui.test = await api('/api/settings/ai/test', { method: 'POST', body: {} }); } catch (e: any) { state.sui.test = { ok: false, error: e.message }; }
  render();
}
async function saveMonidSettings() {
  const key = $('#s-monid')?.value.trim();
  if (!key) { $('#s-monid')?.focus(); return; }
  try {
    state.settings = await api('/api/settings/monid', { method: 'POST', body: { apiKey: key } });
    state.balance = state.settings.monid.balance;
    sfeedback('monidMsg', true, 'Chave salva e validada.');
  } catch (e: any) { sfeedback('monidMsg', false, e.message); }
}
async function claudeLogin() {
  try { await api('/api/settings/claude-login', { method: 'POST', body: {} }); toast('Abrindo o login da Anthropic no navegador. Depois clique em "Já conectei, verificar".'); } catch (e: any) { toast(e.message); }
}
document.addEventListener('input', (e) => { const tg = e.target as HTMLInputElement; const k = tg.dataset?.s; if (k) state.sdraft[k] = tg.value; });

// ---------- eventos ----------
document.addEventListener('click', (e) => {
  const tg = e.target as HTMLElement;
  const kebab = tg.closest<HTMLElement>('[data-menu]');
  document.querySelectorAll<HTMLElement>('.menu-wrap.open').forEach((m) => { if (!kebab || m !== kebab.parentNode) m.classList.remove('open'); });
  if (kebab) { e.stopPropagation(); (kebab.parentNode as HTMLElement).classList.toggle('open'); return; }

  const nav = tg.closest<HTMLButtonElement>('.nav [data-view]');
  if (nav && !nav.disabled) { state.view = nav.dataset.view; render(); scrollTo({ top: 0 }); if (state.view === 'settings') loadSettings(); if (state.view === 'monitor') loadMonitor(); return; }

  const bv = tg.closest<HTMLElement>('[data-view]:not(.nav button)');
  if (bv) { state.view = bv.dataset.view; render(); scrollTo({ top: 0 }); if (state.view === 'settings') loadSettings(); return; }

  const a = tg.closest<HTMLElement>('[data-act]');
  if (!a || a.matches('input, select')) return;
  if (a.tagName === 'A' && a.getAttribute('href') === '#') e.preventDefault();
  const arg = a.dataset.arg;
  switch (a.dataset.act) {
    case 'open': open(arg); break;
    case 'view': state.view = arg; render(); scrollTo({ top: 0 }); break;
    case 'add-comp': addComp(); break;
    case 'rm-comp': state.draft.competitors.splice(+arg, 1); paintChips(); break;
    case 'max': state.draft.maxCompetitors = +arg; document.querySelectorAll<HTMLElement>('.seg button').forEach((b) => b.classList.toggle('on', b.dataset.arg === arg)); break;
    case 'ptab': state.pf.tab = arg; state.pf.type = ''; $('#posts-top').innerHTML = V.postsControls(state.job, state.pf); paintPostsBody(); break;
    case 'pmode': state.pf.mode = arg; $('#posts-top').innerHTML = V.postsControls(state.job, state.pf); paintPostsBody(); break;
    case 'posts-of': state.view = 'posts'; state.pf = { ...state.pf, mode: 'gallery', tab: 'instagram', who: arg, type: '' }; render(); scrollTo({ top: 0 }); break;
    case 'post': openPost(arg); break;
    case 'drill': openDrill(arg); break;
    case 'close-modal': if (tg === a || a.classList.contains('x')) closeModal(); break;
    case 'load-comments': loadComments(arg); break;
    case 'depth': state.draft.depth = arg; document.querySelectorAll<HTMLElement>('.depth button').forEach((b) => b.classList.toggle('on', b.dataset.arg === arg)); $('#depth-hint').textContent = arg === 'deep' ? '36 posts por perfil (mais tendência e histórico), cerca de US$ 0,01 por perfil.' : '12 posts por perfil, sem custo. Dá para começar assim.'; break;
    case 'smode': captureSettingsDraft(); state.sdraft.mode = arg; state.sui.test = null; state.sui.aiMsg = null; render(); break;
    case 'mon-run': monRun(); break;
    case 'cancel-job': cancelRun(); break;
    case 'sprov': captureSettingsDraft(); state.sdraft = { provider: arg }; state.sui.test = null; state.sui.aiMsg = null; render(); break;
    case 'save-ai': saveAiSettings(); break;
    case 'test-ai': testAiSettings(); break;
    case 'save-monid': saveMonidSettings(); break;
    case 'claude-login': claudeLogin(); break;
    case 'recheck': loadSettings(true); break;
    case 'owner': startOwner(arg); break;
    case 'owner-pick': { const [hh, cc] = arg.split('|'); startOwner(hh, cc); break; }
    case 'owner-cnpj': { const v = $(`#cnpj-${CSS.escape(arg)}`)?.value.trim(); if (v) startOwner(arg, v); else $(`#cnpj-${CSS.escape(arg)}`)?.focus(); break; }
    case 'owners-all': (state.job.result.competitors.filter((c) => !c.excluded && c.owner?.status !== 'running')).forEach((c) => startOwner(c.handle)); break;
    case 'exclude': setExcluded(arg, true); break;
    case 'restore': setExcluded(arg, false); break;
    case 'refresh': refresh({ replace: arg === 'replace' }); break;
    case 'add-rival': { const h = cleanH($('#add-comp')?.value); if (h) refresh({ add: [h], replace: false }); else $('#add-comp')?.focus(); break; }
    default: break;
  }
  if (a.closest('.menu-wrap')) a.closest('.menu-wrap').classList.remove('open');
});
document.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('#go')) start(); });

document.addEventListener('keydown', (e) => {
  const tg = e.target as HTMLInputElement;
  if (e.key === 'Enter' && tg.id === 'comp') { e.preventDefault(); addComp(); }
  if (e.key === 'Enter' && tg.id === 'me') { e.preventDefault(); start(); }
  if (e.key === 'Enter' && tg.id === 'add-comp') { e.preventDefault(); const h = cleanH(tg.value); if (h) refresh({ add: [h], replace: false }); }
  if ((e.key === 'Enter' || e.key === ' ') && tg.matches?.('[role="button"][data-act]')) { e.preventDefault(); tg.click(); }
  if (e.key === 'Escape') { closeModal(); document.querySelectorAll<HTMLElement>('.menu-wrap.open').forEach((m) => m.classList.remove('open')); }
});

document.addEventListener('change', (e) => {
  const t = e.target as HTMLInputElement;
  if (t.dataset?.act === 'done') {
    const id = state.job.id, set = new Set(store.get(`radar-done-${id}`, []));
    t.checked ? set.add(+t.dataset.arg) : set.delete(+t.dataset.arg);
    store.set(`radar-done-${id}`, [...set]);
    (t.closest('.act') as HTMLElement).classList.toggle('done', t.checked);
  }
  if (t.dataset?.fa) { state.af[t.dataset.fa] = t.value; $('#ads-body').innerHTML = V.adsBody(state.job, state.af); }
  if (t.dataset?.act === 'mon-toggle') monUpdate({ enabled: t.checked });
  if (t.dataset?.mon === 'frequency') monUpdate({ frequency: t.value });
  if (t.dataset?.mon === 'metric') { state.mui.metric = t.value; $('#mon-chart').innerHTML = V.monitorChart(state.monitor, t.value); }
  if (t.dataset?.s === 'provider') { captureSettingsDraft(); state.sdraft.provider = t.value; state.sdraft.model = ''; state.sdraft.baseUrl = undefined; render(); }
  if (t.dataset?.f) {
    state.pf[t.dataset.f] = t.value;
    if (t.dataset.f === 'who') { state.pf.type = ''; syncTypeSelect(); }
    paintPostsBody();
  }
});

document.addEventListener('error', (e) => {
  const t = e.target as HTMLImageElement;
  if (t.tagName === 'IMG' && t.dataset.ini) t.replaceWith(Object.assign(document.createElement('b'), { textContent: t.dataset.ini }));
}, true);

// ---------- graficos: hover no ponto mais proximo, clique abre o post ----------
let hot: HTMLElement | null = null;
const tipOf = (el) => el.closest('.chart-wrap')?.querySelector('.tip');
function clearHot() {
  if (!hot) return;
  hot.classList.remove('hot');
  const t = tipOf(hot); if (t) t.hidden = true;
  hot.closest('svg').style.cursor = '';
  hot = null;
}
function showTip(pt) {
  const tip = tipOf(pt), wrap = pt.closest('.chart-wrap');
  const d = pt.dataset;
  const when = new Date(+d.t).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: '2-digit' }).replace('.', '');
  tip.innerHTML = `<div class="tt">${d.th ? `<img src="${V.esc(d.th)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}<div><b>@${V.esc(d.h)}</b><strong>${V.esc(d.l)}</strong><span>${d.w === '1' ? 'semana de ' : ''}${when}</span>${d.tx ? `<small>${V.esc(d.tx)}${d.tx.length >= 90 ? '…' : ''}</small>` : ''}${d.pa ? '<em>Clique para ver o post</em>' : ''}</div></div>`;
  tip.hidden = false;
  const r = pt.getBoundingClientRect(), w = wrap.getBoundingClientRect();
  let left = r.left - w.left + r.width / 2 - tip.offsetWidth / 2;
  left = Math.max(0, Math.min(left, w.width - tip.offsetWidth));
  let top = r.top - w.top - tip.offsetHeight - 10;
  if (top < 0) top = r.bottom - w.top + 10;
  tip.style.left = `${left}px`; tip.style.top = `${top}px`;
}
document.addEventListener('pointermove', (e) => {
  const svg = (e.target as Element).closest?.<SVGSVGElement>('svg.chart:not(.scatter)');
  if (!svg) { clearHot(); return; }
  let best = null, bd = 38;
  svg.querySelectorAll('.pt').forEach((el) => {
    const r = el.getBoundingClientRect();
    const dist = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
    if (dist < bd) { bd = dist; best = el; }
  });
  if (best === hot) return;
  clearHot();
  if (!best) return;
  hot = best; best.classList.add('hot');
  svg.style.cursor = best.dataset.pa ? 'pointer' : 'default';
  showTip(best);
});
document.addEventListener('click', (e) => {
  if (hot && (e.target as Element).closest?.('svg.chart') && hot.dataset.pa) openPost(hot.dataset.pa);
});
// listas por tras de barras, formatos, celulas do mapa de calor e bolhas
function openDrill(arg) {
  const [kind, ...rest] = arg.split('|');
  closeModal(true);
  document.body.insertAdjacentHTML('beforeend', V.drillModal(state.job, state.pf, kind, rest.join('|')));
  document.body.classList.add('noscroll');
  $('.modal .x')?.focus();
}

// ---------- inicio ----------
(async () => {
  await loadHistory();
  const id = location.hash.slice(1);
  render();
  loadBalance();
  if (id) open(id);
})();

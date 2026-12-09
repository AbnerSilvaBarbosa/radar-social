import { Elysia, t } from 'elysia';
import { staticPlugin } from '@elysiajs/static';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { cleanHandle } from './collectors.js';
import { cancelJob, discoverOwner, excludeCompetitor, getJob, listJobs, loadJob, refreshJob, startJob } from './jobs.js';
import { postComments } from './collectors.js';
import { balance } from './monid.js';
import { claudeLogin, publicSettings, saveAi, saveMonidKey } from './settings.js';
import { testAi } from './ai.js';
import { getMonitor, runMonitor, setMonitor, startScheduler } from './monitor.js';

// Elysia infere o body pelo schema `t.Object`, mas isso exige strictNullChecks; tipamos o contexto de forma solta.
type Ctx = { body: any; params: Record<string, string>; query: Record<string, string>; status: (code: number, v?: any) => any };

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const PLATFORMS = ['instagram', 'tiktok', 'facebook', 'ads', 'reddit', 'google'];

// Configuracoes mexem em segredos: so aceitam chamadas da propria maquina (ou com SETTINGS_TOKEN).
const LOCAL = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const guard = ({ request, server, status }: any) => {
  const ip = server?.requestIP(request)?.address;
  const tokenOk = process.env.SETTINGS_TOKEN && request.headers.get('x-settings-token') === process.env.SETTINGS_TOKEN;
  if (!LOCAL.has(ip) && !tokenOk) return status(403, { error: 'As configurações só podem ser alteradas na própria máquina (ou com SETTINGS_TOKEN).' });
};

const app = new Elysia()
  .use(existsSync(DIST) ? await staticPlugin({ assets: DIST, prefix: '/', indexHTML: true }) : new Elysia().get('/', () => 'Front não compilado: rode `bun run build` (ou `bun run dev:web` para desenvolver).'))
  .get('/api/balance', async () => ({ balance: await balance() }))
  .get('/api/jobs', () => listJobs())
  .get('/api/jobs/:id', async ({ params, status }) => {
    const job = getJob(params.id) || (await loadJob(params.id));
    return job || status(404, { error: 'nao encontrado' });
  })
  .post(
    '/api/jobs',
    async ({ body, status }: Ctx) => {
      const me = cleanHandle(body.me);
      if (!/^[a-z0-9._]{1,40}$/.test(me)) return status(400, { error: 'Informe o @ do seu perfil no Instagram.' });
      const competitors = [...new Set((body.competitors || []).map(cleanHandle).filter((h) => /^[a-z0-9._]{1,40}$/.test(h) && h !== me))].slice(0, 6);
      const maxCompetitors = Math.min(Math.max(body.maxCompetitors ?? 4, competitors.length), 6);
      const platforms = (body.platforms || PLATFORMS).filter((p) => PLATFORMS.includes(p));
      const job = await startJob({
        me,
        competitors,
        objective: (body.objective || '').trim().slice(0, 600),
        platforms,
        autoDiscover: body.autoDiscover !== false,
        owners: body.owners !== false,
        depth: body.depth === 'deep' ? 'deep' : 'quick',
        maxCompetitors,
      });
      return status(202, { id: job.id });
    },
    {
      body: t.Object({
        me: t.String({ minLength: 1, maxLength: 200 }),
        competitors: t.Optional(t.Array(t.String({ maxLength: 200 }), { maxItems: 6 })),
        objective: t.Optional(t.String({ maxLength: 600 })),
        platforms: t.Optional(t.Array(t.String())),
        autoDiscover: t.Optional(t.Boolean()),
        owners: t.Optional(t.Boolean()),
        depth: t.Optional(t.String()),
        maxCompetitors: t.Optional(t.Number()),
      }),
    },
  )
  .post('/api/jobs/:id/cancel', async ({ params, status }) => {
    const r = await cancelJob(params.id);
    return r || status(404, { error: 'Nenhuma análise em andamento com esse id.' });
  })
  .post('/api/jobs/:id/competitors/:handle/:action', async ({ params, status }) => {
    const job = getJob(params.id) || (await loadJob(params.id));
    if (!job?.result) return status(404, { error: 'nao encontrado' });
    if (!['exclude', 'restore'].includes(params.action)) return status(400, { error: 'acao invalida' });
    const ok = await excludeCompetitor(job, params.handle.toLowerCase(), params.action === 'exclude');
    return ok ? { ok: true } : status(404, { error: 'concorrente nao encontrado' });
  })
  .post(
    '/api/jobs/:id/refresh',
    async ({ params, body, status }: Ctx) => {
      const job = getJob(params.id) || (await loadJob(params.id));
      if (!job?.result) return status(404, { error: 'nao encontrado' });
      if (job.status === 'running') return status(409, { error: 'ja existe uma atualizacao em andamento' });
      const add = (body?.add || []).map(cleanHandle).filter((h) => /^[a-z0-9._]{1,40}$/.test(h)).slice(0, 4);
      refreshJob(job, { replace: !!body?.replace, add });
      return status(202, { id: job.id });
    },
    { body: t.Optional(t.Object({ replace: t.Optional(t.Boolean()), add: t.Optional(t.Array(t.String({ maxLength: 200 }), { maxItems: 4 })) })) },
  )
  .post(
    '/api/jobs/:id/owners/:handle',
    async ({ params, body, status }: Ctx) => {
      const job = getJob(params.id) || (await loadJob(params.id));
      if (!job?.result) return status(404, { error: 'nao encontrado' });
      const acc = [job.result.me, ...job.result.competitors].find((c) => c.handle === params.handle.toLowerCase());
      if (acc?.owner?.status === 'running') return status(409, { error: 'consulta em andamento' });
      const ok = discoverOwner(job, params.handle.toLowerCase(), { cnpj: body?.cnpj });
      return ok ? status(202, { ok: true }) : status(404, { error: 'perfil nao encontrado' });
    },
    { body: t.Optional(t.Object({ cnpj: t.Optional(t.String({ maxLength: 30 })) })) },
  )
  .get('/api/settings', async () => publicSettings(), { beforeHandle: guard })
  .post('/api/settings/ai', async ({ body, status }: Ctx) => {
    try { await saveAi(body); return publicSettings(); } catch (e) { return status(400, { error: e.message }); }
  }, { beforeHandle: guard, body: t.Object({ provider: t.String(), model: t.Optional(t.String()), baseUrl: t.Optional(t.String()), apiKey: t.Optional(t.String()), clearKey: t.Optional(t.Boolean()) }) })
  .post('/api/settings/ai/test', async () => testAi(), { beforeHandle: guard })
  .post('/api/settings/monid', async ({ body, status }: Ctx) => {
    try { await saveMonidKey(body.apiKey); return publicSettings(); } catch (e) { return status(400, { error: e.message }); }
  }, { beforeHandle: guard, body: t.Object({ apiKey: t.String() }) })
  .post('/api/settings/claude-login', () => { claudeLogin(); return { started: true }; }, { beforeHandle: guard })
  .get('/api/jobs/:id/monitor', async ({ params }) => getMonitor(params.id))
  .post('/api/jobs/:id/monitor', async ({ params, body, status }: Ctx) => {
    try { return await setMonitor(params.id, body); } catch (e) { return status(400, { error: e.message }); }
  }, { body: t.Object({ enabled: t.Optional(t.Boolean()), frequency: t.Optional(t.String()) }) })
  .post('/api/jobs/:id/monitor/run', async ({ params, status }) => {
    const job = getJob(params.id) || (await loadJob(params.id));
    if (!job?.result) return status(404, { error: 'nao encontrado' });
    runMonitor(params.id, { manual: true });
    return status(202, { ok: true });
  })
  .get('/api/post-comments', async ({ query, status }) => {
    if (!/^https?:\/\//.test(query.url || '')) return status(400, { error: 'url invalida' });
    return postComments(query.platform, query.url);
  })
  .listen({ port: Number(process.env.PORT || 3000), hostname: process.env.HOST || '127.0.0.1' });

startScheduler();
console.log(`Radar Social (Elysia) em http://localhost:${app.server?.port}`);

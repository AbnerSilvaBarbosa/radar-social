// Camada fina sobre o CLI do Monid: executa endpoints, faz cache em disco e limita concorrencia.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { EndpointResult } from '../shared/types.ts';
import { Cancelled, bindKill, isCancelled, withSignal } from './cancel.js';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE_DIR = path.join(ROOT, 'data', 'cache');
const BIN = process.env.MONID_BIN || 'monid';
const CACHE_MS = Number(process.env.CACHE_HOURS || 6) * 3600 * 1000;
const MAX_PARALLEL = 4;

let running = 0;
const waiting = [];
async function slot() {
  if (running >= MAX_PARALLEL) await new Promise((r) => waiting.push(r));
  running++;
}
function release() {
  running--;
  waiting.shift()?.();
}

function exec(args: string[], timeoutMs: number): Promise<{ out: string; err: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(BIN, args, { env: { ...process.env, NO_COLOR: '1' } });
    let out = '';
    let err = '';
    const unbind = bindKill(child, reject);
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error('timeout'));
    }, timeoutMs);
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    child.on('error', (e) => {
      clearTimeout(timer); unbind();
      reject((e as any).code === 'ENOENT' ? new Error('CLI do Monid nao encontrado (npm i -g @monid-ai/cli)') : e);
    });
    child.on('close', () => {
      clearTimeout(timer); unbind();
      resolve({ out, err });
    });
  });
}

/**
 * Roda um endpoint do Monid.
 * @param {{provider:string, endpoint:string, body?:object, query?:object, waitSec?:number}} p
 * @returns {Promise<{ok:boolean, output?:any, cost:number, cached?:boolean, error?:string}>}
 */
export async function runEndpoint({ provider, endpoint, body, query, waitSec = 120 }: { provider: string; endpoint: string; body?: object; query?: object; waitSec?: number }): Promise<EndpointResult> {
  const key = createHash('sha1').update(JSON.stringify([provider, endpoint, body, query])).digest('hex');
  const file = path.join(CACHE_DIR, `${key}.json`);
  try {
    const cached = JSON.parse(await readFile(file, 'utf8'));
    if (Date.now() - cached.at < CACHE_MS) return { ok: true, output: cached.output, cost: 0, cached: true };
  } catch {}

  const args = ['run', '-p', provider, '-e', endpoint, '-w', String(waitSec), '-j'];
  if (body) args.push('-i', JSON.stringify(body));
  if (query) args.push('--query', JSON.stringify(query));

  await slot();
  try {
    if (isCancelled()) return { ok: false, cost: 0, error: 'cancelado' };
    const { out } = await exec(args, (waitSec + 30) * 1000);
    let json;
    try {
      json = JSON.parse(out.slice(out.indexOf('{')));
    } catch {
      return { ok: false, cost: 0, error: 'resposta invalida do Monid' };
    }
    if (json.error) return { ok: false, cost: 0, error: json.error.message || json.error.code };
    if (json.status !== 'COMPLETED') return { ok: false, cost: 0, error: `status ${json.status}` };
    const httpStatus = json.providerResponse?.httpStatus;
    if (httpStatus && httpStatus >= 400) return { ok: false, cost: 0, error: `provedor respondeu ${httpStatus}` };
    const cost = Number(json.price?.amount?.value || 0) * Number(json.billedUnits || 1);
    // Respostas grandes chegam como link de download em vez de inline: baixa o JSON de verdade.
    let output = json.output;
    if (output?.data?.download_link && /json/i.test(output.data.content_type || '')) {
      try {
        const r = await fetch(output.data.download_link, { signal: withSignal(45000) });
        if (r.ok) output = await r.json();
      } catch { /* mantem o link se falhar */ }
    }
    // Nao cacheia resposta vazia: ela pode ser falha momentanea do provedor.
    const empty = output == null || (typeof output === 'object' && Object.values(output).every((v) => Array.isArray(v) ? v.length === 0 : v == null));
    if (!empty) {
      await mkdir(CACHE_DIR, { recursive: true });
      await writeFile(file, JSON.stringify({ at: Date.now(), output }));
    }
    return { ok: true, output, cost };
  } catch (e) {
    return { ok: false, cost: 0, error: e instanceof Cancelled ? 'cancelado' : e.message };
  } finally {
    release();
  }
}

/** Tenta varios endpoints em ordem ate um devolver dado util. */
export async function runWithFallback(options: Parameters<typeof runEndpoint>[0][], isUseful: (o: any) => boolean): Promise<EndpointResult> {
  const errors: string[] = [];
  let cost = 0;
  for (const opt of options) {
    const r = await runEndpoint(opt);
    cost += r.cost;
    if (r.ok && isUseful(r.output)) return { ...r, cost, source: `${opt.provider}${opt.endpoint}` };
    errors.push(`${opt.provider}${opt.endpoint}: ${r.error || 'vazio'}`);
  }
  return { ok: false, cost, error: errors.join(' | ') };
}

export async function balance() {
  try {
    const { out } = await exec(['balance'], 30000);
    const m = out.match(/Balance:\s*\$?([\d.]+)/);
    return m ? Number(m[1]) : null;
  } catch {
    return null;
  }
}

/** Executa o CLI do Monid (usado pela tela de configuracoes). */
export const monidCli = (args, timeoutMs = 30000) => exec(args, timeoutMs);

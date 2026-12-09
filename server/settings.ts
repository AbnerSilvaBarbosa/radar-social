// Configuracoes locais (chave do Monid + provedor de IA). Segredos ficam so em data/settings.json (fora do git, modo 0600).
import { spawn } from 'node:child_process';
import { chmod, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { balance, monidCli } from './monid.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILE = path.join(ROOT, 'data', 'settings.json');
const CLAUDE_BIN = process.env.CLAUDE_BIN || 'claude';

/** Provedores de IA suportados. `kind`: cli | anthropic | openai (API compativel com OpenAI). */
export const PROVIDERS: Record<string, { label: string; kind: string; needsKey: boolean; model?: string; baseUrl?: string; keyUrl?: string }> = {
  'claude-cli': { label: 'Claude no seu computador', kind: 'cli', needsKey: false },
  anthropic: { label: 'Anthropic (API)', kind: 'anthropic', needsKey: true, model: 'claude-sonnet-5-5', keyUrl: 'https://console.anthropic.com/settings/keys' },
  openai: { label: 'OpenAI (API)', kind: 'openai', needsKey: true, baseUrl: 'https://api.openai.com/v1', model: 'gpt-4.1', keyUrl: 'https://platform.openai.com/api-keys' },
  openrouter: { label: 'OpenRouter', kind: 'openai', needsKey: true, baseUrl: 'https://openrouter.ai/api/v1', model: 'anthropic/claude-sonnet-4.5', keyUrl: 'https://openrouter.ai/keys' },
  gemini: { label: 'Google Gemini', kind: 'openai', needsKey: true, baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.5-flash', keyUrl: 'https://aistudio.google.com/apikey' },
  custom: { label: 'Local / personalizado (Ollama, LM Studio…)', kind: 'openai', needsKey: false, baseUrl: 'http://localhost:11434/v1', model: '' },
};

let cache = null;
async function read() {
  if (cache) return cache;
  try { cache = JSON.parse(await readFile(FILE, 'utf8')); } catch { cache = {}; }
  return cache;
}
async function write(s) {
  cache = s;
  await mkdir(path.dirname(FILE), { recursive: true });
  await writeFile(FILE, JSON.stringify(s, null, 2), { mode: 0o600 });
  await chmod(FILE, 0o600).catch(() => {});
}

/** Configuracao efetiva da IA: arquivo > variaveis de ambiente > padrao (CLI do Claude). */
export async function getAiConfig() {
  const s = (await read()).ai || {};
  const provider = s.provider || (process.env.ANTHROPIC_API_KEY ? 'anthropic' : 'claude-cli');
  const preset = PROVIDERS[provider] || PROVIDERS['claude-cli'];
  return {
    provider,
    kind: preset.kind,
    model: s.model || process.env.AI_MODEL || preset.model || '',
    baseUrl: s.baseUrl || preset.baseUrl || '',
    apiKey: s.apiKey || (provider === 'anthropic' ? process.env.ANTHROPIC_API_KEY : '') || '',
  };
}

export async function saveAi({ provider, model, baseUrl, apiKey, clearKey }) {
  if (!PROVIDERS[provider]) throw new Error('Provedor inválido');
  const all = await read();
  const prev = all.ai || {};
  const next: Record<string, any> = { provider, model: String(model || '').trim().slice(0, 120), baseUrl: String(baseUrl || '').trim().slice(0, 300) };
  if (next.baseUrl && !/^https?:\/\//.test(next.baseUrl)) throw new Error('A URL base precisa começar com http:// ou https://');
  // A chave so e trocada quando uma nova e enviada; chaves de outro provedor ficam guardadas separadas.
  next.keys = { ...(prev.keys || {}) };
  if (clearKey) delete next.keys[provider];
  else if (apiKey && apiKey.trim()) next.keys[provider] = apiKey.trim();
  next.apiKey = next.keys[provider] || '';
  await write({ ...all, ai: next });
}

const hint = (k) => (k ? `${k.slice(0, 4)}…${k.slice(-4)}` : '');

function run(bin: string, args: string[], timeoutMs = 15000): Promise<{ ok: boolean; out: string; err: string; missing?: boolean }> {
  return new Promise((resolve) => {
    let out = '', err = '', done = false;
    const fin = (r: any) => { if (!done) { done = true; resolve(r); } };
    let child;
    try { child = spawn(bin, args, { env: { ...process.env, NO_COLOR: '1' } }); } catch (e) { return fin({ ok: false, out: '', err: e.message, missing: true }); }
    const t = setTimeout(() => { child.kill('SIGKILL'); fin({ ok: false, out, err: 'timeout' }); }, timeoutMs);
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    child.on('error', (e) => { clearTimeout(t); fin({ ok: false, out, err: e.message, missing: e.code === 'ENOENT' }); });
    child.on('close', (code) => { clearTimeout(t); fin({ ok: code === 0, out, err }); });
  });
}

export async function claudeStatus() {
  const v = await run(CLAUDE_BIN, ['--version']);
  if (v.missing) return { installed: false, loggedIn: false };
  const st = await run(CLAUDE_BIN, ['auth', 'status']);
  let j: any = {};
  try { j = JSON.parse(st.out.slice(st.out.indexOf('{'))); } catch {}
  // Nao expomos e-mail/organizacao: so o necessario para a tela.
  return { installed: true, version: v.out.trim().split(' ')[0], loggedIn: !!j.loggedIn, authMethod: j.authMethod || null };
}

/** Abre o login oficial da Anthropic no navegador da maquina. A ferramenta nunca ve as credenciais. */
export function claudeLogin() {
  const child = spawn(CLAUDE_BIN, ['auth', 'login'], { detached: true, stdio: 'ignore' });
  child.on('error', () => {});
  child.unref();
}

const clean = (t) => String(t || '').replace(/\u001b\[[0-9;]*m/g, '');

export async function monidStatus() {
  const v = await monidCli(['--version'], 15000).then((r) => clean(r.out + r.err), () => '');
  const version = v.match(/\d+\.\d+\.\d+/)?.[0];
  if (!version) return { installed: false, authenticated: false };
  const w = await monidCli(['whoami'], 30000).then((r) => clean(r.out + r.err), () => '');
  const ok = /Authenticated/i.test(w) && /Workspace/i.test(w);
  const workspace = w.match(/Workspace[\s\S]*?Name:\s*(.+)/)?.[1]?.trim() || null;
  return { installed: true, version, authenticated: ok, workspace, balance: ok ? await balance() : null };
}

export async function saveMonidKey(key) {
  const k = String(key || '').trim();
  if (!/^monid_(live|test)_[A-Za-z0-9]{10,}$/.test(k)) throw new Error('Essa chave não parece uma chave do Monid (começa com monid_live_).');
  const r = await monidCli(['keys', 'add', '-k', k, '-l', 'radar-social'], 30000);
  if (!/added|activated/i.test(r.out)) throw new Error(`Não foi possível salvar a chave: ${(r.out || r.err || '').slice(0, 160)}`);
  const st = await monidStatus();
  if (!st.authenticated) throw new Error('A chave foi salva, mas o Monid não autenticou. Confira se ela está correta e ativa.');
  return st;
}

export async function publicSettings() {
  const cfg = await getAiConfig();
  const keys = (await read()).ai?.keys || {};
  const [monid, claude] = await Promise.all([monidStatus(), claudeStatus()]);
  const needsKey = PROVIDERS[cfg.provider].needsKey;
  const aiReady = cfg.kind === 'cli' ? claude.installed && claude.loggedIn : needsKey ? !!cfg.apiKey : !!cfg.baseUrl && !!cfg.model;
  return {
    ai: { provider: cfg.provider, model: cfg.model, baseUrl: cfg.baseUrl, hasKey: !!cfg.apiKey, keyHint: hint(cfg.apiKey), savedKeys: Object.keys(keys), ready: aiReady },
    providers: Object.fromEntries(Object.entries(PROVIDERS).map(([k, p]) => [k, { label: p.label, kind: p.kind, needsKey: p.needsKey, model: p.model || '', baseUrl: p.baseUrl || '', keyUrl: p.keyUrl || '' }])),
    monid,
    claude,
  };
}

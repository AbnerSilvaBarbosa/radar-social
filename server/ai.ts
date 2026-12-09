// Camada de IA. Usa a API da Anthropic se ANTHROPIC_API_KEY existir; senao usa o CLI `claude -p`
// (login do proprio usuario, sem ferramentas e sem acesso ao projeto).
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { getAiConfig } from './settings.js';
import { Cancelled, bindKill, isCancelled, withSignal } from './cancel.js';

const CLAUDE_BIN = process.env.CLAUDE_BIN || 'claude';
const CWD = path.join(os.tmpdir(), 'radar-social-ai');

function viaCli(cfg, system, prompt, timeoutMs) {
  return new Promise(async (resolve, reject) => {
    await mkdir(CWD, { recursive: true });
    const args = ['-p', '--tools', '', '--no-session-persistence', '--system-prompt', system];
    if (cfg.model) args.push('--model', cfg.model);
    const child = spawn(CLAUDE_BIN, args, { cwd: CWD, env: { ...process.env, NO_COLOR: '1' } });
    let out = '';
    let err = '';
    const unbind = bindKill(child, reject);
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error('IA demorou demais'));
    }, timeoutMs);
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    child.on('error', (e) => {
      clearTimeout(timer);
      reject(new Error((e as any).code === 'ENOENT' ? 'CLI do Claude nao encontrado (defina ANTHROPIC_API_KEY ou instale o claude)' : e.message));
    });
    child.on('close', (code) => {
      clearTimeout(timer); unbind();
      if (code !== 0 && !out.trim()) reject(new Error(`claude saiu com ${code}: ${err.slice(0, 200)}`));
      else resolve(out);
    });
    child.stdin.end(prompt);
  });
}

async function viaAnthropic(cfg, system, prompt, timeoutMs) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    signal: withSignal(timeoutMs),
    headers: { 'content-type': 'application/json', 'x-api-key': cfg.apiKey, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: cfg.model || 'claude-sonnet-5-5', max_tokens: 8000, system, messages: [{ role: 'user', content: prompt }] }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error?.message || `Anthropic API ${res.status}`);
  return j.content?.map((c) => c.text || '').join('') || '';
}

// OpenAI e qualquer API compativel (OpenRouter, Gemini, Ollama, LM Studio...)
async function viaOpenAI(cfg, system, prompt, timeoutMs) {
  const res = await fetch(`${cfg.baseUrl.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    signal: withSignal(timeoutMs),
    headers: { 'content-type': 'application/json', ...(cfg.apiKey ? { authorization: `Bearer ${cfg.apiKey}` } : {}) },
    body: JSON.stringify({ model: cfg.model, messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }] }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error?.message || (Array.isArray(j) ? j[0]?.error?.message : '') || `API ${res.status}`);
  return j.choices?.[0]?.message?.content || '';
}

function extractJson(text) {
  const t = text.replace(/```(?:json)?/g, '');
  const a = t.indexOf('{');
  const b = t.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('IA nao devolveu JSON');
  return JSON.parse(t.slice(a, b + 1));
}

/** Pergunta e devolve um objeto JSON. Tenta de novo uma vez se o JSON vier quebrado. */
export async function askJSON(system, prompt, { timeoutMs = 300000 } = {}) {
  const sys = `${system}\nResponda SEMPRE e SOMENTE com um unico objeto JSON valido, em portugues do Brasil, sem texto fora do JSON.`;
  const cfg = await getAiConfig();
  if (cfg.kind !== 'cli' && !cfg.apiKey && cfg.provider !== 'custom') throw new Error('Nenhuma chave de IA configurada. Abra Configurações e conecte uma IA.');
  const call = { cli: viaCli, anthropic: viaAnthropic, openai: viaOpenAI }[cfg.kind];
  let lastErr;
  for (let i = 0; i < 2; i++) {
    try {
      return extractJson(await call(cfg, sys, prompt, timeoutMs));
    } catch (e) {
      if (e instanceof Cancelled || isCancelled()) throw new Cancelled();
      lastErr = e;
    }
  }
  throw lastErr;
}

/** Teste rapido da conexao com a IA configurada. */
export async function testAi() {
  const cfg = await getAiConfig();
  const t0 = Date.now();
  try {
    const r = await askJSON('Voce e um teste de conexao.', 'Responda com {"ok": true}', { timeoutMs: 90000 });
    return { ok: r.ok === true || !!r, ms: Date.now() - t0, provider: cfg.provider, model: cfg.model || '(padrão)' };
  } catch (e) {
    return { ok: false, ms: Date.now() - t0, provider: cfg.provider, error: e.message };
  }
}

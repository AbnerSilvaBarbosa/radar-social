// Cancelamento cooperativo: cada analise roda dentro de um contexto com um AbortSignal que chega
// ate as chamadas ao Monid e a IA, sem precisar passar parametros por todas as funcoes.
import { AsyncLocalStorage } from 'node:async_hooks';

export const ctx = new AsyncLocalStorage<{ signal?: AbortSignal }>();

export class Cancelled extends Error {
  constructor() { super('cancelado'); this.name = 'Cancelled'; }
}

export const sigOf = () => ctx.getStore()?.signal;
export const isCancelled = () => !!sigOf()?.aborted;

/** Mata o processo filho e rejeita a promessa quando a analise for cancelada. Devolve o "desligar". */
export function bindKill(child: { kill: (s?: any) => any }, reject: (e: any) => void) {
  const s = sigOf();
  if (!s) return () => {};
  const on = () => { try { child.kill('SIGKILL'); } catch {} reject(new Cancelled()); };
  if (s.aborted) { on(); return () => {}; }
  s.addEventListener('abort', on, { once: true });
  return () => s.removeEventListener('abort', on);
}

/** Sinal para fetch: expira por tempo ou por cancelamento. */
export function withSignal(timeoutMs: number) {
  const t = AbortSignal.timeout(timeoutMs);
  const s = sigOf();
  return s ? AbortSignal.any([t, s]) : t;
}

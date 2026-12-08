export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const fmt = (n) => (n == null || Number.isNaN(n) ? '–' : new Intl.NumberFormat('pt-BR', { notation: Math.abs(n) >= 100000 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(n));
export const date = (d) => (d ? new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '') : '');
export const safeUrl = (u) => (/^https?:\/\//.test(u || '') ? u : '#');
export const initials = (s) => String(s || '?').replace(/[^\p{L}\p{N} ]/gu, '').trim().slice(0, 2).toUpperCase() || '?';

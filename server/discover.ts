// Descoberta de concorrentes: busca perfis do Instagram por termos que a IA derivou do negocio.
import { runEndpoint } from './monid.js';

export async function findCandidates(queries, exclude = new Set()) {
  let cost = 0;
  const seen = new Map();
  const results = await Promise.all(
    queries.slice(0, 4).map((q) => runEndpoint({ provider: 'scrapecreators', endpoint: '/instagram/search-profiles', query: { query: q } })),
  );
  for (const r of results) {
    cost += r.cost;
    for (const p of r.output?.profiles || []) {
      const handle = String(p.username || '').toLowerCase();
      if (!handle || exclude.has(handle) || seen.has(handle) || p.is_private) continue;
      seen.set(handle, {
        handle,
        name: p.full_name || handle,
        bio: (p.biography || '').slice(0, 240),
        link: p.bio_links?.find((l) => l.url && !/wa\.me/i.test(l.url))?.url || p.external_url || null,
        verified: !!p.is_verified,
        followers: p.follower_count ?? null,
      });
    }
  }
  const errors = results.filter((r) => !r.ok).map((r) => r.error);
  return { candidates: [...seen.values()].slice(0, 30), cost, error: seen.size ? undefined : errors[0] || 'nenhum perfil encontrado' };
}

import { describe, expect, test } from 'bun:test';
import { accountMetrics, rankPosts } from '../server/analyze';
import { cleanHandle, markHiddenLikes } from '../server/collectors';
import { extractCnpjs, maskCnpj, validCnpj } from '../server/owners';
import { Cancelled, ctx, isCancelled } from '../server/cancel';
import type { Post } from '../shared/types';

const post = (o: Partial<Post>): Post => ({ platform: 'instagram', id: String(Math.random()), handle: 'a', url: 'https://x', text: '', likes: 10, comments: 1, postedAt: '2026-12-01T12:00:00Z', ...o });

describe('curtidas escondidas do Instagram', () => {
  test('o valor 3 vira indisponivel e some das medias', () => {
    const posts = markHiddenLikes([post({ likes: 3, comments: 57 }), post({ likes: 100, comments: 10 }), post({ likes: 300, comments: 20 })]);
    expect(posts[0].likes).toBeNull();
    expect(posts[0].likesHidden).toBe(true);
    const m = accountMetrics({ followers: 1000 } as any, posts);
    expect(m.hiddenLikes).toBe(1);
    expect(m.postsAnalyzed).toBe(3);
    expect(m.avgLikes).toBe(200);
  });
  test('post escondido fica fora do ranking de engajamento', () => {
    const ranked = rankPosts([post({ id: 'h', likes: 3, likesHidden: true } as any), post({ id: 'ok', likes: 50 })], { a: 1000 });
    expect(ranked[0].id).toBe('ok');
    expect(ranked.find((p) => p.id === 'h')?.rate).toBeNull();
  });
  test('so afeta o Instagram', () => {
    const [p] = markHiddenLikes([post({ platform: 'tiktok', likes: 3 })]);
    expect(p.likes).toBe(3);
  });
});

describe('metricas', () => {
  test('taxa de engajamento e frequencia', () => {
    const posts = [post({ likes: 90, comments: 10, postedAt: '2026-12-08T12:00:00Z' }), post({ likes: 90, comments: 10, postedAt: '2026-12-01T12:00:00Z' })];
    const m = accountMetrics({ followers: 1000 } as any, posts);
    expect(m.engagementRate).toBe(10);
    expect(m.postsPerWeek).toBe(1);
  });
  test('sem posts nao inventa taxa', () => {
    expect(accountMetrics({ followers: 1000 } as any, []).engagementRate).toBeNull();
  });
});

describe('handles e CNPJ', () => {
  test('cleanHandle aceita @ e URL', () => {
    expect(cleanHandle('@MBSeducacao')).toBe('mbseducacao');
    expect(cleanHandle('https://www.instagram.com/nike/?hl=pt')).toBe('nike');
  });
  test('valida digito verificador', () => {
    expect(validCnpj('11.222.333/0001-81')).toBe(true);
    expect(validCnpj('11.222.333/0001-82')).toBe(false);
    expect(maskCnpj('11222333000181')).toBe('11.222.333/0001-81');
    expect(extractCnpjs('CNPJ 11.222.333/0001-81 e 12.345.678/0001-00')).toContain('11222333000181');
  });
});

describe('cancelamento', () => {
  test('fora de uma analise nao esta cancelado', () => expect(isCancelled()).toBe(false));
  test('abortar o sinal marca como cancelado', async () => {
    const ac = new AbortController();
    await ctx.run({ signal: ac.signal }, async () => {
      expect(isCancelled()).toBe(false);
      ac.abort();
      expect(isCancelled()).toBe(true);
    });
    expect(new Cancelled().name).toBe('Cancelled');
  });
});

import { describe, expect, it } from 'vitest';
import { commentsToHandle } from './facebookComments';

const now = new Date('2026-11-30T10:00:00Z');
const at = (minAgo: number) => new Date(now.getTime() - minAgo * 60_000).toISOString();
const c = (id: string, minAgo: number, extra: Record<string, unknown> = {}) => ({ id, message: 'CF A1', createdTime: at(minAgo), fromId: 'u1', ...extra });

describe('commentsToHandle', () => {
  it('keeps recent customer comments, oldest first', () => {
    const out = commentsToHandle([c('b', 1), c('a', 3)], { pageId: 'p', handled: new Set(), now });
    expect(out.map((x) => x.id)).toEqual(['a', 'b']);
  });

  it('skips old, handled, empty, the page itself and repeats', () => {
    const out = commentsToHandle(
      [c('old', 30), c('done', 1), c('empty', 1, { message: '  ' }), c('page', 1, { fromId: 'p' }), c('anon', 1, { fromId: null }), c('ok', 2), c('ok', 2)],
      { pageId: 'p', handled: new Set(['done']), now },
    );
    expect(out.map((x) => x.id)).toEqual(['ok']);
  });
});

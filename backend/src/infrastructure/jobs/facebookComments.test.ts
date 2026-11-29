import { describe, expect, it } from 'vitest';
import { commentPollEnabled } from './facebookComments';

describe('commentPollEnabled', () => {
  it('runs in production only, unless told otherwise', () => {
    expect(commentPollEnabled({ NODE_ENV: 'production' })).toBe(true);
    expect(commentPollEnabled({ NODE_ENV: 'development' })).toBe(false);
    expect(commentPollEnabled({})).toBe(false);
    expect(commentPollEnabled({ NODE_ENV: 'development', FB_COMMENT_POLL: 'on' })).toBe(true);
    expect(commentPollEnabled({ NODE_ENV: 'production', FB_COMMENT_POLL: 'off' })).toBe(false);
  });
});

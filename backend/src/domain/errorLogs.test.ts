import { describe, it, expect } from 'vitest';
import { cleanReport, fingerprintKey, scrub } from './errorLogs';

describe('error records', () => {
  it('hides passwords, tokens and keys', () => {
    expect(scrub('login failed password=hunter2 for x')).toBe('login failed password=[hidden] for x');
    expect(scrub('Authorization: Bearer eyJhbGciOi.abc.def')).not.toContain('eyJ');
    expect(scrub('{"token":"abc123"}')).toBe('{"token":"[hidden]"}');
  });
  it('keeps the path without its query string', () => {
    expect(cleanReport({ source: 'browser', message: 'x', path: '/track?orderNo=SO1&phone=020555' }).path).toBe('/track');
  });
  it('groups one error across ids and numbers, keeps different places apart', () => {
    const a = fingerprintKey({ source: 'server', message: 'Order 15 not found', stack: 'Error\n    at get (/app/src/A.ts:10:5)', path: '/api/orders/15' });
    const b = fingerprintKey({ source: 'server', message: 'Order 99 not found', stack: 'Error\n    at get (/app/src/A.ts:10:5)', path: '/api/orders/99' });
    const c = fingerprintKey({ source: 'server', message: 'Order 15 not found', stack: 'Error\n    at other (/app/src/B.ts:3:1)', path: '/api/orders/15' });
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(fingerprintKey({ source: 'browser', message: 'x', stack: 'f@http://s/_nuxt/entry.3f9a2c1d.js:1:2' }))
      .toBe(fingerprintKey({ source: 'browser', message: 'x', stack: 'f@http://s/_nuxt/entry.77aa00ff.js:1:2' }));
  });
});

import { describe, expect, it } from 'vitest';
import { idParam } from './http';

describe('idParam', () => {
  it('parses valid idParam values and rejects invalid objects', () => {
    expect(idParam('42')).toBe(42);
    expect(idParam(7)).toBe(7);
    expect(() => idParam({ params: { id: '42' } })).toThrow('Invalid id');
  });
});

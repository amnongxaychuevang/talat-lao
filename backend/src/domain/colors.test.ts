import { describe, it, expect } from 'vitest';
import { colorEnFor, resolveColorEn } from './colors';

describe('English colour names', () => {
  it('knows the usual Lao colours', () => {
    expect(colorEnFor('ດຳ')).toBe('Black');
    expect(colorEnFor(' ກົມທ່າ ')).toBe('Navy');
  });
  it('translates two-tone names only when every part is known', () => {
    expect(colorEnFor('ດຳ/ຂາວ')).toBe('Black/White');
    expect(colorEnFor('ດຳ - ແດງ')).toBe('Black/Red');
    expect(colorEnFor('ດຳ/ສີພິເສດ')).toBeNull();
    expect(colorEnFor('ສີພິເສດ')).toBeNull();
    expect(colorEnFor('')).toBeNull();
  });
  it('keeps what the shop typed, else fills from the list', () => {
    expect(resolveColorEn('ດຳ', 'Jet black')).toBe('Jet black');
    expect(resolveColorEn('ດຳ', '')).toBe('Black');
    expect(resolveColorEn('ສີພິເສດ', null)).toBeNull();
  });
});

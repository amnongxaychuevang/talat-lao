import { describe, it, expect } from 'vitest';
import { isSafeBannerLink, isShowing } from './banners';

describe('banners', () => {
  const now = new Date('2026-11-20T10:00:00Z');
  it('shows only when on and inside its dates', () => {
    expect(isShowing({ isActive: true }, now)).toBe(true);
    expect(isShowing({ isActive: false }, now)).toBe(false);
    expect(isShowing({ isActive: true, startsAt: new Date('2026-11-21') }, now)).toBe(false);
    expect(isShowing({ isActive: true, endsAt: new Date('2026-11-20T09:00:00Z') }, now)).toBe(false);
    expect(isShowing({ isActive: true, startsAt: new Date('2026-11-01'), endsAt: new Date('2026-12-01') }, now)).toBe(true);
  });
  it('links inside the shop or to https pages only', () => {
    expect(isSafeBannerLink('/?category=3')).toBe(true);
    expect(isSafeBannerLink('/product/12')).toBe(true);
    expect(isSafeBannerLink('https://facebook.com/shop')).toBe(true);
    expect(isSafeBannerLink('//evil.com')).toBe(false);
    expect(isSafeBannerLink('javascript:alert(1)')).toBe(false);
    expect(isSafeBannerLink('http://plain.com')).toBe(false);
  });
});

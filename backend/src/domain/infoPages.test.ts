import { describe, it, expect } from 'vitest';
import { isInfoPage, publishedInOrder } from './infoPages';

describe('information pages', () => {
  it('knows only its own pages', () => {
    expect(isInfoPage('about')).toBe(true);
    expect(isInfoPage('../etc')).toBe(false);
  });
  it('lists published pages in footer order', () => {
    const pages = [
      { slug: 'privacy', isPublished: true },
      { slug: 'about', isPublished: true },
      { slug: 'returns', isPublished: false },
      { slug: 'old', isPublished: true },
    ];
    expect(publishedInOrder(pages).map((p) => p.slug)).toEqual(['about', 'privacy']);
  });
});

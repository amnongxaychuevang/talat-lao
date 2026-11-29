// The information pages a shop has, in the order the footer lists them. The set is fixed:
// the admin writes them, but does not invent new addresses (keeps links and the menu tidy).
export const INFO_PAGES = ['about', 'contact', 'shipping', 'returns', 'privacy', 'terms', 'sellers'] as const;
export type InfoPageSlug = (typeof INFO_PAGES)[number];

export const isInfoPage = (slug: string): slug is InfoPageSlug => (INFO_PAGES as readonly string[]).includes(slug);

/** Footer order of the pages that are published. */
export const publishedInOrder = <T extends { slug: string; isPublished: boolean }>(pages: T[]) =>
  INFO_PAGES.map((slug) => pages.find((p) => p.slug === slug)).filter((p): p is T => !!p && p.isPublished);

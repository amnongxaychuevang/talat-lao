// Search engines' list of the shop's pages: home, every active shop storefront, every product family, published info pages.
interface SitemapData {
  products: { productId: number; updatedAt: string | null }[];
  pages: { slug: string; updatedAt: string | null }[];
  shops?: { slug: string; updatedAt: string | null }[];
}

const xmlEscape = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]!));
const entry = (loc: string, lastmod?: string | null, priority?: string) =>
  `  <url><loc>${xmlEscape(loc)}</loc>${lastmod ? `<lastmod>${lastmod.slice(0, 10)}</lastmod>` : ''}${priority ? `<priority>${priority}</priority>` : ''}</url>`;

export default defineEventHandler(async (event) => {
  const base = siteUrl(event);
  let data: SitemapData = { products: [], pages: [], shops: [] };
  try {
    data = (await $fetch<{ data: SitemapData }>(`${serverApiBase()}/seo/sitemap`)).data;
  } catch {
    // API down: still answer with the home page rather than an error.
  }
  const urls = [
    entry(`${base}/`, null, '1.0'),
    ...(data.shops ?? []).map((s) => entry(`${base}/shop/${s.slug}`, s.updatedAt, '0.9')),
    ...data.products.map((p) => entry(`${base}/product/${p.productId}`, p.updatedAt, '0.8')),
    ...data.pages.map((p) => entry(`${base}/info/${p.slug}`, p.updatedAt, '0.4')),
  ];
  setHeader(event, 'Content-Type', 'application/xml; charset=utf-8');
  setHeader(event, 'Cache-Control', 'public, max-age=600');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
});

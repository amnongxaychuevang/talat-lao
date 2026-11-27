import prisma from '../../infrastructure/database/PrismaClient';
import productRepository from '../../infrastructure/repositories/ProductRepository';
import infoPageRepository from '../../infrastructure/repositories/InfoPageRepository';
import { groupKey, groupProducts } from '../../domain/productGroups';
import { publishedInOrder } from '../../domain/infoPages';
import { activePromoPrice } from '../../domain/pricing';

const latest = (dates: (Date | null | undefined)[]) => {
  const times = dates.filter((d): d is Date => !!d).map((d) => d.getTime());
  return times.length ? new Date(Math.max(...times)) : null;
};

const xmlEscape = (s: string) =>
  s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]!));

function resolveBaseUrl(req: any): string {
  const configured = (process.env.PUBLIC_URL || '').trim().replace(/\/+$/, '');
  if (configured) return configured;
  const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get?.('host') || 'localhost:3000';
  return `${proto}://${host}`.replace(/\/+$/, '');
}

export interface CatalogFeedItem {
  id: string;
  productId: number;
  canonicalProductId: number;
  itemGroupId: string;
  sku: string;
  title: string;
  description: string;
  brand: string;
  category: string;
  color: string | null;
  size: string | null;
  price: number;
  salePrice: number | null;
  currency: string;
  availability: 'in stock' | 'out of stock';
  condition: 'new';
  imageUrl: string | null;
  shopId: number;
  shopName: string | null;
  shopSlug: string | null;
}

async function buildCatalogFeedItems(query: any): Promise<CatalogFeedItem[]> {
  let shopId = query?.shopId ? parseInt(String(query.shopId), 10) || undefined : undefined;
  const shopSlug = typeof query?.shop === 'string' ? query.shop.trim() : '';
  if (!shopId && shopSlug) {
    const shop = await prisma.shop.findFirst({
      where: { slug: shopSlug, isActive: true, deletedAt: null },
      select: { shopId: true },
    });
    if (shop) shopId = shop.shopId;
  }

  const products = await productRepository.listFamilies({ shopId });
  const groups = groupProducts(products);
  const items: CatalogFeedItem[] = [];

  for (const { items: familyItems } of groups) {
    if (!familyItems.length) continue;
    const canonicalProductId = Math.min(...familyItems.map((p) => p.productId));
    const familyKey = groupKey(familyItems[0]);
    const fallbackImage = familyItems.find((p) => p.imageUrl)?.imageUrl ?? null;

    for (const p of familyItems) {
      const standardPrice = Number(p.standardPrice) || 0;
      const promo = activePromoPrice(p);
      const salePrice = promo != null && promo < standardPrice ? Number(promo) : null;
      const variantSuffix = [p.color, p.size].filter(Boolean).join(' / ');
      const title = variantSuffix ? `${p.name} (${variantSuffix})` : p.name;
      const description = (p.description || p.descriptionEn || title).trim();
      const brand = (p.brand || p.shop?.name || 'TalatLao').trim();

      items.push({
        id: String(p.productId),
        productId: p.productId,
        canonicalProductId,
        itemGroupId: `${p.shopId ?? 1}-${familyKey || canonicalProductId}`,
        sku: p.sku,
        title,
        description,
        brand,
        category: p.category?.name || p.category?.nameEn || '',
        color: p.color ?? null,
        size: p.size ?? null,
        price: standardPrice,
        salePrice,
        currency: 'LAK',
        availability: (p.stockQty ?? 0) > 0 ? 'in stock' : 'out of stock',
        condition: 'new',
        imageUrl: p.imageUrl ?? fallbackImage,
        shopId: p.shopId ?? 1,
        shopName: p.shop?.name ?? null,
        shopSlug: p.shop?.slug ?? null,
      });
    }
  }

  return items;
}

export function renderCatalogRssXml(items: CatalogFeedItem[], baseUrl: string, feedTitle: string): string {
  const base = baseUrl.replace(/\/+$/, '');
  const xmlItems = items.map((item) => {
    const link = `${base}/product/${item.canonicalProductId}`;
    const imageLink = item.imageUrl
      ? item.imageUrl.startsWith('http')
        ? item.imageUrl
        : `${base}${item.imageUrl.startsWith('/') ? '' : '/'}${item.imageUrl}`
      : '';
    const lines = [
      '    <item>',
      `      <g:id>${xmlEscape(item.id)}</g:id>`,
      `      <g:item_group_id>${xmlEscape(item.itemGroupId)}</g:item_group_id>`,
      `      <g:mpn>${xmlEscape(item.sku)}</g:mpn>`,
      `      <g:title>${xmlEscape(item.title)}</g:title>`,
      `      <g:description>${xmlEscape(item.description)}</g:description>`,
      `      <g:link>${xmlEscape(link)}</g:link>`,
      imageLink ? `      <g:image_link>${xmlEscape(imageLink)}</g:image_link>` : '',
      `      <g:brand>${xmlEscape(item.brand)}</g:brand>`,
      `      <g:condition>${item.condition}</g:condition>`,
      `      <g:availability>${item.availability}</g:availability>`,
      `      <g:price>${item.price} ${item.currency}</g:price>`,
      item.salePrice != null ? `      <g:sale_price>${item.salePrice} ${item.currency}</g:sale_price>` : '',
      item.category ? `      <g:product_type>${xmlEscape(item.category)}</g:product_type>` : '',
      item.color ? `      <g:color>${xmlEscape(item.color)}</g:color>` : '',
      item.size ? `      <g:size>${xmlEscape(item.size)}</g:size>` : '',
      '    </item>',
    ].filter(Boolean);
    return lines.join('\n');
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0">',
    '  <channel>',
    `    <title>${xmlEscape(feedTitle)}</title>`,
    `    <link>${xmlEscape(base)}</link>`,
    '    <description>Dynamic Product Feed for Facebook, TikTok &amp; Google Merchant Center</description>',
    ...xmlItems,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}

class SeoController {
  /**
   * Public: what search engines should find. One address per product family (its lowest
   * product id, the same one the product page names as canonical), active shops, and published info pages.
   */
  async sitemap(req: any, res: any, next: any) {
    try {
      const [products, pages, shops] = await Promise.all([
        productRepository.listFamilies(),
        infoPageRepository.list(),
        prisma.shop
          .findMany({
            where: { isActive: true, deletedAt: null },
            select: { slug: true, updatedAt: true },
            orderBy: { shopId: 'asc' },
          })
          .catch(() => []),
      ]);
      const families = groupProducts(products).map(({ items }) => ({
        productId: Math.min(...items.map((p) => p.productId)),
        updatedAt: latest(items.map((p) => p.updatedAt ?? p.createdAt)),
      }));
      res.set('Cache-Control', 'public, max-age=600');
      res.json({
        success: true,
        data: {
          products: families,
          pages: publishedInOrder(pages).map((p) => ({ slug: p.slug, updatedAt: p.updatedAt })),
          shops: shops.map((s) => ({ slug: s.slug, updatedAt: s.updatedAt })),
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /** Public JSON product catalog data for Nitro feed routes or Meta Catalog JSON consumers */
  async catalogFeed(req: any, res: any, next: any) {
    try {
      const items = await buildCatalogFeedItems(req.query);
      res.set('Cache-Control', 'public, max-age=600');
      res.json({
        success: true,
        data: { items },
      });
    } catch (error) {
      next(error);
    }
  }

  /** Public Meta / Facebook Commerce Manager JSON Catalog Feed */
  async facebookCatalogJson(req: any, res: any, next: any) {
    try {
      const base = resolveBaseUrl(req);
      const items = await buildCatalogFeedItems(req.query);
      const data = items.map((item) => ({
        id: item.id,
        item_group_id: item.itemGroupId,
        mpn: item.sku,
        title: item.title,
        description: item.description,
        availability: item.availability,
        condition: item.condition,
        price: `${item.price} ${item.currency}`,
        ...(item.salePrice != null ? { sale_price: `${item.salePrice} ${item.currency}` } : {}),
        link: `${base}/product/${item.canonicalProductId}`,
        image_link: item.imageUrl
          ? item.imageUrl.startsWith('http')
            ? item.imageUrl
            : `${base}${item.imageUrl.startsWith('/') ? '' : '/'}${item.imageUrl}`
          : '',
        brand: item.brand,
        ...(item.color ? { color: item.color } : {}),
        ...(item.size ? { size: item.size } : {}),
        ...(item.category ? { product_type: item.category } : {}),
      }));
      res.set('Cache-Control', 'public, max-age=600');
      res.json({ data });
    } catch (error) {
      next(error);
    }
  }

  /** Public Facebook / TikTok Dynamic Product Ads XML Feed (RSS 2.0 + g: namespace) */
  async facebookCatalogXml(req: any, res: any, next: any) {
    try {
      const base = resolveBaseUrl(req);
      const items = await buildCatalogFeedItems(req.query);
      const xml = renderCatalogRssXml(items, base, 'Facebook Product Catalog Feed');
      res.set('Content-Type', 'application/xml; charset=utf-8');
      res.set('Cache-Control', 'public, max-age=600');
      res.send(xml);
    } catch (error) {
      next(error);
    }
  }

  /** Public Google Merchant Center XML Feed (RSS 2.0 + g: namespace) */
  async googleMerchantXml(req: any, res: any, next: any) {
    try {
      const base = resolveBaseUrl(req);
      const items = await buildCatalogFeedItems(req.query);
      const xml = renderCatalogRssXml(items, base, 'Google Merchant Center Product Feed');
      res.set('Content-Type', 'application/xml; charset=utf-8');
      res.set('Cache-Control', 'public, max-age=600');
      res.send(xml);
    } catch (error) {
      next(error);
    }
  }
}

export default new SeoController();

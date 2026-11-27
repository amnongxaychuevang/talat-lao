// Shared product feed helper for Facebook / TikTok Catalog and Google Merchant Center feeds.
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

const xmlEscape = (s: string) =>
  s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]!));

export async function fetchCatalogFeedItems(query: Record<string, unknown>): Promise<CatalogFeedItem[]> {
  try {
    const params = new URLSearchParams();
    if (typeof query.shopId === 'string' && query.shopId) params.set('shopId', query.shopId);
    if (typeof query.shop === 'string' && query.shop) params.set('shop', query.shop);
    const qs = params.toString();
    const res = await $fetch<{ data: { items: CatalogFeedItem[] } }>(
      `${serverApiBase()}/seo/catalog-feed${qs ? `?${qs}` : ''}`,
    );
    return res.data?.items ?? [];
  } catch {
    return [];
  }
}

export function buildRssCatalogXml(items: CatalogFeedItem[], base: string, title: string): string {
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
    `    <title>${xmlEscape(title)}</title>`,
    `    <link>${xmlEscape(base)}</link>`,
    '    <description>Dynamic Product Feed for Facebook, TikTok &amp; Google Merchant Center</description>',
    ...xmlItems,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}

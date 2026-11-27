export default defineEventHandler(async (event) => {
  const base = siteUrl(event);
  const query = getQuery(event);
  const items = await fetchCatalogFeedItems(query);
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
  setHeader(event, 'Cache-Control', 'public, max-age=600');
  return { data };
});

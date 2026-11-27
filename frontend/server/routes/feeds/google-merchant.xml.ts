export default defineEventHandler(async (event) => {
  const base = siteUrl(event);
  const query = getQuery(event);
  const items = await fetchCatalogFeedItems(query);
  setHeader(event, 'Content-Type', 'application/xml; charset=utf-8');
  setHeader(event, 'Cache-Control', 'public, max-age=600');
  return buildRssCatalogXml(items, base, 'Google Merchant Center Product Feed');
});

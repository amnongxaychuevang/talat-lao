// The shop front is open to search engines; the back office, accounts, checkout and bill pages are not.
export default defineEventHandler((event) => {
  setHeader(event, 'Content-Type', 'text/plain; charset=utf-8');
  return [
    'User-agent: *',
    'Disallow: /admin',
    'Disallow: /account',
    'Disallow: /checkout',
    'Disallow: /track',
    'Disallow: /login',
    'Disallow: /register',
    '',
    `Sitemap: ${siteUrl(event)}/sitemap.xml`,
    '',
  ].join('\n');
});

// The request type Nitro hands to handlers (taken from it, so there is one h3 version in play).
type H3Event = Parameters<typeof getRequestURL>[0];

/** The shop's public address: NUXT_PUBLIC_SITE_URL (PUBLIC_URL in Docker), else the address asked for. */
export function siteUrl(event: H3Event) {
  const configured = (useRuntimeConfig().public.siteUrl as string) || '';
  return (configured || getRequestURL(event).origin).replace(/\/$/, '');
}

/** The API as the server reaches it (private network in Docker, public address otherwise). */
export function serverApiBase() {
  const config = useRuntimeConfig();
  return ((config.apiBaseUrlServer as string) || (config.public.apiBaseUrl as string)).replace(/\/$/, '');
}

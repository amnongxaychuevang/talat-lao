/** Absolute address of a path on the shop (configured site address, else the one being served). */
export function useSiteUrl() {
  const configured = (useRuntimeConfig().public.siteUrl as string) || '';
  const base = (configured || useRequestURL().origin).replace(/\/$/, '');
  return (path = '/') => `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

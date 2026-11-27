// Product photos are served by the API server under /uploads; turn a stored
// path into a full URL on that server.
export function useMediaUrl() {
  const apiBase = useRuntimeConfig().public.apiBaseUrl as string;
  const origin = apiBase.replace(/\/api\/?$/, '');
  return (url: string | null | undefined) => {
    if (!url) return null;
    return /^https?:\/\//.test(url) ? url : `${origin}${url}`;
  };
}

/**
 * The small copy of a product photo (480px) for cards, thumbnails and swatches: the server saves
 * "x.webp" with "x-sm.webp" beside it. Other pictures (older uploads, links) come as they are.
 */
export function useThumbUrl() {
  const media = useMediaUrl();
  return (url: string | null | undefined) => media(url && /\/uploads\/products\/[^/]+\.webp$/.test(url) ? url.replace(/\.webp$/, '-sm.webp') : url);
}

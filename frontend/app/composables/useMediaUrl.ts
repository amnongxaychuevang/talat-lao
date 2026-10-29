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

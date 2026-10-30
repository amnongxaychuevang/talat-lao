// Turns anything thrown (a $fetch FetchError, an Error, a string, ...) into a
// user-facing message. $fetch errors carry the API's `{ message }` body in `data`.
export function getErrorMessage(err: unknown, fallback = 'An error occurred'): string {
  if (err && typeof err === 'object') {
    const e = err as { data?: { message?: unknown }; response?: { _data?: { message?: unknown } }; message?: unknown };
    const apiMessage = e.data?.message ?? e.response?._data?.message;
    if (typeof apiMessage === 'string' && apiMessage) return apiMessage;
    // No answer at all (server restarting, no network): say so in the reader's language, not "Failed to fetch".
    if (isNetworkError(err)) return networkMessage();
    if (typeof e.message === 'string' && e.message) return e.message;
  }
  if (typeof err === 'string' && err) return err;
  return fallback;
}

/** The HTTP status of a $fetch error, or undefined when the server never answered. */
export function httpStatus(err: unknown): number | undefined {
  const e = err as { statusCode?: unknown; status?: unknown; response?: { status?: unknown } } | null;
  const status = e?.statusCode ?? e?.status ?? e?.response?.status;
  return typeof status === 'number' ? status : undefined;
}

// $fetch's FetchError with no response is a request that never reached the server.
function isNetworkError(err: unknown) {
  const e = err as { name?: unknown; response?: unknown };
  return e?.name === 'FetchError' && !e.response && httpStatus(err) === undefined;
}

function networkMessage() {
  const i18n = tryUseNuxtApp()?.$i18n as { t: (key: string) => string } | undefined;
  return i18n ? i18n.t('common.network_error') : 'Cannot reach the server. Please try again.';
}

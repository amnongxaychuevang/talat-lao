import { useApiClient } from './apiClient';
import { withQuery } from './endpoints';
import { getErrorMessage } from '../../utils/errors';

type Filters = Record<string, string | number | boolean | null | undefined>;

// An error response to a blob request arrives as a Blob; read its JSON message.
async function blobError(err: unknown): Promise<string> {
  const data = (err as { data?: unknown })?.data;
  if (data instanceof Blob) {
    try {
      const body = JSON.parse(await data.text());
      if (body?.message) return body.message;
    } catch { /* not JSON */ }
  }
  return getErrorMessage(err);
}

// Excel files built by the backend (GET /<resource>/export, same filters as the screen, audit-logged).
export const exportRepository = {
  async download(path: string, filters: Filters, lang: string): Promise<Blob> {
    try {
      return await useApiClient()<Blob>(withQuery(path, { ...filters, lang }), { responseType: 'blob' });
    } catch (err) {
      throw new Error(await blobError(err), { cause: err });
    }
  },
};

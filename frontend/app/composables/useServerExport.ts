import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useApiClient } from '../infrastructure/api/apiClient';
import { withQuery } from '../infrastructure/api/endpoints';
import { useDialog } from './useDialog';
import { getErrorMessage } from '../utils/errors';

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

/**
 * The standard export: the backend builds the .xlsx (GET /<resource>/export,
 * same filters as the screen, audit-logged) and the browser saves it.
 */
export function useServerExport() {
  const { locale } = useI18n();
  const dialog = useDialog();
  const exporting = ref(false);

  /** `fileName` without extension, e.g. "orders-2026-10-29". */
  const download = async (path: string, filters: Record<string, string | number | boolean | null | undefined>, fileName: string) => {
    exporting.value = true;
    try {
      const blob = await useApiClient()<Blob>(withQuery(path, { ...filters, lang: locale.value }), { responseType: 'blob' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${fileName}.xlsx`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      void dialog.error(await blobError(err));
    } finally {
      exporting.value = false;
    }
  };

  return { exporting, download };
}

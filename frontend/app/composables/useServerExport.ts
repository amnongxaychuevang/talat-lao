import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { exportRepository } from '../infrastructure/api/ExportRepository';
import { useDialog } from './useDialog';
import { getErrorMessage } from '../utils/errors';

/** The standard export: the backend builds the .xlsx and the browser saves it. */
export function useServerExport() {
  const { locale } = useI18n();
  const dialog = useDialog();
  const exporting = ref(false);

  /** `fileName` without extension, e.g. "orders-2026-10-29". */
  const download = async (path: string, filters: Record<string, string | number | boolean | null | undefined>, fileName: string) => {
    exporting.value = true;
    try {
      const blob = await exportRepository.download(path, filters, locale.value);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${fileName}.xlsx`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      void dialog.error(getErrorMessage(err));
    } finally {
      exporting.value = false;
    }
  };

  return { exporting, download };
}

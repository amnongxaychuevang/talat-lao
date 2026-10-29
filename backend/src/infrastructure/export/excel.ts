import * as XLSX from 'xlsx';
import { shopDayKey } from '../../domain/shopTime';

export type ExportLang = 'th' | 'lo' | 'en';
export type Label = Record<ExportLang, string>;

export interface ExportColumn<T> {
  header: Label;
  value: (row: T) => string | number | null | undefined;
  /** Column width in characters. */
  width?: number;
}

/** Builds an .xlsx workbook: a header row, one row per record, an auto-filter on the header. */
export function buildWorkbook<T>(sheetName: string, columns: ExportColumn<T>[], rows: T[], lang: ExportLang): Buffer {
  const data = [
    columns.map((c) => c.header[lang]),
    ...rows.map((r) => columns.map((c) => c.value(r) ?? '')),
  ];
  const ws = XLSX.utils.aoa_to_sheet(data);
  ws['!cols'] = columns.map((c) => ({ wch: c.width ?? 16 }));
  ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(rows.length, 1), c: columns.length - 1 } }) };
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}

/** Sends a workbook as a download; unless the name already carries its dates, it gets today's shop date. */
export function sendWorkbook(res: any, baseName: string, buffer: Buffer, { dated = true }: { dated?: boolean } = {}) {
  const fileName = `${baseName}${dated ? `-${shopDayKey(new Date())}` : ''}.xlsx`;
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`);
  res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');
  res.send(buffer);
}

/** Column headers follow ?lang= (the screen language); Thai by default. */
export const exportLang = (req: any): ExportLang => (['th', 'lo', 'en'].includes(req.query.lang) ? req.query.lang : 'th');

export const L = (th: string, lo: string, en: string): Label => ({ th, lo, en });

// English names for the colours shops in Laos type in Lao. The shop may write its own English name
// on a product; when it leaves it empty, this list fills it in (and the Lao name shows if unknown).
const LAO_COLOR_EN: Record<string, string> = {
  'ຂາວ': 'White', 'ດຳ': 'Black', 'ເທົາ': 'Grey', 'ເທົາອ່ອນ': 'Light grey', 'ເທົາເຂັ້ມ': 'Dark grey',
  'ຟ້າ': 'Blue', 'ຟ້າອ່ອນ': 'Light blue', 'ຟ້າເຂັ້ມ': 'Dark blue', 'ນ້ຳເງິນ': 'Blue', 'ກົມທ່າ': 'Navy',
  'ແດງ': 'Red', 'ເລືອດໝູ': 'Maroon', 'ບົວ': 'Pink', 'ຊົມພູ': 'Pink', 'ມ່ວງ': 'Purple',
  'ເຫຼືອງ': 'Yellow', 'ສົ້ມ': 'Orange', 'ຂຽວ': 'Green', 'ຂຽວອ່ອນ': 'Light green', 'ຂຽວເຂັ້ມ': 'Dark green',
  'ຂຽວທະຫານ': 'Army green', 'ເບຈ': 'Beige', 'ຄີມ': 'Cream', 'ກາກີ': 'Khaki', 'ນ້ຳຕານ': 'Brown',
  'ຄຳ': 'Gold', 'ເງິນ': 'Silver', 'ໃສ': 'Clear', 'ລາຍ': 'Patterned',
};

/**
 * "ດຳ" → "Black"; two-tone names like "ດຳ/ຂາວ" or "ດຳ-ຂາວ" too. Null when any part is unknown
 * (better the Lao name than half a translation).
 */
export function colorEnFor(lo: string | null | undefined): string | null {
  const text = (lo ?? '').trim();
  if (!text) return null;
  if (LAO_COLOR_EN[text]) return LAO_COLOR_EN[text];
  const parts = text.split(/\s*[/,-]\s*/);
  if (parts.length < 2) return null;
  const names = parts.map((p) => LAO_COLOR_EN[p]);
  return names.every(Boolean) ? names.join('/') : null;
}

/** The English colour to save: what the shop typed, otherwise the list's name for the Lao colour. */
export const resolveColorEn = (color: string | null | undefined, typed: string | null | undefined) =>
  typed?.trim() || colorEnFor(color);

/** Every Lao colour the list knows (for the migration that fills older products). */
export const KNOWN_COLORS = Object.entries(LAO_COLOR_EN);

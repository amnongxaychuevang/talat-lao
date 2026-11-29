// Invoices in the Lao format: the amount written out in Lao words, and the VAT inside VAT-registered
// shops' prices (Laos: 10 %, prices shown to customers include it).

export const VAT_RATE = 10;

const DIGITS = ['', 'ໜຶ່ງ', 'ສອງ', 'ສາມ', 'ສີ່', 'ຫ້າ', 'ຫົກ', 'ເຈັດ', 'ແປດ', 'ເກົ້າ'];
const PLACES = ['', 'ສິບ', 'ຮ້ອຍ', 'ພັນ', 'ໝື່ນ', 'ແສນ'];

/** 0 – 999,999 in Lao words (like Thai: 11 = ສິບເອັດ, 20 = ຊາວ, 21 = ຊາວເອັດ). */
function belowMillion(n: number, afterHigher = false): string {
  const digits = String(n).split('').map(Number);
  let out = '';
  digits.forEach((d, i) => {
    const place = digits.length - 1 - i;
    if (d === 0) return;
    if (place === 1) {
      out += d === 1 ? 'ສິບ' : d === 2 ? 'ຊາວ' : `${DIGITS[d] ?? ''}ສິບ`;
    } else if (place === 0) {
      // A final one after any higher digit is "ເອັດ": 11, 21, 101 (ຮ້ອຍເອັດ), 1,000,001 (ລ້ານເອັດ).
      out += d === 1 && (digits.length > 1 || afterHigher) ? 'ເອັດ' : (DIGITS[d] ?? '');
    } else {
      out += (DIGITS[d] ?? '') + (PLACES[place] ?? '');
    }
  });
  return out;
}

/** A whole number in Lao words; millions repeat ("ສອງລ້ານສາມແສນ", "ໜຶ່ງພັນລ້ານ"). */
export function numberInLaoWords(value: number): string {
  let n = Math.floor(Math.abs(value));
  if (n === 0) return 'ສູນ';
  const groups: number[] = [];
  while (n > 0) {
    groups.unshift(n % 1_000_000);
    n = Math.floor(n / 1_000_000);
  }
  return groups
    .map((g, i) => (g === 0 ? '' : belowMillion(g, i > 0)) + (i < groups.length - 1 ? 'ລ້ານ' : ''))
    .join('');
}

/** "ສອງແສນຫ້າໝື່ນກີບຖ້ວນ": kip has no smaller unit in use, so amounts are whole. */
export const kipInLaoWords = (amount: number) => `${numberInLaoWords(Math.round(amount))}ກີບຖ້ວນ`;

/** VAT inside a price that includes it (VAT-registered shops). */
export function vatInside(total: number, rate = VAT_RATE) {
  const vat = Math.round((total * rate) / (100 + rate));
  return { beforeVat: Math.round(total) - vat, vat };
}

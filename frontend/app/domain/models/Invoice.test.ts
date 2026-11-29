import { describe, expect, it } from 'vitest';
import { kipInLaoWords, numberInLaoWords, vatInside } from './Invoice';

describe('numberInLaoWords', () => {
  it('reads small numbers the Lao way', () => {
    expect(numberInLaoWords(0)).toBe('ສູນ');
    expect(numberInLaoWords(1)).toBe('ໜຶ່ງ');
    expect(numberInLaoWords(10)).toBe('ສິບ');
    expect(numberInLaoWords(11)).toBe('ສິບເອັດ');
    expect(numberInLaoWords(20)).toBe('ຊາວ');
    expect(numberInLaoWords(21)).toBe('ຊາວເອັດ');
    expect(numberInLaoWords(35)).toBe('ສາມສິບຫ້າ');
    expect(numberInLaoWords(101)).toBe('ໜຶ່ງຮ້ອຍເອັດ');
  });
  it('reads kip amounts', () => {
    // Formal reading on documents (ໝື່ນ / ແສນ), not the spoken "ຮ້ອຍຊາວເກົ້າພັນ".
    expect(numberInLaoWords(129000)).toBe('ໜຶ່ງແສນສອງໝື່ນເກົ້າພັນ');
    expect(numberInLaoWords(2_350_000)).toBe('ສອງລ້ານສາມແສນຫ້າໝື່ນ');
    expect(numberInLaoWords(1_000_000_000)).toBe('ໜຶ່ງພັນລ້ານ');
    expect(numberInLaoWords(1_000_001)).toBe('ໜຶ່ງລ້ານເອັດ');
  });
  it('writes the kip line', () => {
    expect(kipInLaoWords(250000)).toBe('ສອງແສນຫ້າໝື່ນກີບຖ້ວນ');
  });
});

describe('vatInside', () => {
  it('takes 10 % VAT out of a price that includes it', () => {
    expect(vatInside(110000)).toEqual({ beforeVat: 100000, vat: 10000 });
    expect(vatInside(129000)).toEqual({ beforeVat: 117273, vat: 11727 });
  });
});

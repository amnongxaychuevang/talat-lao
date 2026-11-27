import { describe, expect, it } from 'vitest';
import { extractLaoPhone, parseCfCommand } from './FacebookLiveCfService';

describe('FacebookLiveCfService parser', () => {
  it('parses simple CF SKU commands', () => {
    expect(parseCfCommand('CF A1')).toEqual({ code: 'A1', qty: 1, phone: null });
    expect(parseCfCommand('cf sku-01')).toEqual({ code: 'SKU-01', qty: 1, phone: null });
    expect(parseCfCommand('CF: B12')).toEqual({ code: 'B12', qty: 1, phone: null });
  });

  it('parses CF SKU with quantity', () => {
    expect(parseCfCommand('CF A1 x2')).toEqual({ code: 'A1', qty: 2, phone: null });
    expect(parseCfCommand('CF A1 * 3')).toEqual({ code: 'A1', qty: 3, phone: null });
    expect(parseCfCommand('CF A1 5')).toEqual({ code: 'A1', qty: 5, phone: null });
    expect(parseCfCommand('ຈອງ A2 x4')).toEqual({ code: 'A2', qty: 4, phone: null });
  });

  it('parses CF SKU with quantity and Lao phone number', () => {
    expect(parseCfCommand('CF A1 02055556666')).toEqual({
      code: 'A1',
      qty: 1,
      phone: '02055556666',
    });
    expect(parseCfCommand('CF A1 x2 20 5555 6666')).toEqual({
      code: 'A1',
      qty: 2,
      phone: '02055556666',
    });
    expect(parseCfCommand('ສັ່ງ B2 x3 +856 20 99887766')).toEqual({
      code: 'B2',
      qty: 3,
      phone: '02099887766',
    });
  });

  it('ignores normal customer questions so Gemini AI handles them', () => {
    expect(parseCfCommand('ລາຄາເທົ່າໃດ?')).toBeNull();
    expect(parseCfCommand('ມີສີດຳບໍ່')).toBeNull();
    expect(parseCfCommand('ສົ່ງຮຸ່ງອາລຸນໄດ້ບໍ່')).toBeNull();
  });

  it('extracts Lao 020 and 030 numbers properly', () => {
    expect(extractLaoPhone('CF A1 030 555 6666')).toEqual({
      phone: '0305556666',
      cleanedText: 'CF A1',
    });
  });
});

import { describe, it, expect } from 'vitest';
import { formatAddress, profileAddress } from './address';

describe('parcel address line', () => {
  it('detail, village, district, province with their Lao words', () => {
    expect(formatAddress({ detail: 'ເຮືອນເລກ 12', village: 'ໂພນສີນວນ', district: 'ສີສັດຕະນາກ', province: 'ຈຳປາສັກ' }))
      .toBe('ເຮືອນເລກ 12 ບ້ານໂພນສີນວນ ເມືອງສີສັດຕະນາກ ແຂວງຈຳປາສັກ');
  });

  it('the capital is not called a province; Vientiane Province is', () => {
    expect(formatAddress({ detail: 'x', district: 'ໄຊເສດຖາ', province: 'ນະຄອນຫຼວງວຽງຈັນ' })).toBe('x ເມືອງໄຊເສດຖາ ນະຄອນຫຼວງວຽງຈັນ');
    expect(formatAddress({ detail: 'x', district: 'ວັງວຽງ', province: 'ວຽງຈັນ' })).toBe('x ເມືອງວັງວຽງ ແຂວງວຽງຈັນ');
  });

  it('empty parts are skipped', () => {
    expect(formatAddress({ detail: 'x', village: '  ', province: 'ຫຼວງພະບາງ' })).toBe('x ແຂວງຫຼວງພະບາງ');
    expect(formatAddress({})).toBe('');
  });

  it('a profile maps onto the same parts', () => {
    expect(profileAddress({ addressDetail: 'x', village: 'v', district: 'd', province: 'p' }))
      .toEqual({ detail: 'x', village: 'v', district: 'd', province: 'p' });
  });
});

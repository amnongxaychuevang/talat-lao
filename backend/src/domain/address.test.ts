import { describe, it, expect } from 'vitest';
import { formatAddress, profileAddress } from './address';

describe('parcel address line', () => {
  it('Laos: detail, village, district, province with their Lao words', () => {
    expect(formatAddress({ country: 'LA', detail: 'ເຮືອນເລກ 12', village: 'ໂພນສີນວນ', district: 'ສີສັດຕະນາກ', province: 'ຈຳປາສັກ' }))
      .toBe('ເຮືອນເລກ 12 ບ້ານໂພນສີນວນ ເມືອງສີສັດຕະນາກ ແຂວງຈຳປາສັກ');
  });

  it('the capital is not called a province; Vientiane Province is', () => {
    expect(formatAddress({ country: 'LA', detail: 'x', district: 'ໄຊເສດຖາ', province: 'ນະຄອນຫຼວງວຽງຈັນ' })).toBe('x ເມືອງໄຊເສດຖາ ນະຄອນຫຼວງວຽງຈັນ');
    expect(formatAddress({ country: 'LA', detail: 'x', district: 'ວັງວຽງ', province: 'ວຽງຈັນ' })).toBe('x ເມືອງວັງວຽງ ແຂວງວຽງຈັນ');
  });

  it('a missing country is Laos, and empty parts are skipped', () => {
    expect(formatAddress({ detail: 'x', village: '  ', province: 'ຫຼວງພະບາງ' })).toBe('x ແຂວງຫຼວງພະບາງ');
    expect(formatAddress({})).toBe('');
  });

  it('Thailand: the Thai order with zipcode, and the country for the courier', () => {
    expect(formatAddress({ country: 'TH', detail: '99/1', subDistrict: 'สีลม', district: 'บางรัก', province: 'กรุงเทพมหานคร', zipcode: '10500' }))
      .toBe('99/1 สีลม บางรัก กรุงเทพมหานคร 10500 Thailand');
  });

  it('a profile maps onto the same parts', () => {
    expect(profileAddress({ country: 'LA', addressDetail: 'x', village: 'v', district: 'd', province: 'p' }))
      .toMatchObject({ country: 'LA', detail: 'x', village: 'v', district: 'd', province: 'p' });
  });
});

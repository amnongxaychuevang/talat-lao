// Customers live in Laos (province → district → village) or Thailand
// (province → district → sub-district + zipcode). Names are stored as text.
export type AddressCountry = 'LA' | 'TH';
export const ADDRESS_COUNTRIES: AddressCountry[] = ['LA', 'TH'];

/** What the address form edits; also the `address` object orders are sent with. */
export interface AddressModel {
  country: AddressCountry;
  detail: string;
  province: string;
  district: string;
  village: string;
  subDistrict: string;
  zipcode: string;
}

/** The address fields an account keeps on its profile. */
export interface ProfileAddress {
  country: AddressCountry;
  addressDetail: string | null;
  province: string | null;
  district: string | null;
  village: string | null;
  subDistrict: string | null;
  zipcode: string | null;
}

export const emptyAddress = (): AddressModel => ({ country: 'LA', detail: '', province: '', district: '', village: '', subDistrict: '', zipcode: '' });

export const addressFromProfile = (p: Partial<ProfileAddress> | null | undefined): AddressModel => ({
  country: p?.country ?? 'LA',
  detail: p?.addressDetail ?? '',
  province: p?.province ?? '',
  district: p?.district ?? '',
  village: p?.village ?? '',
  subDistrict: p?.subDistrict ?? '',
  zipcode: p?.zipcode ?? '',
});

/** Profile fields to save; the other country's parts are cleared. */
export const addressToProfile = (a: AddressModel) => ({
  country: a.country,
  addressDetail: a.detail,
  province: a.province,
  district: a.district,
  village: a.country === 'LA' ? a.village : '',
  subDistrict: a.country === 'TH' ? a.subDistrict : '',
  zipcode: a.country === 'TH' ? a.zipcode : '',
});

const join = (parts: (string | null | undefined)[]) => parts.map((p) => String(p ?? '').trim()).filter(Boolean).join(' ');

/** One line, as the server writes it on the parcel (see backend domain/address.ts). */
export function formatAddress(a: AddressModel) {
  if (a.country === 'TH') {
    const line = join([a.detail, a.subDistrict, a.district, a.province, a.zipcode]);
    return line ? `${line} Thailand` : '';
  }
  const province = a.province.trim();
  return join([
    a.detail,
    a.village.trim() && `ບ້ານ${a.village.trim()}`,
    a.district.trim() && `ເມືອງ${a.district.trim()}`,
    province && (province.startsWith('ນະຄອນຫຼວງ') ? province : `ແຂວງ${province}`),
  ]);
}

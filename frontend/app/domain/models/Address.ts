// Addresses in Laos: province → district from the lists, the village typed in.
// Names are stored as Lao text.

/** What the address form edits; also the `address` object orders are sent with. */
export interface AddressModel {
  detail: string;
  province: string;
  district: string;
  village: string;
}

/** The address fields an account keeps on its profile. */
export interface ProfileAddress {
  addressDetail: string | null;
  province: string | null;
  district: string | null;
  village: string | null;
}

export const emptyAddress = (): AddressModel => ({ detail: '', province: '', district: '', village: '' });

export const addressFromProfile = (p: Partial<ProfileAddress> | null | undefined): AddressModel => ({
  detail: p?.addressDetail ?? '',
  province: p?.province ?? '',
  district: p?.district ?? '',
  village: p?.village ?? '',
});

/** Profile fields to save. */
export const addressToProfile = (a: AddressModel) => ({
  addressDetail: a.detail,
  province: a.province,
  district: a.district,
  village: a.village,
});

/** One line, as the server writes it on the parcel (see backend domain/address.ts). */
export function formatAddress(a: AddressModel) {
  const province = a.province.trim();
  return [
    a.detail.trim(),
    a.village.trim() && `ບ້ານ${a.village.trim()}`,
    a.district.trim() && `ເມືອງ${a.district.trim()}`,
    province && (province.startsWith('ນະຄອນຫຼວງ') ? province : `ແຂວງ${province}`),
  ].filter(Boolean).join(' ');
}

/** One of a customer's extra addresses (the main one is on the profile). Same limit as the server. */
export const MAX_SAVED_ADDRESSES = 10;
export interface SavedAddress extends AddressModel {
  addressId: number;
  label: string;
  recipientName: string;
  phone: string;
}
export type SavedAddressInput = Omit<SavedAddress, 'addressId'>;

// Addresses in Laos: province → district from the lists, the village typed in.
export interface AddressParts {
  detail?: string | null;   // house no, unit, road
  village?: string | null;  // ບ້ານ
  district?: string | null; // ເມືອງ
  province?: string | null; // ແຂວງ
}

const clean = (part?: string | null) => String(part ?? '').trim();

// One printable line for the parcel label, with the Lao words couriers expect.
export const formatAddress = (address?: AddressParts | null) => {
  if (!address) return '';
  const province = clean(address.province);
  return [
    clean(address.detail),
    clean(address.village) && `ບ້ານ${clean(address.village)}`,
    clean(address.district) && `ເມືອງ${clean(address.district)}`,
    // The capital is not a ແຂວງ; "ວຽງຈັນ" alone is Vientiane Province.
    province && (province.startsWith('ນະຄອນຫຼວງ') ? province : `ແຂວງ${province}`),
  ].filter(Boolean).join(' ');
};

/** The default address a customer keeps on their profile, as order input. */
export const profileAddress = (user: { addressDetail?: string | null; village?: string | null; district?: string | null; province?: string | null }): AddressParts => ({
  detail: user.addressDetail, village: user.village, district: user.district, province: user.province,
});

export const digitsOnly = (phone?: string | null) => String(phone ?? '').replace(/\D/g, '');

/** How many extra addresses one customer may keep (besides the main one on the profile). */
export const MAX_SAVED_ADDRESSES = 10;

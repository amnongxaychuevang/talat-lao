export type AddressCountry = 'LA' | 'TH';

export interface AddressParts {
  country?: AddressCountry | null;
  detail?: string | null;      // house no, road, unit
  village?: string | null;     // Laos: ບ້ານ (typed in)
  subDistrict?: string | null; // Thailand: ตำบล
  district?: string | null;
  province?: string | null;
  zipcode?: string | null;     // Thailand only
}

const clean = (part?: string | null) => String(part ?? '').trim();
const join = (parts: (string | null | undefined)[]) => parts.map(clean).filter(Boolean).join(' ');

// One printable line for the parcel label, written the way each country's couriers read it.
export const formatAddress = (address?: AddressParts | null) => {
  if (!address) return '';
  if (address.country === 'TH') {
    const line = join([address.detail, address.subDistrict, address.district, address.province, address.zipcode]);
    return line ? `${line} Thailand` : '';
  }
  const province = clean(address.province);
  return join([
    address.detail,
    clean(address.village) && `ບ້ານ${clean(address.village)}`,
    clean(address.district) && `ເມືອງ${clean(address.district)}`,
    // The capital is not a ແຂວງ; "ວຽງຈັນ" alone is Vientiane Province.
    province && (province.startsWith('ນະຄອນຫຼວງ') ? province : `ແຂວງ${province}`),
  ]);
};

/** The default address a customer keeps on their profile, as order input. */
export const profileAddress = (user: {
  country?: AddressCountry | null; addressDetail?: string | null; village?: string | null;
  subDistrict?: string | null; district?: string | null; province?: string | null; zipcode?: string | null;
}): AddressParts => ({
  country: user.country, detail: user.addressDetail, village: user.village,
  subDistrict: user.subDistrict, district: user.district, province: user.province, zipcode: user.zipcode,
});

export const digitsOnly = (phone?: string | null) => String(phone ?? '').replace(/\D/g, '');

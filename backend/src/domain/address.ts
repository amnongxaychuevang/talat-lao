export interface AddressParts {
  detail?: string | null;      // house no, road, village
  subDistrict?: string | null;
  district?: string | null;
  province?: string | null;
  zipcode?: string | null;
}

// One printable line for the parcel label.
export const formatAddress = (address?: AddressParts | null) =>
  [address?.detail, address?.subDistrict, address?.district, address?.province, address?.zipcode]
    .map((part) => String(part ?? '').trim())
    .filter(Boolean)
    .join(' ');

export const digitsOnly = (phone?: string | null) => String(phone ?? '').replace(/\D/g, '');

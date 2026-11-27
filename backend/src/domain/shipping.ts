import { round2 } from './money';

export interface ShippingRateRule {
  baseFee: number;
  extraPerItem: number;
  /** The courier collects cash on delivery, for this fee (added to the customer's shipping). */
  codEnabled?: boolean;
  codFee?: number;
}

/** Shipping for a bill: the courier's fee, plus its COD fee when paid on delivery. */
export const shippingFor = (rate: ShippingRateRule, pieces: number, cod: boolean) =>
  round2(shippingFee(rate, pieces) + (cod ? Number(rate.codFee ?? 0) : 0));

// First piece costs baseFee, every further piece adds extraPerItem.
export const shippingFee = (rate: ShippingRateRule, pieces: number) => {
  if (pieces <= 0) return 0;
  return round2(Number(rate.baseFee) + Number(rate.extraPerItem) * (pieces - 1));
};

// Starting fees in kip; admin changes them in the back office.
export const DEFAULT_SHIPPING_RATES = [
  { courier: 'anousith', label: 'Anousith Express', baseFee: 25000, extraPerItem: 0, sortOrder: 1 },
  { courier: 'hal', label: 'HAL Express', baseFee: 25000, extraPerItem: 0, sortOrder: 2 },
  { courier: 'mixay', label: 'Mixay Express', baseFee: 20000, extraPerItem: 0, sortOrder: 3 },
  { courier: 'pickup', label: 'Pick up at shop', baseFee: 0, extraPerItem: 0, sortOrder: 4 },
] as const;

export const COURIERS = DEFAULT_SHIPPING_RATES.map((r) => r.courier);
export type Courier = (typeof COURIERS)[number];
export const isCourier = (code: string): code is Courier => (COURIERS as readonly string[]).includes(code);

/**
 * The courier's own tracking page for a parcel: the shop saves the courier's address with {no}
 * where the parcel number goes. Null when there is no number or no (valid) address.
 */
export function trackingLink(template: string | null | undefined, trackingNo: string | null | undefined): string | null {
  const no = (trackingNo ?? '').trim();
  const url = (template ?? '').trim();
  if (!no || !isTrackingTemplate(url)) return null;
  return url.split('{no}').join(encodeURIComponent(no));
}

/** An http(s) address with a {no} place for the parcel number. */
export const isTrackingTemplate = (url: string) => /^https?:\/\/[^\s]+$/i.test(url) && url.includes('{no}');

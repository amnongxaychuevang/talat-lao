import { round2 } from './money';

export interface ShippingRateRule {
  baseFee: number;
  extraPerItem: number;
}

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

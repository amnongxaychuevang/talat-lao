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

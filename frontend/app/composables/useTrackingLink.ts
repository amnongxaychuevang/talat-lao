import { ref } from 'vue';
import { catalogRepository } from '../infrastructure/api/CatalogRepository';
import { trackingLink, type ShippingRate } from '../domain/models/Catalog';
import type { Order } from '../domain/models/Order';

// Loaded once per visit: the couriers' tracking addresses hardly ever change.
const rates = ref<ShippingRate[] | null>(null);
let loading: Promise<void> | null = null;

/** Link from a parcel number to the courier's own tracking page (null when the shop set none). */
export function useTrackingLink() {
  if (!rates.value && !loading && import.meta.client) {
    loading = catalogRepository.getShippingRates()
      .then((r) => { rates.value = r; })
      .catch(() => { loading = null; });
  }
  return (order: Pick<Order, 'courier' | 'trackingNo'>) =>
    trackingLink(rates.value?.find((r) => r.courier === order.courier)?.trackingUrl, order.trackingNo);
}

/** After the shop changes an address, the next page shows the new one. */
export const forgetTrackingLinks = () => { rates.value = null; loading = null; };

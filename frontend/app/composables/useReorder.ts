import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { catalogRepository } from '../infrastructure/api/CatalogRepository';
import { useCartStore } from '../application/stores/cart';
import { useDialog } from './useDialog';
import type { Order } from '../domain/models/Order';

/**
 * "Order again": puts the bill's lines back in the cart at today's prices and opens the checkout.
 * Freebies and claims were not paid for, so they are left out; products no longer sold are skipped.
 */
export function useReorder() {
  const router = useRouter();
  const { t } = useI18n();
  const cart = useCartStore();
  const dialog = useDialog();
  const busy = ref(false);

  const reorder = async (order: Order) => {
    const wanted = new Map<number, number>();
    for (const item of order.items ?? []) {
      if (item.status === 'freebie' || item.status === 'claim') continue;
      wanted.set(item.productId, (wanted.get(item.productId) ?? 0) + item.qty);
    }
    if (!wanted.size) return;

    busy.value = true;
    try {
      cart.load();
      const ids = [...wanted.keys()];
      const results = await Promise.allSettled(ids.map((id) => catalogRepository.getProduct(id)));
      let added = 0;
      results.forEach((r, n) => {
        if (r.status !== 'fulfilled' || !r.value.isActive || !r.value.inStock) return;
        const productId = ids[n]!;
        cart.setQty(r.value, cart.qtyOf(productId) + wanted.get(productId)!);
        added += 1;
      });
      const skipped = ids.length - added;
      if (!added) {
        void dialog.error(t('reorder.none_available'));
        return;
      }
      void dialog.success(skipped ? t('reorder.added_some', { added, skipped }) : t('reorder.added', { added }));
      await router.push('/checkout');
    } finally {
      busy.value = false;
    }
  };

  return { reorder, busy };
}

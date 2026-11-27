import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '../application/stores/auth';
import { catalogRepository } from '../infrastructure/api/CatalogRepository';
import type { Product } from '../domain/models/Catalog';

// The signed-in customer's saved product ids, shared by every ♡ on the page (loaded once).
type Family = { variants: Pick<Product, 'productId'>[] };

export function useWishlist() {
  const ids = useState<number[] | null>('wishlist-ids', () => null);
  const busy = useState<boolean>('wishlist-busy', () => false);
  const auth = useAuthStore();
  const router = useRouter();
  const route = useRoute();

  const ensureLoaded = async () => {
    if (ids.value !== null || !auth.isCustomer) return;
    ids.value = [];
    try {
      ids.value = (await catalogRepository.getWishlist()).productIds;
    } catch {
      ids.value = null;
    }
  };

  const saved = computed(() => new Set(ids.value ?? []));
  /** A card is saved when any of its colours/sizes is. */
  const has = (g: Family) => g.variants.some((v) => saved.value.has(v.productId));

  /** ♡: guests go to sign in first; customers save the card (its first product) or take it off. */
  const toggle = async (g: Family) => {
    if (!auth.isCustomer) {
      await router.push({ path: '/login', query: { redirect: route.fullPath } });
      return;
    }
    if (busy.value || !g.variants.length) return;
    busy.value = true;
    try {
      const productId = Math.min(...g.variants.map((v) => v.productId));
      ids.value = has(g) ? await catalogRepository.removeFromWishlist(productId) : await catalogRepository.addToWishlist(productId);
    } finally {
      busy.value = false;
    }
  };

  return { ids, has, toggle, ensureLoaded, busy };
}

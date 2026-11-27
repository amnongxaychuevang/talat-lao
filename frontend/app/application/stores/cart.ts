import { defineStore } from 'pinia';
import type { Product, PriceTier } from '../../domain/models/Catalog';
import { unitPriceFor } from '../../domain/models/Catalog';
import { trackAddToCart } from '../../composables/useAnalytics';
import { useAuthStore } from './auth';
import { catalogRepository } from '../../infrastructure/api/CatalogRepository';

export interface CartItem {
  productId: number;
  shopId?: number;
  shopName?: string | null;
  sku: string;
  name: string;
  nameEn?: string | null;
  imageUrl: string | null;
  standardPrice: number;
  tiers: PriceTier[];
  /** Running promotion when added or last refreshed; the server prices the order again anyway. */
  promoPrice?: number | null;
  /** The signed-in regular customer's percent off at that time. */
  memberDiscount?: number | null;
  qty: number;
}

const STORAGE_KEY = 'cart';
// Signed-in customers: changes reach the server a moment after the last one (one request per burst).
const SYNC_DELAY_MS = 1500;
let syncTimer: ReturnType<typeof setTimeout> | null = null;

// The cart lives in this browser only. Prices shown here are a preview: the
// server prices every line again when the order is placed.
export const useCartStore = defineStore('cart', {
  state: () => ({
    items: [] as CartItem[],
    loaded: false,
  }),

  getters: {
    totalQty: (state) => state.items.reduce((t, i) => t + i.qty, 0),
    lineTotal: () => (item: CartItem) => unitPriceFor(item.standardPrice, item.tiers, item.qty, item.promoPrice, item.memberDiscount) * item.qty,
    subtotal(): number {
      return this.items.reduce((t, i) => t + this.lineTotal(i), 0);
    },
    hasMultipleShops: (state) => new Set(state.items.map((i) => i.shopId ?? 1)).size > 1,
    qtyOf: (state) => (productId: number) => state.items.find((i) => i.productId === productId)?.qty ?? 0,
  },

  actions: {
    load() {
      if (this.loaded || !import.meta.client) return;
      this.loaded = true;
      try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
        if (Array.isArray(saved)) this.items = saved;
      } catch {
        // Storage blocked or bad data: start with an empty cart.
      }
    },

    save() {
      if (!import.meta.client) return;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.items));
      } catch {
        // Storage unavailable: the cart still works for this visit.
      }
      this.syncSoon();
    },

    /** A signed-in customer's cart is also kept on the server (other devices, forgotten-cart reminder). */
    syncSoon(immediate = false) {
      if (!import.meta.client || !useAuthStore().isCustomer) return;
      if (syncTimer) clearTimeout(syncTimer);
      const nuxtApp = tryUseNuxtApp();
      const localeVal = (nuxtApp?.$i18n as { locale?: { value?: string } } | undefined)?.locale?.value;
      const lang = localeVal === 'en' ? 'en' : 'lo';
      const payload = this.items.map((i) => ({ productId: i.productId, qty: i.qty }));
      const flush = () => {
        void catalogRepository.saveMyCart(payload, lang).catch(() => undefined);
      };
      if (immediate || payload.length === 0) {
        flush();
        return;
      }
      syncTimer = setTimeout(flush, SYNC_DELAY_MS);
    },

    /**
     * After sign-in: an empty cart here takes the one saved on the server (another device);
     * a cart already filled here is what the customer wants, so it replaces the saved one.
     */
    async followCustomer() {
      if (!import.meta.client || !useAuthStore().isCustomer) return;
      this.load();
      if (this.items.length) {
        this.syncSoon();
        return;
      }
      try {
        const saved = await catalogRepository.getMyCart();
        if (this.items.length || !saved.length) return;
        this.items = saved.map(({ product, qty }) => ({
          productId: product.productId, shopId: product.shopId ?? 1, shopName: product.shop?.name ?? null,
          sku: product.sku, name: product.name, nameEn: product.nameEn ?? null, imageUrl: product.imageUrl,
          standardPrice: product.standardPrice, tiers: product.tiers, promoPrice: product.promoPrice, memberDiscount: product.memberDiscount, qty,
        }));
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.items));
      } catch {
        // Offline or signed out meanwhile: keep the cart as it is.
      }
    },

    /** Sets the quantity of one product; 0 removes it. */
    setQty(product: Product, qty: number) {
      // More pieces than before = "added to cart" (statistics only).
      const before = this.items.find((i) => i.productId === product.productId)?.qty ?? 0;
      if (qty > before) trackAddToCart({ productId: product.productId, name: product.name, price: product.price ?? product.standardPrice, qty: qty - before });
      const n = Math.max(0, Math.floor(qty));
      const index = this.items.findIndex((i) => i.productId === product.productId);
      if (n === 0) {
        if (index >= 0) this.items.splice(index, 1);
      } else if (index >= 0) {
        this.items[index] = { ...this.items[index]!, shopId: product.shopId ?? this.items[index]!.shopId, shopName: product.shop?.name ?? this.items[index]!.shopName, qty: n, standardPrice: product.standardPrice, tiers: product.tiers, promoPrice: product.promoPrice, memberDiscount: product.memberDiscount };
      } else {
        this.items.push({
          productId: product.productId, shopId: product.shopId ?? 1, shopName: product.shop?.name ?? null,
          sku: product.sku, name: product.name, nameEn: product.nameEn ?? null, imageUrl: product.imageUrl,
          standardPrice: product.standardPrice, tiers: product.tiers, promoPrice: product.promoPrice, memberDiscount: product.memberDiscount, qty: n,
        });
      }
      this.save();
    },

    updateQty(productId: number, qty: number) {
      const item = this.items.find((i) => i.productId === productId);
      if (!item) return;
      if (qty <= 0) this.remove(productId);
      else {
        item.qty = Math.floor(qty);
        this.save();
      }
    },

    remove(productId: number) {
      this.items = this.items.filter((i) => i.productId !== productId);
      this.save();
    },

    /** Prices differ per account, so refresh them after sign-in/out. */
    refreshPrices(products: Product[]) {
      if (!this.items.length) return;
      let changed = false;
      for (const product of products) {
        const item = this.items.find((i) => i.productId === product.productId);
        if (!item) continue;
        const nextShopId = product.shopId ?? item.shopId ?? 1;
        const nextShopName = product.shop?.name ?? item.shopName ?? null;
        if (
          item.standardPrice !== product.standardPrice
          || item.promoPrice !== product.promoPrice
          || item.memberDiscount !== product.memberDiscount
          || item.name !== product.name
          || item.imageUrl !== product.imageUrl
          || item.shopId !== nextShopId
          || item.shopName !== nextShopName
        ) {
          changed = true;
        }
        Object.assign(item, {
          shopId: nextShopId,
          shopName: nextShopName,
          standardPrice: product.standardPrice,
          tiers: product.tiers,
          promoPrice: product.promoPrice,
          memberDiscount: product.memberDiscount,
          name: product.name,
          nameEn: product.nameEn ?? null,
          imageUrl: product.imageUrl,
        });
      }
      if (changed && import.meta.client) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.items));
      }
    },

    clear() {
      this.items = [];
      this.save();
    },
  },
});

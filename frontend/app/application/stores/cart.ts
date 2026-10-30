import { defineStore } from 'pinia';
import type { Product, PriceTier } from '../../domain/models/Catalog';
import { unitPriceFor } from '../../domain/models/Catalog';

export interface CartItem {
  productId: number;
  sku: string;
  name: string;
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
    },

    /** Sets the quantity of one product; 0 removes it. */
    setQty(product: Product, qty: number) {
      const n = Math.max(0, Math.floor(qty));
      const index = this.items.findIndex((i) => i.productId === product.productId);
      if (n === 0) {
        if (index >= 0) this.items.splice(index, 1);
      } else if (index >= 0) {
        this.items[index] = { ...this.items[index]!, qty: n, standardPrice: product.standardPrice, tiers: product.tiers, promoPrice: product.promoPrice, memberDiscount: product.memberDiscount };
      } else {
        this.items.push({
          productId: product.productId, sku: product.sku, name: product.name, imageUrl: product.imageUrl,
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
      for (const product of products) {
        const item = this.items.find((i) => i.productId === product.productId);
        if (item) Object.assign(item, { standardPrice: product.standardPrice, tiers: product.tiers, promoPrice: product.promoPrice, memberDiscount: product.memberDiscount, name: product.name, imageUrl: product.imageUrl });
      }
      this.save();
    },

    clear() {
      this.items = [];
      this.save();
    },
  },
});

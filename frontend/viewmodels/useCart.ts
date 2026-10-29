import { ref, computed } from 'vue';

export interface CartItem {
  productId: number;
  name: string;
  sku: string;
  price: number;
  qty: number;
  stockQty: number; // Max allowed
}

// Global state using Vue's ref (will persist across route changes during a session)
const cartItems = ref<CartItem[]>([]);

export const useCart = () => {
  const addToCart = (product: any, qty: number = 1) => {
    const existing = cartItems.value.find(item => item.productId === product.id);
    if (existing) {
      if (existing.qty + qty > product.stockQty) {
        alert('สต็อกสินค้าไม่เพียงพอ');
        return;
      }
      existing.qty += qty;
    } else {
      if (qty > product.stockQty) {
        alert('สต็อกสินค้าไม่เพียงพอ');
        return;
      }
      cartItems.value.push({
        productId: product.id,
        name: product.name,
        sku: product.sku,
        price: Number(product.standardPrice),
        qty: qty,
        stockQty: product.stockQty
      });
    }
  };

  const removeFromCart = (productId: number) => {
    cartItems.value = cartItems.value.filter(item => item.productId !== productId);
  };

  const updateQty = (productId: number, qty: number) => {
    const item = cartItems.value.find(item => item.productId === productId);
    if (item) {
      if (qty > item.stockQty) {
        alert('สต็อกสินค้าไม่เพียงพอ');
        item.qty = item.stockQty;
      } else if (qty <= 0) {
        removeFromCart(productId);
      } else {
        item.qty = qty;
      }
    }
  };

  const clearCart = () => {
    cartItems.value = [];
  };

  const totalItems = computed(() => {
    return cartItems.value.reduce((sum, item) => sum + item.qty, 0);
  });

  const cartTotalAmount = computed(() => {
    return cartItems.value.reduce((sum, item) => sum + (item.price * item.qty), 0);
  });

  return {
    cartItems,
    totalItems,
    cartTotalAmount,
    addToCart,
    removeFromCart,
    updateQty,
    clearCart
  };
};

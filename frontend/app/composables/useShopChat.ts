export function useShopChat() {
  const isOpen = useState('shop_chat_open', () => false);
  const targetShopId = useState<number | null>('shop_chat_shop_id', () => null);
  const targetProductId = useState<number | null>('shop_chat_product_id', () => null);

  const openShopChat = (shopId?: number, productId?: number | null) => {
    if (import.meta.client && window.innerWidth < 768) {
      const query: Record<string, string> = {};
      if (shopId && shopId > 0) query.shopId = String(shopId);
      if (productId && productId > 0) query.productId = String(productId);
      void navigateTo({ path: '/chat', query });
      return;
    }
    if (shopId && shopId > 0) {
      targetShopId.value = shopId;
    }
    targetProductId.value = productId && productId > 0 ? productId : null;
    isOpen.value = true;
  };

  return { isOpen, targetShopId, targetProductId, openShopChat };
}

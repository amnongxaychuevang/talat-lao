// Shop events for Google Analytics 4 and the Meta Pixel. Calls do nothing until the shop has an id
// (plugins/analytics.client.ts loads the tags) and never throw.
type Gtag = (...args: unknown[]) => void;
type Fbq = (...args: unknown[]) => void;

interface TrackItem { productId: number; name: string; price: number; qty: number }

const tags = () => (import.meta.client ? (window as unknown as { gtag?: Gtag; fbq?: Fbq }) : {});
const items = (list: TrackItem[]) => list.map((i) => ({ item_id: String(i.productId), item_name: i.name, price: i.price, quantity: i.qty }));
const value = (list: TrackItem[]) => list.reduce((t, i) => t + i.price * i.qty, 0);

const send = (ga: string, meta: string, list: TrackItem[], extra: Record<string, unknown> = {}) => {
  try {
    const { gtag, fbq } = tags();
    gtag?.('event', ga, { currency: 'LAK', value: value(list), items: items(list), ...extra });
    fbq?.('track', meta, { currency: 'LAK', value: value(list), content_type: 'product', content_ids: list.map((i) => String(i.productId)), num_items: list.reduce((t, i) => t + i.qty, 0) });
  } catch {
    // Statistics must never break the shop.
  }
};

export const trackViewItem = (item: TrackItem) => send('view_item', 'ViewContent', [item]);
export const trackAddToCart = (item: TrackItem) => send('add_to_cart', 'AddToCart', [item]);
export const trackBeginCheckout = (list: TrackItem[]) => send('begin_checkout', 'InitiateCheckout', list);
export const trackPurchase = (orderNo: string, list: TrackItem[], total: number) => {
  try {
    const { gtag, fbq } = tags();
    gtag?.('event', 'purchase', { transaction_id: orderNo, currency: 'LAK', value: total, items: items(list) });
    fbq?.('track', 'Purchase', { currency: 'LAK', value: total, content_type: 'product', content_ids: list.map((i) => String(i.productId)) });
  } catch {
    // ignore
  }
};

import { describe, it, expect } from 'vitest';
import { backInStockText, dueAlerts } from './stockAlerts';

describe('back in stock', () => {
  it('is due only when the product is on sale with stock and nobody was told yet', () => {
    const a = (stockQty: number, isActive = true, notifiedAt: Date | null = null) => ({ notifiedAt, product: { stockQty, isActive } });
    expect(dueAlerts([a(0), a(3), a(3, false), a(3, true, new Date())])).toHaveLength(1);
  });
  it('writes the notice in the person’s language, escaping the name', () => {
    const t = backInStockText('en', 'Tee <b>', 'TalatLao', 'https://shop.la/product/1');
    expect(t.mail.subject).toBe('Tee <b> is back in stock');
    expect(t.mail.html).toContain('Tee &lt;b&gt;');
    expect(backInStockText('lo', 'ເສື້ອ', 'ຕະຫຼາດລາວ', 'u').push.title).toBe('ເສື້ອ ມີເຄື່ອງແລ້ວ');
  });
});

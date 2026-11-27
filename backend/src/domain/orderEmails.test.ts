import { describe, it, expect } from 'vitest';
import { orderEmail, orderEmailKind } from './orderEmails';

const order = { orderNo: 'SO1', recipientName: 'ສົມໃຈ <b>', totalAmount: 1050000, paymentMethod: 'transfer', items: [{ name: 'ເສື້ອ', qty: 2, lineTotal: 1000000 }] };
const ctx = { shopName: 'ຂາຍດີ', orderUrl: 'https://shop.la/track?orderNo=SO1' };

describe('order e-mails', () => {
  it('sends "received" for new online orders only, then the usual steps', () => {
    expect(orderEmailKind(null, { status: 'pending_payment', channel: 'online' })).toBe('placed');
    expect(orderEmailKind(null, { status: 'paid', channel: 'staff' })).toBeNull();
    expect(orderEmailKind({ status: 'paid' }, { status: 'shipped' })).toBe('shipped');
    expect(orderEmailKind({ status: 'packed' }, { status: 'packed' })).toBeNull();
  });
  it('says how to pay, lists the items and escapes what people typed', () => {
    const m = orderEmail('placed', 'lo', order, ctx);
    expect(m.subject).toBe('ໄດ້ຮັບອໍເດີ SO1 ແລ້ວ');
    expect(m.text).toContain('ກະລຸນາໂອນ ₭1,050,000');
    expect(m.text).toContain('2 × ເສື້ອ');
    expect(orderEmail('placed', 'en', { ...order, shippingCost: 50000 }, ctx).text).toContain('Shipping: ₭50,000');
    expect(m.html).toContain('ສົມໃຈ &lt;b&gt;');
    expect(m.html).not.toContain('<b>');
    expect(orderEmail('placed', 'en', { ...order, paymentMethod: 'cod' }, ctx).text).toContain('Cash on delivery: pay ₭1,050,000');
  });
  it('gives the parcel number, the courier link and a refund', () => {
    const shipped = orderEmail('shipped', 'en', { ...order, trackingNo: 'AN1' }, { ...ctx, courierTrackingUrl: 'https://c.la/?no=AN1' });
    expect(shipped.text).toContain('Tracking number: AN1');
    expect(shipped.html).toContain('https://c.la/?no=AN1');
    expect(orderEmail('cancelled', 'en', { ...order, refundAmount: 500000 }, ctx).text).toContain('Refunded: ₭500,000');
  });
});

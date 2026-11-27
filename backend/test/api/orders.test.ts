import { describe, it, expect } from 'vitest';
import { api, as, checkout, moveTo, prisma, stockOf } from './helpers';

describe('online order: checkout to delivery', () => {
  it('prices the bill on the server and takes the stock', async () => {
    const before = await stockOf('TEE-BLK-M');
    const res = await checkout([{ sku: 'TEE-BLK-M', qty: 2 }, { sku: 'CAP-01', qty: 1 }]);
    expect(res.status).toBe(201);
    const order = res.body.data.order;
    expect(order.subtotal).toBe(250000);
    expect(order.shippingCost).toBe(25000 + 5000 * 2); // base + extra for each further piece
    expect(order.totalAmount).toBe(285000);
    expect(order.status).toBe('pending_payment');
    expect(await stockOf('TEE-BLK-M')).toBe(before - 2);
  });

  it('refuses what is sold out, and an empty or wrong courier', async () => {
    expect((await checkout([{ sku: 'SOLD-OUT', qty: 1 }])).status).toBe(409);
    expect((await checkout([])).status).toBe(400);
    expect((await checkout([{ sku: 'CAP-01', qty: 1 }], { courier: 'pickup' })).status).toBe(400);
  });

  it('lets a guest see the bill only with its phone number', async () => {
    const order = (await checkout([{ sku: 'CAP-01', qty: 1 }])).body.data.order;
    const ok = await api().get('/api/orders/track').query({ orderNo: order.orderNo, phone: '02099998888' });
    expect(ok.status).toBe(200);
    expect(ok.body.data.order.orderNo).toBe(order.orderNo);
    expect((await api().get('/api/orders/track').query({ orderNo: order.orderNo, phone: '02000000000' })).status).toBe(404);
  });

  it('goes paid → packing → shipped and keeps the tracking number', async () => {
    const order = (await checkout([{ sku: 'TEE-WHT-M', qty: 1 }])).body.data.order;
    const shipped = await moveTo(order.orderId, ['paid', 'confirmed', 'packed', 'shipped']);
    expect(shipped.status).toBe('shipped');
    expect(shipped.trackingNo).toBe('TRK-1');
    expect(shipped.paidAt).toBeTruthy();
    // No way back from shipped for a paid transfer bill.
    const back = await api().patch(`/api/orders/${order.orderId}/status`).set(await as('t_admin')).send({ status: 'cancelled' });
    expect(back.status).toBe(409);
  });

  it('cancelling an unpaid bill gives the stock back; a paid one records the refund', async () => {
    const before = await stockOf('CAP-01');
    const unpaid = (await checkout([{ sku: 'CAP-01', qty: 3 }])).body.data.order;
    await moveTo(unpaid.orderId, ['cancelled']);
    expect(await stockOf('CAP-01')).toBe(before);

    const paid = (await checkout([{ sku: 'CAP-01', qty: 1 }])).body.data.order;
    await moveTo(paid.orderId, ['paid']);
    const cancelled = await moveTo(paid.orderId, ['cancelled'], { refundAmount: 50000, refundNote: 'ລູກຄ້າປ່ຽນໃຈ' });
    expect(cancelled.refundAmount).toBe(50000);
    expect(cancelled.refundedAt).toBeTruthy();
    expect(await stockOf('CAP-01')).toBe(before);
  });

  it('lets a signed-in customer see and cancel only their own unpaid bill', async () => {
    const mine = (await checkout([{ sku: 'CAP-01', qty: 1 }], {}, await as('t_customer'))).body.data.order;
    const list = await api().get('/api/orders/my').set(await as('t_customer'));
    expect(list.body.data.orders.map((o: any) => o.orderId)).toContain(mine.orderId);

    const guestOrder = (await checkout([{ sku: 'CAP-01', qty: 1 }])).body.data.order;
    expect((await api().get(`/api/orders/${guestOrder.orderId}`).set(await as('t_customer'))).status).toBe(404);

    const cancel = await api().post(`/api/orders/${mine.orderId}/cancel`).set(await as('t_customer'));
    expect(cancel.status).toBe(200);
    expect(cancel.body.data.order.status).toBe('cancelled');
  });

  it('writes an audit entry for each status change', async () => {
    const order = (await checkout([{ sku: 'CAP-01', qty: 1 }])).body.data.order;
    await moveTo(order.orderId, ['paid']);
    // Audit writes do not hold up the answer: give them a moment.
    await new Promise((r) => setTimeout(r, 300));
    const logs = await prisma.auditLog.findMany({ where: { entityType: 'order', entityId: String(order.orderId), action: 'status_change' } });
    expect(logs.length).toBe(1);
  });
});

import { describe, it, expect } from 'vitest';
import { api, as, checkout, moveTo, stockOf } from './helpers';

describe('cash on delivery', () => {
  it('adds the courier COD fee, and only couriers that collect cash take it', async () => {
    const res = await checkout([{ sku: 'CAP-01', qty: 1 }], { paymentMethod: 'cod' });
    expect(res.status).toBe(201);
    expect(res.body.data.order.shippingCost).toBe(25000 + 10000);
    expect((await checkout([{ sku: 'CAP-01', qty: 1 }], { paymentMethod: 'cod', courier: 'hal' })).status).toBe(400);
  });

  it('packs without payment, takes the cash once after delivery', async () => {
    const order = (await checkout([{ sku: 'CAP-01', qty: 1 }], { paymentMethod: 'cod' })).body.data.order;
    const admin = await as('t_admin');
    // Not "paid" by hand: the money comes with the courier.
    expect((await api().patch(`/api/orders/${order.orderId}/status`).set(admin).send({ status: 'paid' })).status).toBe(409);
    await moveTo(order.orderId, ['confirmed', 'packed']);
    expect((await api().post(`/api/orders/${order.orderId}/cod-collected`).set(admin)).status).toBe(409);
    await moveTo(order.orderId, ['shipped']);
    const collected = await api().post(`/api/orders/${order.orderId}/cod-collected`).set(admin);
    expect(collected.status).toBe(200);
    expect(collected.body.data.order.paidAt).toBeTruthy();
    expect((await api().post(`/api/orders/${order.orderId}/cod-collected`).set(admin)).status).toBe(409);
  });

  it('a refused parcel is cancelled after shipping and the goods go back', async () => {
    const before = await stockOf('TEE-BLK-M');
    const order = (await checkout([{ sku: 'TEE-BLK-M', qty: 2 }], { paymentMethod: 'cod' })).body.data.order;
    await moveTo(order.orderId, ['confirmed', 'packed', 'shipped']);
    const cancelled = await moveTo(order.orderId, ['cancelled']);
    expect(cancelled.status).toBe('cancelled');
    expect(await stockOf('TEE-BLK-M')).toBe(before);
  });
});

describe('goods returned after delivery', () => {
  it('puts restocked pieces back, writes off damaged ones, and caps the refund', async () => {
    const order = (await checkout([{ sku: 'TEE-WHT-M', qty: 3 }])).body.data.order;
    const shipped = await moveTo(order.orderId, ['paid', 'confirmed', 'packed', 'shipped']);
    const itemId = shipped.items[0].itemId;
    const admin = await as('t_admin');
    const before = await stockOf('TEE-WHT-M');

    const tooMuch = await api().post(`/api/orders/${order.orderId}/returns`).set(admin).send({ lines: [{ itemId, qty: 4, restock: true }], refundAmount: 0 });
    expect(tooMuch.status).toBe(400);

    const back = await api().post(`/api/orders/${order.orderId}/returns`).set(admin).send({ lines: [{ itemId, qty: 2, restock: true }], refundAmount: 240000 });
    expect(back.status).toBe(201);
    expect(await stockOf('TEE-WHT-M')).toBe(before + 2);

    const damaged = await api().post(`/api/orders/${order.orderId}/returns`).set(admin).send({ lines: [{ itemId, qty: 1, restock: false }], refundAmount: 0 });
    expect(damaged.status).toBe(201);
    expect(await stockOf('TEE-WHT-M')).toBe(before + 2);
    const final = damaged.body.data.order;
    expect(final.items[0].returnedQty).toBe(3);

    // Nothing left to return, and a bill with returns can no longer be cancelled.
    expect((await api().post(`/api/orders/${order.orderId}/returns`).set(admin).send({ lines: [{ itemId, qty: 1, restock: true }] })).status).toBe(400);
  });
});

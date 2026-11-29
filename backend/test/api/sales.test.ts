import { describe, it, expect } from 'vitest';
import { api, as, asAdminIn, checkout, moveTo, prisma, productBySku, shopId } from './helpers';
import facebookLiveCfService from '../../src/modules/facebook/application/FacebookLiveCfService';

describe('buy X get Y free deals', () => {
  it('the cheapest piece is free at checkout, only on its own shop bill, and the preview agrees', async () => {
    const admin = await asAdminIn('test-shop');
    const [black, white, mug] = [await productBySku('TEE-BLK-M'), await productBySku('TEE-WHT-M'), await productBySku('S2-MUG')];
    // Another shop's product cannot be in this shop's deal.
    expect((await api().post('/api/deals').set(admin).send({ name: 'x', buyQty: 2, freeQty: 1, productIds: [mug.productId] })).status).toBe(404);
    const created = await api().post('/api/deals').set(admin).send({ name: 'ຊື້ 2 ແຖມ 1', buyQty: 2, freeQty: 1, productIds: [black.productId, white.productId] });
    expect(created.status).toBe(201);
    const dealId = created.body.data.deal.dealId;
    try {
      // A product is in one running deal at most.
      expect((await api().post('/api/deals').set(admin).send({ name: 'y', buyQty: 1, freeQty: 1, productIds: [black.productId] })).status).toBe(409);

      const items = [{ productId: white.productId, qty: 2 }, { productId: black.productId, qty: 1 }, { productId: mug.productId, qty: 3 }];
      const quote = (await api().post('/api/deals/quote').send({ items })).body.data.shops;
      expect(quote).toHaveLength(1);
      expect(quote[0].discount).toBe(100000); // the black tee (100,000) is cheaper than the white (120,000)

      const orders = (await checkout([{ sku: 'TEE-WHT-M', qty: 2 }, { sku: 'TEE-BLK-M', qty: 1 }, { sku: 'S2-MUG', qty: 3 }])).body.data.orders;
      const shop1 = orders.find((o: any) => o.shopId === black.shopId);
      expect(shop1).toMatchObject({ dealDiscount: 100000, dealName: 'ຊື້ 2 ແຖມ 1', discount: 100000 });
      expect(shop1.totalAmount).toBe(340000 - 100000 + shop1.shippingCost);
      expect(orders.find((o: any) => o.shopId !== black.shopId).dealDiscount).toBe(0);

      // The card shows the deal.
      const card = (await api().get('/api/products/groups')).body.data.groups.find((g: any) => g.variants.some((v: any) => v.productId === black.productId));
      expect(card.deal).toMatchObject({ buyQty: 2, freeQty: 1 });

      // Switched off: no money off.
      await api().put(`/api/deals/${dealId}`).set(admin).send({ isActive: false });
      expect((await api().post('/api/deals/quote').send({ items })).body.data.shops).toHaveLength(0);
    } finally {
      await prisma.bundleDeal.delete({ where: { dealId } });
    }
  });
});

describe('Facebook Lives and CF', () => {
  it('Live codes and prices work only while the Live is on; the dashboard counts CF bills', async () => {
    const admin = await asAdminIn('test-shop');
    const cap = await productBySku('CAP-01');
    const shop1 = await shopId('test-shop');
    // Codes are unique and only this shop's products.
    const bad = await api().post('/api/lives').set(admin).send({ title: 'x', startsAt: '2026-12-01T19:00', items: [{ productId: cap.productId, code: 'A1' }, { productId: (await productBySku('TEE-BLK-M')).productId, code: 'a1' }] });
    expect(bad.status).toBe(400);
    const made = await api().post('/api/lives').set(admin).send({ title: 'Live ຄືນວັນສຸກ', startsAt: '2026-12-01T19:00', items: [{ productId: cap.productId, code: 'a1', livePrice: 35000 }] });
    expect(made.status).toBe(201);
    const liveId = made.body.data.live.liveId;
    expect(made.body.data.live.items[0]).toMatchObject({ code: 'A1', livePrice: 35000 });
    expect((await api().get(`/api/shops/${shop1}/lives`)).body.data.lives.some((l: any) => l.liveId === liveId)).toBe(true);

    // Not on air yet: "A1" is not a SKU, so nothing is found.
    const before = await facebookLiveCfService.tryHandleCf({ shopId: shop1, message: 'CF A1 x2 02055556666', senderId: 'fb-1', channel: 'comment' });
    expect(before.orderNo).toBeUndefined();

    expect((await api().patch(`/api/lives/${liveId}/status`).set(admin).send({ status: 'live' })).status).toBe(200);
    const during = await facebookLiveCfService.tryHandleCf({ shopId: shop1, message: 'CF A1 x2 02055556666', senderId: 'fb-1', channel: 'comment' });
    expect(during.orderNo).toBeDefined();
    const order = await prisma.order.findUniqueOrThrow({ where: { orderId: during.orderId! } });
    expect(order).toMatchObject({ source: 'facebook_cf', liveId });
    expect(Number(order.subtotal)).toBe(70000);

    await moveTo(order.orderId, ['paid']);
    const live = (await api().get(`/api/lives/${liveId}`).set(admin)).body.data.live;
    expect(live.stats).toMatchObject({ orders: 1, paid: 1, conversion: 100, revenue: 70000 });
    const report = (await api().get('/api/reports/facebook-cf').set(admin)).body.data;
    expect(report.totals.orders).toBeGreaterThanOrEqual(1);
    expect(report.lives.some((l: any) => l.liveId === liveId)).toBe(true);

    expect((await api().patch(`/api/lives/${liveId}/status`).set(admin).send({ status: 'ended' })).status).toBe(200);
    // Another shop cannot see or touch it.
    expect((await api().get(`/api/lives/${liveId}`).set(await as('t_staff2'))).status).toBe(404);
  });

  it('a shop outside its package takes no CF orders', async () => {
    const id = await shopId('second-shop');
    const { planEndsAt } = await prisma.shop.findUniqueOrThrow({ where: { shopId: id } });
    await prisma.shop.update({ where: { shopId: id }, data: { planEndsAt: new Date(Date.now() - 1000) } });
    try {
      const r = await facebookLiveCfService.tryHandleCf({ shopId: id, message: 'CF S2-MUG', senderId: 'fb-2', channel: 'comment' });
      expect(r.matched).toBe(true);
      expect(r.orderNo).toBeUndefined();
    } finally {
      await prisma.shop.update({ where: { shopId: id }, data: { planEndsAt } });
    }
  });
});

describe('bought together', () => {
  it('suggests what was on the same paid bills, never the product itself', async () => {
    const order = (await checkout([{ sku: 'TEE-BLK-M', qty: 1 }, { sku: 'CAP-01', qty: 1 }])).body.data.order;
    await moveTo(order.orderId, ['paid']);
    const tee = await productBySku('TEE-BLK-M');
    const res = await api().get(`/api/products/${tee.productId}/bought-together`);
    expect(res.status).toBe(200);
    const groups = res.body.data.groups;
    expect(groups[0].name).toBe('ໝວກ');
    expect(groups[0].boughtTogether).toBe(true);
    expect(groups.some((g: any) => g.variants.some((v: any) => v.productId === tee.productId))).toBe(false);
  });
});

describe('shop tax details', () => {
  it('the owner sets the taxpayer number and VAT for invoices', async () => {
    const id = await shopId('second-shop');
    const res = await api().put(`/api/shops/${id}`).set(await as('t_owner2')).send({ taxId: '123456789-000', vatRegistered: true });
    expect(res.status).toBe(200);
    expect(res.body.data.shop).toMatchObject({ taxId: '123456789-000', vatRegistered: true });
  });
});

import { describe, it, expect } from 'vitest';
import { api, as, asAdminIn, checkout, prisma, productBySku, shopId, stockOf } from './helpers';

// Two shops share the marketplace (see fixtures.ts): shop 1 "test-shop" (t_employee, t_pack) and
// shop 2 "second-shop" (t_owner2 owns it, t_staff2 works there). Nothing of one may reach the other.

describe('shop isolation', () => {
  it("a shop's staff never see another shop's bills", async () => {
    const order = (await checkout([{ sku: 'TEE-BLK-M', qty: 1 }])).body.data.order;
    const staff2 = await as('t_staff2');
    expect((await api().get(`/api/orders/${order.orderId}`).set(staff2)).status).toBe(404);
    const list = (await api().get('/api/orders').set(staff2)).body.data.orders.map((o: any) => o.orderId);
    expect(list).not.toContain(order.orderId);
    // …and cannot ask to work in shop 1 either.
    expect((await api().get('/api/orders').set({ ...staff2, 'x-shop-id': String(await shopId('test-shop')) })).status).toBe(403);
    // The shop's own staff do see it.
    expect((await api().get(`/api/orders/${order.orderId}`).set(await as('t_employee'))).status).toBe(200);
  });

  it('a shop owner buying from another shop sees their bill as a customer, and cannot manage it', async () => {
    const owner2 = await as('t_owner2');
    const order = (await checkout([{ sku: 'CAP-01', qty: 1 }], {}, owner2)).body.data.order;
    const mine = await api().get(`/api/orders/${order.orderId}`).set(owner2);
    expect(mine.status).toBe(200);
    expect(mine.body.data.order.items[0].costPrice).toBeUndefined();
    expect((await api().patch(`/api/orders/${order.orderId}/status`).set(owner2).send({ status: 'paid' })).status).toBe(404);
    expect((await api().delete(`/api/orders/${order.orderId}`).set(owner2)).status).toBe(404);
    // In their own shop's back office they get the staff view (cost included).
    const own = (await checkout([{ sku: 'S2-MUG', qty: 1 }])).body.data.order;
    expect((await api().get(`/api/orders/${own.orderId}`).set(owner2)).body.data.order.items[0].costPrice).toBe(15000);
  });

  it('a removed member loses the back office instead of falling back to every shop', async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { username: 't_employee' } });
    const where = { shopId_userId: { shopId: await shopId('test-shop'), userId: user.userId } };
    await prisma.shopMember.update({ where, data: { isActive: false } });
    try {
      const headers = await as('t_employee');
      expect((await api().get('/api/orders').set(headers)).status).toBe(403);
      expect((await api().get('/api/customers').set(headers)).status).toBe(403);
      expect((await api().get('/api/reports/dashboard').set(headers)).status).toBe(403);
    } finally {
      await prisma.shopMember.update({ where, data: { isActive: true } });
    }
  });

  it('a suspended shop closes its back office for its team', async () => {
    const id = await shopId('second-shop');
    await prisma.shop.update({ where: { shopId: id }, data: { isActive: false } });
    try {
      expect((await api().get('/api/orders').set(await as('t_staff2'))).status).toBe(403);
    } finally {
      await prisma.shop.update({ where: { shopId: id }, data: { isActive: true } });
    }
  });

  it('a shop owner shopping elsewhere sees no cost or stock of that shop', async () => {
    const owner2 = await as('t_owner2');
    const other = (await api().get(`/api/products/${(await productBySku('TEE-BLK-M')).productId}`).set(owner2)).body.data.product;
    expect(other.costPrice).toBeUndefined();
    expect(other.stockQty).toBeUndefined();
    const groups = (await api().get('/api/products/groups').set(owner2)).body.data.groups;
    expect(groups.flatMap((g: any) => g.variants).every((v: any) => v.shopId !== 1 || v.costPrice === undefined)).toBe(true);
    // In their own shop they are the admin.
    const own = (await api().get(`/api/products/${(await productBySku('S2-MUG')).productId}`).set(owner2)).body.data.product;
    expect(own.costPrice).toBe(15000);
  });

  it('the same product name in two shops stays two cards', async () => {
    const groups = (await api().get('/api/products/groups')).body.data.groups;
    for (const g of groups) expect(new Set(g.variants.map((v: any) => v.shopId)).size).toBe(1);
  });

  it("an owner may not edit another shop, even one they work in as staff", async () => {
    const owner2 = await prisma.user.findUniqueOrThrow({ where: { username: 't_owner2' } });
    const shop1 = await shopId('test-shop');
    await prisma.shopMember.create({ data: { shopId: shop1, userId: owner2.userId, role: 'staff' } });
    try {
      // Working in shop 2 (where they are owner), they try to rename shop 1.
      const headers = { ...(await as('t_owner2')), 'x-shop-id': String(await shopId('second-shop')) };
      expect((await api().put(`/api/shops/${shop1}`).set(headers).send({ name: 'taken over' })).status).toBe(403);
      expect((await prisma.shop.findUniqueOrThrow({ where: { shopId: shop1 } })).name).not.toBe('taken over');
    } finally {
      await prisma.shopMember.deleteMany({ where: { shopId: shop1, userId: owner2.userId } });
    }
  });

  it('a manager cannot hand the shop to someone as owner', async () => {
    const id = await shopId('second-shop');
    const staff2 = await prisma.user.findUniqueOrThrow({ where: { username: 't_staff2' } });
    await prisma.shopMember.update({ where: { shopId_userId: { shopId: id, userId: staff2.userId } }, data: { role: 'manager' } });
    try {
      const res = await api().post(`/api/shops/${id}/members`).set(await as('t_staff2')).send({ username: 't_customer', role: 'owner' });
      expect(res.status).toBe(403);
    } finally {
      await prisma.shopMember.update({ where: { shopId_userId: { shopId: id, userId: staff2.userId } }, data: { role: 'staff' } });
    }
  });

  it("the POS sells only the desk's own shop goods", async () => {
    const res = await api().post('/api/orders/pos').set(await as('t_staff2'))
      .send({ items: [{ productId: (await productBySku('TEE-BLK-M')).productId, qty: 1 }], courier: 'pickup', paid: true });
    expect(res.status).toBe(404);
  });

  it("stock bills and adjustments accept only the shop's own products", async () => {
    const staff2 = await as('t_staff2');
    const foreign = (await productBySku('TEE-BLK-M')).productId;
    expect((await api().post('/api/stock-imports').set(staff2).send({ items: [{ productId: foreign, qty: 5 }] })).status).toBe(404);
    expect((await api().post('/api/stock-adjustments').set(staff2).send({ reason: 'damaged', items: [{ productId: foreign, qtyChange: -1 }] })).status).toBe(404);
    // Their own product works, and the bill is filed under their shop.
    const own = (await productBySku('S2-MUG')).productId;
    const bill = await api().post('/api/stock-imports').set(staff2).send({ items: [{ productId: own, qty: 5 }] });
    expect(bill.status).toBe(201);
    expect((await prisma.stockImport.findUniqueOrThrow({ where: { importId: bill.body.data.import.importId } })).shopId).toBe(await shopId('second-shop'));
  });

  it("a shop cannot reset a customer's password or set the account-wide discount", async () => {
    // t_customer buys from shop 2 so they are its customer.
    const customer = await prisma.user.findUniqueOrThrow({ where: { username: 't_customer' } });
    await checkout([{ sku: 'S2-MUG', qty: 1 }], {}, await as('t_customer'));
    const owner2 = await as('t_owner2');
    expect((await api().put(`/api/customers/${customer.userId}`).set(owner2).send({ password: 'Hijack-123' })).status).toBe(403);
    expect((await api().put(`/api/customers/${customer.userId}`).set(owner2).send({ discountPercent: 50 })).status).toBe(403);
    // Step prices only on its own products.
    const foreign = (await productBySku('TEE-BLK-M')).productId;
    expect((await api().put(`/api/customers/${customer.userId}/prices/${foreign}`).set(owner2).send({ tiers: [{ minQty: 1, price: 1 }] })).status).toBe(404);
    const priced = (await api().get(`/api/customers/${customer.userId}/prices`).set(owner2)).body.data.products;
    expect(priced.map((p: any) => p.sku)).toEqual(['S2-MUG']);
  });

  it("never shows another shop's bank account in place of a missing one", async () => {
    const payment = (await api().get('/api/settings/payment').query({ shopId: 9999 })).body.data.payment;
    expect(payment.accountNo).toBeNull();
    expect((await api().get('/api/settings/payment').query({ shopId: await shopId('second-shop') })).body.data.payment.accountNo).toBe('0202');
  });
});

describe('checkout across shops', () => {
  it('makes one bill per shop, each with its own shipping, in one go', async () => {
    const [tee, mug] = [await stockOf('TEE-WHT-M'), await stockOf('S2-MUG')];
    const res = await checkout([{ sku: 'TEE-WHT-M', qty: 2 }, { sku: 'S2-MUG', qty: 1 }]);
    expect(res.status).toBe(201);
    const orders = res.body.data.orders;
    expect(orders).toHaveLength(2);
    expect(new Set(orders.map((o: any) => o.shopId)).size).toBe(2);
    expect(res.body.data.order.orderNo).toBe(orders[0].orderNo);
    for (const o of orders) expect(o.shippingCost).toBeGreaterThan(0);
    expect(await stockOf('TEE-WHT-M')).toBe(tee - 2);
    expect(await stockOf('S2-MUG')).toBe(mug - 1);
  });

  it('places no bill at all when one shop cannot fill its part', async () => {
    const tee = await stockOf('TEE-WHT-M');
    const before = await prisma.order.count();
    const res = await checkout([{ sku: 'TEE-WHT-M', qty: 1 }, { sku: 'S2-MUG', qty: 100000 }]);
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(await prisma.order.count()).toBe(before);
    expect(await stockOf('TEE-WHT-M')).toBe(tee);
  });

  it("puts a coupon only on the bill of the shop that made it", async () => {
    const created = await api().post('/api/coupons').set(await asAdminIn('test-shop'))
      .send({ code: 'SHOP1OFF', type: 'amount', value: 10000, isActive: true });
    expect(created.status).toBe(201);
    // Shop 2 goods only: the code is refused.
    const wrong = await checkout([{ sku: 'S2-MUG', qty: 1 }], { couponCode: 'SHOP1OFF' });
    expect(wrong.status).toBe(409);
    // Mixed cart: only shop 1's bill gets the discount.
    const mixed = (await checkout([{ sku: 'TEE-BLK-M', qty: 1 }, { sku: 'S2-MUG', qty: 1 }], { couponCode: 'SHOP1OFF' })).body.data.orders;
    const shop1 = await shopId('test-shop');
    expect(mixed.find((o: any) => o.shopId === shop1).discount).toBe(10000);
    expect(mixed.find((o: any) => o.shopId !== shop1).discount).toBe(0);
    // The preview says which shop's bill it lands on.
    const items = [{ productId: (await productBySku('TEE-BLK-M')).productId, qty: 1 }, { productId: (await productBySku('S2-MUG')).productId, qty: 1 }];
    const check = (await api().post('/api/coupons/check').send({ code: 'SHOP1OFF', items })).body.data;
    expect(check.ok).toBe(true);
    expect(check.shopId).toBe(shop1);
  });

  it('refuses orders for a shop whose plan has run out', async () => {
    const id = await shopId('second-shop');
    const { planEndsAt } = await prisma.shop.findUniqueOrThrow({ where: { shopId: id } });
    await prisma.shop.update({ where: { shopId: id }, data: { planEndsAt: new Date(Date.now() - 60_000) } });
    try {
      expect((await checkout([{ sku: 'S2-MUG', qty: 1 }])).status).toBe(409);
    } finally {
      await prisma.shop.update({ where: { shopId: id }, data: { planEndsAt } });
    }
  });
});

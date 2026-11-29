import { describe, it, expect } from 'vitest';
import { api, asAdminIn, checkout, prisma, productBySku } from './helpers';

const make = async (body: Record<string, unknown>) => {
  const res = await api().post('/api/coupons').set(await asAdminIn('test-shop')).send({ isActive: true, ...body });
  if (res.status !== 201) throw new Error(`coupon: ${res.status} ${res.body.message}`);
  return res.body.data.coupon;
};

describe('coupons with limits', () => {
  it('free shipping takes off exactly the shipping', async () => {
    await make({ code: 'SHIPFREE', type: 'free_shipping', value: 0 });
    const order = (await checkout([{ sku: 'CAP-01', qty: 2 }], { couponCode: 'SHIPFREE' })).body.data.order;
    expect(order.shippingCost).toBe(30000);
    expect(order.discount).toBe(30000);
    expect(order.totalAmount).toBe(100000);
  });

  it('one use per buyer: a guest is known by phone, the limit holds at checkout', async () => {
    await make({ code: 'ONCEEACH', type: 'amount', value: 5000, maxUsesPerCustomer: 1 });
    const first = await checkout([{ sku: 'CAP-01', qty: 1 }], { couponCode: 'ONCEEACH', contactPhone: '02077770001' });
    expect(first.status).toBe(201);
    const again = await checkout([{ sku: 'CAP-01', qty: 1 }], { couponCode: 'ONCEEACH', contactPhone: '02077770001' });
    expect(again.status).toBe(409);
    expect(again.body.message).toBe('You have already used this coupon');
    expect((await checkout([{ sku: 'CAP-01', qty: 1 }], { couponCode: 'ONCEEACH', contactPhone: '02077770002' })).status).toBe(201);

    // The preview says the same for that phone.
    const cap = await productBySku('CAP-01');
    const check = await api().post('/api/coupons/check').send({ code: 'ONCEEACH', items: [{ productId: cap.productId, qty: 1 }], phone: '02077770001' });
    expect(check.body.data).toMatchObject({ ok: false, reason: 'per_customer_used' });
  });

  it('first order only, and goods of one category only', async () => {
    await make({ code: 'WELCOME', type: 'percent', value: 10, firstOrderOnly: true });
    expect((await checkout([{ sku: 'CAP-01', qty: 1 }], { couponCode: 'WELCOME', contactPhone: '02077779999' })).status).toBe(201);
    expect((await checkout([{ sku: 'CAP-01', qty: 1 }], { couponCode: 'WELCOME', contactPhone: '02077779999' })).status).toBe(409);

    // A category of its own for the cap only: the shirts in the bill do not count.
    const hats = await prisma.category.create({ data: { name: 'ໝວກ' } });
    await prisma.product.update({ where: { sku: 'CAP-01' }, data: { categoryId: hats.categoryId } });
    await make({ code: 'HATS20', type: 'percent', value: 20, categoryId: hats.categoryId });
    const order = (await checkout([{ sku: 'CAP-01', qty: 1 }, { sku: 'TEE-BLK-M', qty: 1 }], { couponCode: 'HATS20' })).body.data.order;
    expect(order.discount).toBe(10000); // 20% of the 50,000 cap only
    const noHats = await checkout([{ sku: 'TEE-BLK-M', qty: 1 }], { couponCode: 'HATS20' });
    expect(noHats.body.message).toBe('This coupon is for other products');
  });
});

import { describe, it, expect } from 'vitest';
import { api, as, checkout, moveTo, productBySku } from './helpers';

describe('product reviews', () => {
  it('only the buyer, only after delivery; hidden ones leave the shop and the average', async () => {
    const customer = await as('t_customer');
    const placed = await checkout([{ sku: 'TEE-BLK-M', qty: 1 }], {}, customer);
    if (placed.status !== 201) throw new Error(`checkout ${placed.status} ${placed.body.message}`);
    const order = placed.body.data.order;
    const itemId = order.items[0].itemId;

    // Not delivered yet.
    expect((await api().put(`/api/order-items/${itemId}/review`).set(customer).send({ rating: 5 })).status).toBe(403);
    await moveTo(order.orderId, ['paid', 'confirmed', 'packed', 'shipped']);

    const mine = (await api().get(`/api/orders/${order.orderId}`).set(customer)).body.data.order;
    expect(mine.items[0].canReview).toBe(true);
    expect(mine.items[0].myReview).toBeNull();

    // Someone else, a bad rating, then the buyer.
    expect((await api().put(`/api/order-items/${itemId}/review`).set(await as('t_employee')).send({ rating: 5 })).status).toBe(403);
    expect((await api().put(`/api/order-items/${itemId}/review`).set(customer).send({ rating: 6 })).status).toBe(400);
    expect((await api().put(`/api/order-items/${itemId}/review`).set(customer).send({ rating: 4, comment: 'ຜ້າດີ' })).status).toBe(200);
    // Again = edit, not a second review.
    expect((await api().put(`/api/order-items/${itemId}/review`).set(customer).send({ rating: 5, comment: 'ຜ້າດີຫຼາຍ' })).status).toBe(200);

    // The family page (the white shirt shares the family) shows it with a short name.
    const white = await productBySku('TEE-WHT-M');
    const shop = (await api().get(`/api/products/${white.productId}/reviews`)).body.data;
    expect(shop.summary).toEqual({ average: 5, count: 1 });
    expect(shop.reviews[0]).toMatchObject({ rating: 5, comment: 'ຜ້າດີຫຼາຍ', color: 'ດຳ' });
    const card = (await api().get('/api/products/groups')).body.data.groups.find((g: any) => g.name === 'ເສື້ອຢືດ');
    expect(card.rating).toEqual({ average: 5, count: 1 });

    // Admin hides it.
    const admin = await as('t_admin');
    const list = (await api().get('/api/reviews').set(admin)).body.data.reviews;
    expect((await api().patch(`/api/reviews/${list[0].reviewId}`).set(admin).send({ isHidden: true })).status).toBe(200);
    expect((await api().get(`/api/products/${white.productId}/reviews`)).body.data.summary).toEqual({ average: null, count: 0 });
    expect((await api().get('/api/reviews').set(customer)).status).toBe(403);
  });
});

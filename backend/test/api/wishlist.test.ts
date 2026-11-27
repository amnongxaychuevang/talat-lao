import { describe, it, expect } from 'vitest';
import { api, as, productBySku } from './helpers';

describe('wishlist', () => {
  it('saves whole cards for a customer only, and takes them off together', async () => {
    const customer = await as('t_customer');
    const black = await productBySku('TEE-BLK-M');
    const white = await productBySku('TEE-WHT-M');

    expect((await api().put(`/api/wishlist/${black.productId}`)).status).toBe(401);
    expect((await api().put(`/api/wishlist/${black.productId}`).set(await as('t_employee'))).status).toBe(403);

    const added = await api().put(`/api/wishlist/${black.productId}`).set(customer);
    expect(added.body.data.productIds).toEqual([black.productId]);
    // Saving twice is harmless.
    await api().put(`/api/wishlist/${black.productId}`).set(customer);

    const list = (await api().get('/api/wishlist').set(customer)).body.data;
    expect(list.groups).toHaveLength(1);
    expect(list.groups[0].variants.map((v: any) => v.sku).sort()).toEqual(['TEE-BLK-M', 'TEE-WHT-M']);

    // Removing through the other colour removes the card.
    const removed = await api().delete(`/api/wishlist/${white.productId}`).set(customer);
    expect(removed.body.data.productIds).toEqual([]);
  });
});

import { describe, it, expect } from 'vitest';
import { api, as, checkout, prisma, productBySku } from './helpers';
import { sendCartRemindersOnce } from '../../src/infrastructure/jobs/cartReminders';

describe('cart kept for signed-in customers', () => {
  it('saves, returns priced products, reminds once a day later, and empties when ordering', async () => {
    const customer = await as('t_customer');
    const cap = await productBySku('CAP-01');
    expect((await api().put('/api/cart').send({ items: [] })).status).toBe(401);

    expect((await api().put('/api/cart').set(customer).send({ items: [{ productId: cap.productId, qty: 2 }], lang: 'en' })).status).toBe(200);
    const saved = (await api().get('/api/cart').set(customer)).body.data.items;
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ qty: 2, product: { sku: 'CAP-01' } });
    expect(saved[0].product.costPrice).toBeUndefined(); // priced for the customer, never cost

    // Fresh: no reminder. A day untouched: one reminder, not two.
    expect(await sendCartRemindersOnce()).toBe(0);
    const user = await prisma.user.findUniqueOrThrow({ where: { username: 't_customer' } });
    await prisma.cartSnapshot.update({ where: { userId: user.userId }, data: { updatedAt: new Date(Date.now() - 25 * 3_600_000) } });
    expect(await sendCartRemindersOnce()).toBe(1);
    expect(await sendCartRemindersOnce()).toBe(0);

    // Ordering empties the saved cart.
    await checkout([{ sku: 'CAP-01', qty: 2 }], {}, customer);
    await new Promise((r) => setTimeout(r, 300));
    expect((await api().get('/api/cart').set(customer)).body.data.items).toEqual([]);
  });
});

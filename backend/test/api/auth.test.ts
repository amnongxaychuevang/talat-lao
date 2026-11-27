import { describe, it, expect } from 'vitest';
import { api, as, checkout, moveTo } from './helpers';
import { FIXTURE } from './fixtures';

describe('signing in and who may do what', () => {
  it('signs in with the right password only', async () => {
    const ok = await api().post('/api/auth/login').send({ username: 't_admin', password: FIXTURE.password });
    expect(ok.status).toBe(200);
    expect(ok.body.data.token).toBeTruthy();
    expect(ok.body.data.user).toMatchObject({ username: 't_admin', role: 'admin' });

    const wrong = await api().post('/api/auth/login').send({ username: 't_admin', password: 'nope' });
    expect(wrong.status).toBe(401);
  });

  it('keeps the back office closed without a token, and by role', async () => {
    expect((await api().get('/api/orders')).status).toBe(401);
    expect((await api().get('/api/error-logs').set(await as('t_employee'))).status).toBe(403);
    expect((await api().get('/api/staff').set(await as('t_customer'))).status).toBe(403);
    expect((await api().get('/api/staff').set(await as('t_admin'))).status).toBe(200);
  });

  it('never shows money to the pack team, except the cash to collect on delivery', async () => {
    const placed = await checkout([{ sku: 'TEE-BLK-M', qty: 1 }], { paymentMethod: 'cod' });
    const id = placed.body.data.order.orderId;
    await moveTo(id, ['confirmed']);
    const seen = (await api().get(`/api/orders/${id}`).set(await as('t_pack'))).body.data.order;
    expect(seen.totalAmount).toBeUndefined();
    expect(seen.items[0].unitPrice).toBeUndefined();
    expect(seen.codAmount).toBe(Number(placed.body.data.order.totalAmount));
  });
});

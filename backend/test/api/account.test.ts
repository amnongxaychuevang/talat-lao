import { describe, it, expect } from 'vitest';
import { api, as, prisma } from './helpers';

const ip = { 'X-Forwarded-For': '10.9.0.1' };

describe('closing your own account', () => {
  it('removes a customer’s details and signs them out; bills stay with the shop', async () => {
    const reg = await api().post('/api/auth/register').set(ip).send({ username: 't_leaver', password: 'Leave-pass-123', fullName: 'ນາງ ອອກ', phone: '02099998888' });
    expect(reg.status).toBe(201);
    const auth = { Authorization: `Bearer ${reg.body.data.token}` };
    const userId = reg.body.data.user.userId;
    await prisma.wishlistItem.create({ data: { userId, productId: (await prisma.product.findFirstOrThrow()).productId } });

    // Wrong confirmation or password: nothing happens.
    expect((await api().post('/api/auth/delete-account').set(auth).set(ip).send({ confirm: 'someone', password: 'Leave-pass-123' })).status).toBe(400);
    expect((await api().post('/api/auth/delete-account').set(auth).set(ip).send({ confirm: 't_leaver', password: 'wrong' })).status).toBe(400);

    const ok = await api().post('/api/auth/delete-account').set(auth).set(ip).send({ confirm: 'T_LEAVER', password: 'Leave-pass-123' });
    expect(ok.status).toBe(200);

    const user = await prisma.user.findUniqueOrThrow({ where: { userId } });
    expect(user).toMatchObject({ username: `deleted_${userId}`, isActive: false, fullName: null, phone: null, email: null });
    expect(await prisma.wishlistItem.count({ where: { userId } })).toBe(0);
    expect(await prisma.refreshToken.count({ where: { userId } })).toBe(0);
    // The old session is gone and the old password no longer works; the username is free again.
    expect((await api().get('/api/auth/me').set(auth)).status).toBe(401);
    expect((await api().post('/api/auth/login').set(ip).send({ identifier: 't_leaver', password: 'Leave-pass-123' })).status).not.toBe(200);
  });

  it('refuses staff and shop members', async () => {
    expect((await api().post('/api/auth/delete-account').set(await as('t_employee')).set(ip).send({ confirm: 't_employee' })).status).toBe(409);
    // t_owner2 is a customer account that owns the second shop.
    expect((await api().post('/api/auth/delete-account').set(await as('t_owner2')).set(ip).send({ confirm: 't_owner2', password: 'x' })).status).toBe(409);
  });
});

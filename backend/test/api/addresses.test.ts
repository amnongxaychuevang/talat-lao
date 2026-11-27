import { describe, it, expect } from 'vitest';
import { api, as, prisma } from './helpers';

const place = { label: 'ບ້ານແມ່', recipientName: 'ແມ່', phone: '02055556666', province: 'ນະຄອນຫຼວງວຽງຈັນ', district: 'ສີສັດຕະນາກ', village: 'ບ້ານທົ່ງພານທອງ' };

describe('address book', () => {
  it('keeps a customer’s own addresses only, up to ten', async () => {
    const customer = await as('t_customer');
    expect((await api().get('/api/addresses')).status).toBe(401);
    expect((await api().post('/api/addresses').set(customer).send({ ...place, district: '' })).status).toBe(400);

    const created = await api().post('/api/addresses').set(customer).send(place);
    expect(created.status).toBe(201);
    const id = created.body.data.address.addressId;

    const updated = await api().put(`/api/addresses/${id}`).set(customer).send({ ...place, label: 'ຫ້ອງການ' });
    expect(updated.body.data.address.label).toBe('ຫ້ອງການ');

    // Another customer can neither change nor delete it.
    const other = await prisma.user.create({ data: { username: 't_other', role: 'customer', passwordHash: 'x' } });
    const { signAccessToken } = await import('../../src/application/use-cases/auth/tokens');
    const otherAuth = { Authorization: `Bearer ${signAccessToken(other)}` };
    expect((await api().put(`/api/addresses/${id}`).set(otherAuth).send(place)).status).toBe(404);
    expect((await api().delete(`/api/addresses/${id}`).set(otherAuth)).status).toBe(404);

    for (let i = 0; i < 9; i += 1) await api().post('/api/addresses').set(customer).send({ ...place, label: `#${i}` });
    expect((await api().post('/api/addresses').set(customer).send(place)).status).toBe(409);
    expect((await api().get('/api/addresses').set(customer)).body.data.addresses).toHaveLength(10);

    expect((await api().delete(`/api/addresses/${id}`).set(customer)).status).toBe(200);
    expect((await api().get('/api/addresses').set(customer)).body.data.addresses).toHaveLength(9);
  });
});

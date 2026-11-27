import { describe, it, expect } from 'vitest';
import { api, as, prisma } from './helpers';

describe('shop front', () => {
  it('sorts and filters the product cards', async () => {
    const byPrice = await api().get('/api/products/groups').query({ sort: 'price_asc' });
    const prices = byPrice.body.data.groups.filter((g: any) => g.inStock).map((g: any) => g.minPrice);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    // Sold-out cards come last in every order.
    expect(byPrice.body.data.groups.at(-1).inStock).toBe(false);

    const inStock = await api().get('/api/products/groups').query({ inStock: '1' });
    expect(inStock.body.data.groups.every((g: any) => g.inStock)).toBe(true);

    const range = await api().get('/api/products/groups').query({ minPrice: 90000, maxPrice: 110000 });
    expect(range.body.data.groups.map((g: any) => g.name)).toEqual(['ເສື້ອຢືດ']);
  });

  it('finds a product by barcode or SKU for the POS scanner (staff only)', async () => {
    const staff = await as('t_employee');
    expect((await api().get('/api/products/lookup').query({ code: '8850000000001' }).set(staff)).body.data.product.sku).toBe('CAP-01');
    expect((await api().get('/api/products/lookup').query({ code: 'TEE-BLK-M' }).set(staff)).body.data.product.sku).toBe('TEE-BLK-M');
    expect((await api().get('/api/products/lookup').query({ code: 'NOPE' }).set(staff)).status).toBe(404);
    expect((await api().get('/api/products/lookup').query({ code: 'CAP-01' })).status).toBe(401);
  });

  it('shows an information page to customers only once it is published', async () => {
    const admin = await as('t_admin');
    expect((await api().put('/api/pages/about').set(admin).send({ title: 'ກ່ຽວກັບເຮົາ', body: '', isPublished: true })).status).toBe(400);
    await api().put('/api/pages/about').set(admin).send({ title: 'ກ່ຽວກັບເຮົາ', body: 'ຮ່າງ', isPublished: false });
    expect((await api().get('/api/pages/about')).status).toBe(404);
    await api().put('/api/pages/about').set(admin).send({ title: 'ກ່ຽວກັບເຮົາ', body: 'ຮ້ານຂອງເຮົາ', isPublished: true });
    expect((await api().get('/api/pages/about')).body.data.page.body).toBe('ຮ້ານຂອງເຮົາ');
    expect((await api().get('/api/pages')).body.data.pages.map((p: any) => p.slug)).toEqual(['about']);
    expect((await api().put('/api/pages/../etc').set(admin).send({ title: 'x', body: 'x' })).status).toBe(404);
  });

  it('records browser crashes, grouped and without secrets', async () => {
    const report = { message: 'Cannot read x of undefined (item 12)', stack: 'TypeError\n    at f (http://s/_nuxt/a.1234abcd.js:1:1)', path: '/admin/pos?token=abc' };
    expect((await api().post('/api/client-errors').send(report)).status).toBe(202);
    expect((await api().post('/api/client-errors').send({ ...report, message: 'Cannot read x of undefined (item 99)' })).status).toBe(202);
    expect((await api().post('/api/client-errors').send({ message: '' })).status).toBe(400);
    await new Promise((r) => setTimeout(r, 300));
    const rows = await prisma.errorLog.findMany({ where: { source: 'browser' } });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ count: 2, path: '/admin/pos' });
  });
});

import { describe, it, expect } from 'vitest';
import { api, as, prisma, productBySku } from './helpers';
import { sendStockAlertsOnce } from '../../src/infrastructure/jobs/stockAlerts';

describe('back in stock alerts', () => {
  it('takes requests for sold-out products only, and tells everyone once when stock is back', async () => {
    const soldOut = await productBySku('SOLD-OUT');
    const inStock = await productBySku('CAP-01');

    expect((await api().post(`/api/products/${soldOut.productId}/stock-alert`).send({})).status).toBe(400);
    expect((await api().post(`/api/products/${inStock.productId}/stock-alert`).send({ email: 'a@test.la' })).status).toBe(409);
    expect((await api().post(`/api/products/${soldOut.productId}/stock-alert`).send({ email: 'a@test.la', lang: 'en' })).status).toBe(201);
    // Asking twice keeps one alert; a signed-in customer needs no e-mail.
    await api().post(`/api/products/${soldOut.productId}/stock-alert`).send({ email: 'a@test.la' });
    expect((await api().post(`/api/products/${soldOut.productId}/stock-alert`).set(await as('t_customer')).send({})).status).toBe(201);
    expect(await prisma.stockAlert.count({ where: { productId: soldOut.productId, notifiedAt: null } })).toBe(2);

    // Still sold out: nobody is told.
    expect(await sendStockAlertsOnce()).toBe(0);

    await prisma.product.update({ where: { productId: soldOut.productId }, data: { stockQty: 5 } });
    expect(await sendStockAlertsOnce()).toBe(2);
    expect(await sendStockAlertsOnce()).toBe(0);
    await prisma.product.update({ where: { productId: soldOut.productId }, data: { stockQty: 0 } });
  });
});

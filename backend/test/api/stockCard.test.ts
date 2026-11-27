import { describe, it, expect } from 'vitest';
import { api, as, checkout, moveTo, productBySku } from './helpers';

describe('stock card', () => {
  it('logs each change with its reason, document and the balance after', async () => {
    const tee = await productBySku('TEE-WHT-M');
    const order = (await checkout([{ sku: 'TEE-WHT-M', qty: 3 }])).body.data.order;
    await moveTo(order.orderId, ['cancelled']);

    const staff = await as('t_employee');
    const card = (await api().get(`/api/products/${tee.productId}/stock-card`).set(staff)).body.data;
    const [cancel, sale] = card.movements; // newest first
    expect(sale).toMatchObject({ reason: 'sale', qtyChange: -3, docNo: order.orderNo, balanceAfter: tee.stockQty - 3 });
    expect(cancel).toMatchObject({ reason: 'cancel', qtyChange: 3, docNo: order.orderNo, balanceAfter: tee.stockQty });
    expect(card.product.stockQty).toBe(tee.stockQty);

    expect((await api().get(`/api/products/${tee.productId}/stock-card`).set(await as('t_pack'))).status).toBe(403);
    expect((await api().get(`/api/products/${tee.productId}/stock-card/export`).set(staff)).status).toBe(403);
    const xlsx = await api().get(`/api/products/${tee.productId}/stock-card/export`).set(await as('t_admin'));
    expect(xlsx.status).toBe(200);
    expect(xlsx.headers['content-type']).toContain('spreadsheetml');
  });
});

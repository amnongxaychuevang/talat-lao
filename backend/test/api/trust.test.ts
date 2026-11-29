import { describe, it, expect } from 'vitest';
import sharp from 'sharp';
import { api, as, checkout, moveTo, prisma, productBySku, shopId } from './helpers';

let shade = 0;
const picture = () => sharp({ create: { width: 300, height: 200, channels: 3, background: { r: 30 + (shade++ % 200), g: 90, b: 160 } } }).png().toBuffer();

describe('shop identity check (KYC)', () => {
  it('a new shop opens only after the platform approves the owner ID', async () => {
    const reg = await api().post('/api/shops/register').set(await as('t_customer')).send({ name: 'ຮ້ານ KYC', slug: 'kyc-shop' });
    const id = reg.body.data.shop.shopId;
    const admin = await as('t_admin');
    try {
      expect((await api().put(`/api/shops/${id}`).set(admin).send({ isActive: true })).status).toBe(409);

      const owner = await as('t_customer');
      // ID card needs both sides; someone else cannot send it.
      const send = async (headers: Record<string, string>, withBack = true) => {
        let req = api().post(`/api/shops/${id}/kyc`).set(headers).attach('front', await picture(), 'f.png')
          .field('docType', 'id_card').field('docNumber', '01-234567').field('fullName', 'ສົມໃຈ ທົດສອບ');
        if (withBack) req = req.attach('back', await picture(), 'b.png');
        return req;
      };
      expect((await send(owner, false)).status).toBe(400);
      expect((await send(await as('t_owner2'))).status).toBe(403);
      const sent = await send(owner);
      expect(sent.status).toBe(201);
      expect(sent.body.data.kyc).toMatchObject({ status: 'pending', hasBack: true });

      // The pictures: the owner and the platform only.
      expect((await api().get(`/api/shops/${id}/kyc/image/front`).set(owner)).status).toBe(200);
      expect((await api().get(`/api/shops/${id}/kyc/image/front`).set(admin)).status).toBe(200);
      expect((await api().get(`/api/shops/${id}/kyc/image/front`).set(await as('t_employee'))).status).toBe(403);

      expect((await api().patch(`/api/kyc/${id}/reject`).set(admin).send({ reason: '' })).status).toBe(400);
      expect((await api().patch(`/api/kyc/${id}/reject`).set(admin).send({ reason: 'ຮູບບໍ່ຊັດ' })).body.data.kyc.status).toBe('rejected');
      expect((await send(owner)).status).toBe(201);
      expect((await api().get('/api/kyc').set(admin).query({ status: 'pending' })).body.data.items.some((k: any) => k.shopId === id)).toBe(true);
      expect((await api().patch(`/api/kyc/${id}/approve`).set(admin)).body.data.kyc.status).toBe('approved');
      // Approved is final for the owner.
      expect((await send(owner)).status).toBe(409);
      expect((await api().put(`/api/shops/${id}`).set(admin).send({ isActive: true })).status).toBe(200);
      // The platform's shop list shows each shop's identity check.
      const overview = await api().get('/api/shops/admin/overview').set(admin);
      expect(overview.status).toBe(200);
      expect(overview.body.data.shops.find((s: any) => s.shopId === id).kycStatus).toBe('approved');
    } finally {
      await prisma.shopMember.deleteMany({ where: { shopId: id } });
      await prisma.shop.update({ where: { shopId: id }, data: { isActive: false, deletedAt: new Date() } });
    }
  });
});

describe('shop reviews', () => {
  it('only the buyer of a delivered bill reviews the shop; the shop answers; the platform hides', async () => {
    const customer = await as('t_customer');
    const order = (await checkout([{ sku: 'CAP-01', qty: 1 }], {}, customer)).body.data.order;
    expect((await api().put(`/api/orders/${order.orderId}/shop-review`).set(customer).send({ rating: 5 })).status).toBe(403);
    await moveTo(order.orderId, ['paid', 'confirmed', 'packed', 'shipped']);
    expect((await api().put(`/api/orders/${order.orderId}/shop-review`).set(await as('t_owner2')).send({ rating: 1 })).status).toBe(404);
    const saved = await api().put(`/api/orders/${order.orderId}/shop-review`).set(customer).send({ rating: 4, comment: 'ສົ່ງໄວ' });
    expect(saved.status).toBe(200);
    // Again = edit, still one review.
    await api().put(`/api/orders/${order.orderId}/shop-review`).set(customer).send({ rating: 5, comment: 'ສົ່ງໄວຫຼາຍ' });
    const shop1 = await shopId('test-shop');
    const pub = (await api().get(`/api/shops/${shop1}/reviews`)).body.data;
    expect(pub.summary).toEqual({ average: 5, count: 1 });
    const reviewId = pub.reviews[0].reviewId;

    // Another shop cannot answer; the shop's own team can.
    expect((await api().patch(`/api/shop-reviews/${reviewId}/reply`).set(await as('t_owner2')).send({ reply: 'x' })).status).toBe(404);
    expect((await api().patch(`/api/shop-reviews/${reviewId}/reply`).set(await as('t_admin')).send({ reply: 'ຂອບໃຈ' })).status).toBe(200);
    expect((await api().get(`/api/shops/${shop1}/reviews`)).body.data.reviews[0].reply).toBe('ຂອບໃຈ');
    expect((await api().get('/api/shops/test-shop')).body.data.shop.rating).toEqual({ average: 5, count: 1 });

    expect((await api().patch(`/api/shop-reviews/${reviewId}/hidden`).set(await as('t_owner2')).send({ isHidden: true })).status).toBe(403);
    await api().patch(`/api/shop-reviews/${reviewId}/hidden`).set(await as('t_admin')).send({ isHidden: true });
    expect((await api().get(`/api/shops/${shop1}/reviews`)).body.data.summary).toEqual({ average: null, count: 0 });
  });
});

describe('product reports and take-downs', () => {
  it('anyone reports once; a take-down hides the product and the shop cannot bring it back', async () => {
    const mug = await productBySku('S2-MUG');
    expect((await api().post(`/api/products/${mug.productId}/report`).send({ reason: 'counterfeit' })).status).toBe(400);
    const customer = await as('t_customer');
    expect((await api().post(`/api/products/${mug.productId}/report`).set(customer).send({ reason: 'counterfeit', detail: 'ຂອງປອມ' })).status).toBe(201);
    expect((await api().post(`/api/products/${mug.productId}/report`).set(customer).send({ reason: 'scam' })).status).toBe(409);

    const admin = await as('t_admin');
    const list = (await api().get('/api/product-reports').set(admin).query({ status: 'open' })).body.data;
    const report = list.reports.find((r: any) => r.productId === mug.productId);
    expect(report.shopId).toBe(await shopId('second-shop'));
    try {
      expect((await api().patch(`/api/product-reports/${report.reportId}/take-down`).set(admin).send({ resolution: '' })).status).toBe(400);
      expect((await api().patch(`/api/product-reports/${report.reportId}/take-down`).set(admin).send({ resolution: 'ສິນຄ້າປອມແປງຍີ່ຫໍ້' })).status).toBe(200);
      expect((await api().get(`/api/products/${mug.productId}`)).status).toBe(404);
      const groups = (await api().get('/api/products/groups')).body.data.groups;
      expect(groups.some((g: any) => g.variants.some((v: any) => v.productId === mug.productId))).toBe(false);
      // The shop sees why, and cannot put it back on sale.
      const owner2 = await as('t_owner2');
      expect((await api().get(`/api/products/${mug.productId}`).set(owner2)).body.data.product.blockedReason).toBe('ສິນຄ້າປອມແປງຍີ່ຫໍ້');
      expect((await api().put(`/api/products/${mug.productId}`).set(owner2).send({ isActive: true })).status).toBe(403);
    } finally {
      expect((await api().patch(`/api/products/${mug.productId}/unblock`).set(admin)).status).toBe(200);
      await prisma.product.update({ where: { productId: mug.productId }, data: { isActive: true } });
    }
  });
});

describe('order complaints', () => {
  it('the buyer and the shop talk; the shop cannot close it; the platform decides', async () => {
    const customer = await as('t_customer');
    const unpaid = (await checkout([{ sku: 'CAP-01', qty: 1 }], {}, customer)).body.data.order;
    expect((await api().post(`/api/orders/${unpaid.orderId}/disputes`).set(customer).field('reason', 'not_received').field('message', 'ຍັງບໍ່ໄດ້ຮັບເຄື່ອງ')).status).toBe(409);

    const order = (await checkout([{ sku: 'CAP-01', qty: 1 }], {}, customer)).body.data.order;
    await moveTo(order.orderId, ['paid', 'confirmed', 'packed', 'shipped']);
    expect((await api().post(`/api/orders/${order.orderId}/disputes`).set(await as('t_owner2')).field('reason', 'damaged').field('message', 'ບໍ່ແມ່ນຂອງຂ້ອຍ')).status).toBe(404);
    const opened = await api().post(`/api/orders/${order.orderId}/disputes`).set(customer)
      .field('reason', 'damaged').field('message', 'ໝວກຂາດມາແຕ່ໃນກ່ອງ').attach('image', await picture(), 'p.png');
    expect(opened.status).toBe(201);
    const id = opened.body.data.dispute.disputeId;
    expect((await api().post(`/api/orders/${order.orderId}/disputes`).set(customer).field('reason', 'other').field('message', 'ອີກເລື່ອງໜຶ່ງ')).status).toBe(409);

    // Another shop sees nothing; the shop's team sees it with the buyer's phone.
    expect((await api().get(`/api/disputes/${id}`).set(await as('t_staff2'))).status).toBe(404);
    const shopView = (await api().get(`/api/disputes/${id}`).set(await as('t_employee'))).body.data;
    expect(shopView.side).toBe('shop');
    expect(shopView.can).toMatchObject({ message: true, escalate: true, resolve: false, cancel: false });
    expect((await api().get(`/api/disputes/${id}/messages/${shopView.messages[0].messageId}/image`).set(await as('t_employee'))).status).toBe(200);
    expect((await api().get('/api/disputes').set(await as('t_employee'))).body.data.waiting).toBeGreaterThan(0);

    await api().post(`/api/disputes/${id}/messages`).set(await as('t_employee')).field('body', 'ຂໍໂທດ, ຈະສົ່ງອັນໃໝ່ໃຫ້');
    expect((await api().post(`/api/disputes/${id}/resolve`).set(await as('t_employee')).send({})).status).toBe(409);
    expect((await api().post(`/api/disputes/${id}/escalate`).set(customer).send({})).status).toBe(200);

    const admin = await as('t_admin');
    expect((await api().get('/api/disputes').set(admin).query({ status: 'escalated' })).body.data.disputes.some((d: any) => d.disputeId === id)).toBe(true);
    const platform = (await api().get(`/api/disputes/${id}`).set(admin)).body.data;
    expect(platform.side).toBe('platform');
    expect((await api().post(`/api/disputes/${id}/resolve`).set(admin).send({})).status).toBe(400);
    expect((await api().post(`/api/disputes/${id}/resolve`).set(admin).send({ note: 'ຮ້ານສົ່ງອັນໃໝ່ພາຍໃນ 3 ວັນ' })).status).toBe(200);

    const final = (await api().get(`/api/disputes/${id}`).set(customer)).body.data;
    expect(final.dispute).toMatchObject({ status: 'resolved', resolution: 'ຮ້ານສົ່ງອັນໃໝ່ພາຍໃນ 3 ວັນ' });
    expect(final.messages.map((m: any) => m.side)).toEqual(['customer', 'shop', 'customer', 'platform']);
    expect(final.can.message).toBe(false);
    expect((await api().get('/api/disputes/my').set(customer)).body.data.disputes[0].disputeId).toBe(id);
  });
});

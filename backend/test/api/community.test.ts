import { describe, it, expect } from 'vitest';
import { api, as, asAdminIn, checkout, moveTo, prisma, productBySku, shopId } from './helpers';
import { sendReviewInvitesOnce } from '../../src/infrastructure/jobs/reviewInvites';

describe('following a shop', () => {
  it('follows and unfollows; counts are public', async () => {
    const id = await shopId('test-shop');
    const customer = await as('t_customer');
    expect((await api().post(`/api/shops/${id}/follow`)).status).toBe(401);

    const followed = await api().post(`/api/shops/${id}/follow`).set(customer);
    expect(followed.body.data).toMatchObject({ following: true, followers: 1 });
    // Twice is still one follow.
    expect((await api().post(`/api/shops/${id}/follow`).set(customer)).body.data.followers).toBe(1);
    expect((await api().get(`/api/shops/${id}/follow`)).body.data).toMatchObject({ followers: 1, following: false });
    expect((await api().get(`/api/shops/${id}/follow`).set(customer)).body.data.following).toBe(true);
    const mine = (await api().get('/api/me/follows').set(customer)).body.data.shops;
    expect(mine.map((s: any) => s.shopId)).toContain(id);

    expect((await api().delete(`/api/shops/${id}/follow`).set(customer)).body.data).toMatchObject({ following: false, followers: 0 });
    expect((await api().post('/api/shops/999999/follow').set(customer)).status).toBe(404);
  });
});

describe('questions on a product', () => {
  it('asker sees the open question, everyone sees the answer, only that shop answers', async () => {
    const tee = await productBySku('TEE-BLK-M');
    const customer = await as('t_customer');
    expect((await api().post(`/api/products/${tee.productId}/questions`).send({ question: 'ມີໄຊ L ບໍ?' })).status).toBe(401);
    expect((await api().post(`/api/products/${tee.productId}/questions`).set(customer).send({ question: 'L?' })).status).toBe(400);

    const asked = await api().post(`/api/products/${tee.productId}/questions`).set(customer).send({ question: 'ມີໄຊ L ບໍ່?' });
    expect(asked.status).toBe(201);
    const qid = asked.body.data.question.questionId;

    // Open: only the asker sees it (on any colour of the family page).
    const white = await productBySku('TEE-WHT-M');
    expect((await api().get(`/api/products/${white.productId}/questions`).set(customer)).body.data.questions.map((q: any) => q.questionId)).toContain(qid);
    expect((await api().get(`/api/products/${tee.productId}/questions`)).body.data.questions).toHaveLength(0);

    // The shop's queue has it; another shop cannot answer it.
    const staff = await as('t_employee');
    const queue = (await api().get('/api/questions').set(staff)).body.data;
    expect(queue.open).toBeGreaterThanOrEqual(1);
    expect(queue.questions.map((q: any) => q.questionId)).toContain(qid);
    expect((await api().put(`/api/questions/${qid}/answer`).set(await as('t_owner2')).send({ answer: 'ມີ' })).status).toBe(404);
    expect((await api().put(`/api/questions/${qid}/answer`).set(customer).send({ answer: 'ມີ' })).status).toBe(403);

    const answered = await api().put(`/api/questions/${qid}/answer`).set(staff).send({ answer: 'ມີຄົບທຸກໄຊ' });
    expect(answered.status).toBe(200);
    const pub = (await api().get(`/api/products/${tee.productId}/questions`)).body.data.questions;
    expect(pub[0]).toMatchObject({ questionId: qid, answer: 'ມີຄົບທຸກໄຊ', mine: false });

    // Hidden by the shop admin: gone from the page.
    expect((await api().patch(`/api/questions/${qid}/hidden`).set(await asAdminIn('test-shop')).send({ hidden: true })).status).toBe(200);
    expect((await api().get(`/api/products/${tee.productId}/questions`)).body.data.questions).toHaveLength(0);
  });
});

describe('review invitation', () => {
  it('invites a delivered bill once, after a few days', async () => {
    const customer = await as('t_customer');
    const placed = await checkout([{ sku: 'CAP-01', qty: 1 }], {}, customer);
    expect(placed.status).toBe(201);
    const orderId = placed.body.data.orders?.[0]?.orderId ?? placed.body.data.order.orderId;
    await moveTo(orderId, ['paid', 'confirmed', 'packed', 'shipped']);

    // Too soon: nothing yet.
    await sendReviewInvitesOnce(new Date());
    expect((await prisma.order.findUniqueOrThrow({ where: { orderId } })).reviewInvitedAt).toBeNull();

    const later = new Date(Date.now() + 4 * 86_400_000);
    await sendReviewInvitesOnce(later);
    const invited = (await prisma.order.findUniqueOrThrow({ where: { orderId } })).reviewInvitedAt;
    expect(invited).not.toBeNull();
    // Never twice.
    await sendReviewInvitesOnce(new Date(later.getTime() + 86_400_000));
    expect((await prisma.order.findUniqueOrThrow({ where: { orderId } })).reviewInvitedAt?.getTime()).toBe(invited!.getTime());
  });
});

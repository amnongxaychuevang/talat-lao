import { describe, it, expect } from 'vitest';
import sharp from 'sharp';
import { api, as, prisma, shopId } from './helpers';

// Shop packages: shops pay the platform by transfer + slip, the platform admin approves.
// A different colour per call = a different image, so the duplicate-slip check does not interfere.
let shade = 0;
const slip = () => sharp({ create: { width: 200, height: 300, channels: 3, background: { r: 10 + (shade++ % 200), g: 120, b: 80 } } }).png().toBuffer();

const DAY = 86_400_000;

async function makePlan(months: number, price: number) {
  const res = await api().post('/api/billing/plans').set(await as('t_admin')).send({ name: `${months} ເດືອນ`, months, price });
  expect(res.status).toBe(201);
  return res.body.data.plan;
}

const pay = async (who: 't_owner2' | 't_staff2', planId: number, image?: Buffer) =>
  api().post('/api/billing/my/payments').set(await as(who)).attach('slip', image ?? (await slip()), 's.png').field('planId', String(planId));

describe('shop packages', () => {
  it('only the platform admin sets up packages and the billing account', async () => {
    expect((await api().post('/api/billing/plans').set(await as('t_owner2')).send({ name: 'x', months: 1, price: 1 })).status).toBe(403);
    expect((await api().post('/api/billing/plans').set(await as('t_admin')).send({ name: 'x', months: 0, price: 1 })).status).toBe(400);
    const saved = await api().put('/api/billing/settings').set(await as('t_admin')).send({ bankName: 'BCEL', accountNo: '123', trialDays: 90 });
    expect(saved.status).toBe(200);
    // A shop owner reads the account to pay into.
    expect((await api().get('/api/billing/settings').set(await as('t_owner2'))).body.data.settings.accountNo).toBe('123');
  });

  it('a paid package waits for approval, then extends the time left', async () => {
    const plan = await makePlan(3, 300000);
    const id = await shopId('second-shop');
    const before = (await prisma.shop.findUniqueOrThrow({ where: { shopId: id } })).planEndsAt!;

    // Staff (not owner / manager) cannot buy for the shop.
    expect((await pay('t_staff2', plan.planId)).status).toBe(403);

    const image = await slip();
    const sent = await pay('t_owner2', plan.planId, image);
    expect(sent.status).toBe(201);
    expect(sent.body.data.subscription).toMatchObject({ status: 'pending', months: 3, amount: 300000 });
    // One waiting request at a time.
    expect((await pay('t_owner2', plan.planId)).status).toBe(409);

    const mine = (await api().get('/api/billing/my').set(await as('t_owner2'))).body.data;
    expect(mine.plan.state).toBe('active');
    expect(mine.subscriptions[0].status).toBe('pending');

    const admin = await as('t_admin');
    const subId = sent.body.data.subscription.subscriptionId;
    const pending = (await api().get('/api/billing/subscriptions').set(admin).query({ status: 'pending' })).body.data;
    expect(pending.subscriptions.map((s: any) => s.subscriptionId)).toContain(subId);
    expect(pending.pending).toBeGreaterThan(0);

    // The slip: the shop owner and the platform admin, nobody from another shop.
    expect((await api().get(`/api/billing/subscriptions/${subId}/slip`).set(await as('t_owner2'))).status).toBe(200);
    expect((await api().get(`/api/billing/subscriptions/${subId}/slip`).set(admin)).status).toBe(200);
    expect((await api().get(`/api/billing/subscriptions/${subId}/slip`).set(await as('t_employee'))).status).toBe(404);

    const approved = await api().patch(`/api/billing/subscriptions/${subId}/approve`).set(admin);
    expect(approved.status).toBe(200);
    const after = (await prisma.shop.findUniqueOrThrow({ where: { shopId: id } })).planEndsAt!;
    // Paid time starts when the time left runs out: about 3 months after the old end.
    const added = (after.getTime() - before.getTime()) / DAY;
    expect(added).toBeGreaterThanOrEqual(89);
    expect(added).toBeLessThanOrEqual(92);
    expect((await api().patch(`/api/billing/subscriptions/${subId}/approve`).set(admin)).status).toBe(409);

    // The same slip cannot pay twice.
    expect((await pay('t_owner2', plan.planId, image)).status).toBe(409);
  });

  it('a refused payment needs a reason and changes nothing', async () => {
    const plan = await makePlan(1, 100000);
    const id = await shopId('second-shop');
    const before = (await prisma.shop.findUniqueOrThrow({ where: { shopId: id } })).planEndsAt!;
    const subId = (await pay('t_owner2', plan.planId)).body.data.subscription.subscriptionId;
    const admin = await as('t_admin');
    expect((await api().patch(`/api/billing/subscriptions/${subId}/reject`).set(admin).send({ reason: '' })).status).toBe(400);
    const res = await api().patch(`/api/billing/subscriptions/${subId}/reject`).set(admin).send({ reason: 'ຍອດເງິນບໍ່ກົງ' });
    expect(res.body.data.subscription).toMatchObject({ status: 'rejected', rejectReason: 'ຍອດເງິນບໍ່ກົງ' });
    expect((await prisma.shop.findUniqueOrThrow({ where: { shopId: id } })).planEndsAt!.getTime()).toBe(before.getTime());
  });

  it('the platform admin can give free days; a lapsed shop restarts from today', async () => {
    const id = await shopId('second-shop');
    const { planEndsAt } = await prisma.shop.findUniqueOrThrow({ where: { shopId: id } });
    await prisma.shop.update({ where: { shopId: id }, data: { planEndsAt: new Date(Date.now() - 10 * DAY) } });
    try {
      const admin = await as('t_admin');
      expect((await api().post(`/api/billing/shops/${id}/grant`).set(admin).send({ months: 1, days: 3 })).status).toBe(400);
      expect((await api().post(`/api/billing/shops/${id}/grant`).set(admin).send({ days: 30, note: 'ໝູ່ທົດລອງ' })).status).toBe(201);
      const end = (await prisma.shop.findUniqueOrThrow({ where: { shopId: id } })).planEndsAt!;
      expect(Math.round((end.getTime() - Date.now()) / DAY)).toBe(30);
    } finally {
      await prisma.shop.update({ where: { shopId: id }, data: { planEndsAt } });
    }
  });

  it('an expired shop disappears from the shop front but keeps its back office', async () => {
    const id = await shopId('second-shop');
    const { planEndsAt } = await prisma.shop.findUniqueOrThrow({ where: { shopId: id } });
    await prisma.shop.update({ where: { shopId: id }, data: { planEndsAt: new Date(Date.now() - DAY) } });
    try {
      const groups = (await api().get('/api/products/groups')).body.data.groups;
      expect(groups.some((g: any) => g.shopId === id)).toBe(false);
      expect((await api().get('/api/shops')).body.data.shops.some((s: any) => s.shopId === id)).toBe(false);
      // The owner can still sign in to the back office and renew.
      const mine = await api().get('/api/billing/my').set(await as('t_owner2'));
      expect(mine.status).toBe(200);
      expect(mine.body.data.plan.state).toBe('expired');
      expect((await api().get('/api/orders').set(await as('t_staff2'))).status).toBe(200);
    } finally {
      await prisma.shop.update({ where: { shopId: id }, data: { planEndsAt } });
    }
  });

  it('a newly approved shop gets the free trial once', async () => {
    const res = await api().post('/api/shops/register').set(await as('t_customer')).send({ name: 'ຮ້ານໃໝ່', slug: 'new-shop-trial' });
    expect(res.status).toBe(201);
    const id = res.body.data.shop.shopId;
    expect((await prisma.shop.findUniqueOrThrow({ where: { shopId: id } })).planEndsAt).toBeNull();
    const admin = await as('t_admin');
    // A new shop opens only after the owner's identity check (see trust.test.ts).
    await prisma.shopKyc.create({ data: { shopId: id, docType: 'passport', docNumber: 'P123', fullName: 'Owner', frontImage: 'x.png', status: 'approved', submittedBy: 1 } });
    await api().put(`/api/shops/${id}`).set(admin).send({ isActive: true });
    const end = (await prisma.shop.findUniqueOrThrow({ where: { shopId: id } })).planEndsAt!;
    expect(Math.round((end.getTime() - Date.now()) / DAY)).toBe(90);
    // Suspending and re-opening gives no second trial.
    await api().put(`/api/shops/${id}`).set(admin).send({ isActive: false });
    await api().put(`/api/shops/${id}`).set(admin).send({ isActive: true });
    expect((await prisma.shop.findUniqueOrThrow({ where: { shopId: id } })).planEndsAt!.getTime()).toBe(end.getTime());
    // Leave t_customer a plain customer again for the other test files.
    await prisma.shopMember.deleteMany({ where: { shopId: id } });
    await prisma.shop.update({ where: { shopId: id }, data: { isActive: false, deletedAt: new Date() } });
  });
});

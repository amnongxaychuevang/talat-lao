import { describe, it, expect } from 'vitest';
import { api, as, checkout, moveTo } from './helpers';

const settle = () => new Promise((r) => setTimeout(r, 400)); // the ledger is written right after the answer
const balance = async () => (await api().get('/api/loyalty/me').set(await as('t_customer'))).body.data.balance;

describe('loyalty points', () => {
  it('earns on delivered paid bills, spends at checkout within the cap, and undoes both on cancel', async () => {
    const admin = await as('t_admin');
    const customer = await as('t_customer');
    expect((await api().put('/api/loyalty/rules').set(customer).send({ enabled: true })).status).toBe(403);
    await api().put('/api/loyalty/rules').set(admin).send({ enabled: true, kipPerPoint: 10000, pointValue: 100, maxRedeemPercent: 50 });
    const start = await balance();

    // 2 × 100,000 goods → 20 points, once delivered and paid.
    const first = (await checkout([{ sku: 'TEE-BLK-M', qty: 2 }], {}, customer)).body.data.order;
    await moveTo(first.orderId, ['paid', 'confirmed', 'packed']);
    await settle();
    expect(await balance()).toBe(start);
    await moveTo(first.orderId, ['shipped']);
    await settle();
    expect(await balance()).toBe(start + 20);

    // Admin gives 1000 more by hand (with a reason), then the customer spends: capped at 50% of 50,000 = 250 points.
    expect((await api().post(`/api/loyalty/customers/${(await api().get('/api/auth/me').set(customer)).body.data.user.userId}/adjust`).set(admin).send({ points: 1000, note: 'ຂອງຂວັນ' })).status).toBe(200);
    const before = await balance();
    const spend = (await checkout([{ sku: 'CAP-01', qty: 1 }], { usePoints: 5000 }, customer)).body.data.order;
    expect(spend.pointsUsed).toBe(250);
    expect(spend.pointsDiscount).toBe(25000);
    expect(spend.discount).toBe(25000);
    expect(await balance()).toBe(before - 250);

    // Guests cannot spend points.
    expect((await checkout([{ sku: 'CAP-01', qty: 1 }], { usePoints: 100 })).body.data.order.pointsUsed).toBe(0);

    // Cancel: the 250 points come back.
    await moveTo(spend.orderId, ['cancelled']);
    await settle();
    expect(await balance()).toBe(before);

    const history = (await api().get('/api/loyalty/me').set(customer)).body.data.entries.map((e: any) => e.reason);
    expect(history).toEqual(expect.arrayContaining(['earn', 'adjust', 'redeem', 'redeem_refund']));
  });
});

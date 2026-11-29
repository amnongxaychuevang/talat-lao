import request from 'supertest';
import app from '../../src/app';
import prisma from '../../src/infrastructure/database/PrismaClient';
import { signAccessToken } from '../../src/application/use-cases/auth/tokens';
import { FIXTURE } from './fixtures';

export const api = () => request(app);
export { prisma };

type FixtureUser = keyof typeof FIXTURE.users;

/** "Authorization" header for a fixture user (signed like a real login). */
export async function as(username: FixtureUser) {
  const user = await prisma.user.findUniqueOrThrow({ where: { username } });
  return { Authorization: `Bearer ${signAccessToken(user)}` };
}

/** The id of a fixture shop by slug ('test-shop' sells the main products, 'second-shop' its own). */
export const shopId = async (slug: 'test-shop' | 'second-shop') => (await prisma.shop.findUniqueOrThrow({ where: { slug } })).shopId;

/** The platform admin working in one shop (x-shop-id), like the shop switcher in the back office. */
export async function asAdminIn(slug: 'test-shop' | 'second-shop') {
  return { ...(await as('t_admin')), 'x-shop-id': String(await shopId(slug)) };
}

export const productBySku = (sku: string) => prisma.product.findUniqueOrThrow({ where: { sku } });
export const stockOf = async (sku: string) => (await productBySku(sku)).stockQty;

const ADDRESS = { province: 'ນະຄອນຫຼວງວຽງຈັນ', district: 'ຈັນທະບູລີ', village: 'ບ້ານທົດສອບ' };

/** A guest's online order through the real checkout. */
export async function checkout(lines: { sku: string; qty: number }[], extra: Record<string, unknown> = {}, headers: Record<string, string> = {}) {
  const items = await Promise.all(lines.map(async (l) => ({ productId: (await productBySku(l.sku)).productId, qty: l.qty })));
  return api().post('/api/orders').set(headers).send({
    items, courier: 'anousith', recipientName: 'ລູກຄ້າທົດສອບ', contactPhone: '02099998888',
    address: ADDRESS, destinationBranch: 'ສາຂາໂພນທັນ', ...extra,
  });
}

/** Moves a bill through statuses as the admin; fails the test on any refusal. */
export async function moveTo(orderId: number, statuses: string[], body: Record<string, unknown> = {}) {
  const headers = await as('t_admin');
  let res;
  for (const status of statuses) {
    res = await api().patch(`/api/orders/${orderId}/status`).set(headers).send({ status, ...(status === 'shipped' ? { trackingNo: 'TRK-1' } : {}), ...body });
    if (res.status !== 200) throw new Error(`move to ${status}: ${res.status} ${res.body.message}`);
  }
  return res!.body.data.order;
}

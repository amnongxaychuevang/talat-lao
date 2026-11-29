import { execSync } from 'child_process';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { serverUrl, testDatabaseUrl } from './testDb';
import { FIXTURE } from './fixtures';

// Once per run: create the test database if needed, bring it to the latest migration,
// empty every table and put in the small, known data the tests start from.
export default async function setup() {
  const dbUrl = testDatabaseUrl();
  const { name } = serverUrl(dbUrl);

  // Any existing database on the same server lets us create the test one.
  const admin = new PrismaClient({ datasourceUrl: dbUrl.replace(new RegExp(`/${name}(\\?|$)`), '/mysql$1') });
  // Built from scratch every run: this also proves the migrations alone can build the database.
  // (testDatabaseUrl() guarantees the name ends in _test.)
  if (!name.endsWith('_test')) throw new Error(`Refusing to drop ${name}`);
  await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS \`${name}\``);
  await admin.$executeRawUnsafe(`CREATE DATABASE \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await admin.$disconnect();

  execSync('npx prisma migrate deploy', { env: { ...process.env, DATABASE_URL: dbUrl }, stdio: 'pipe' });

  const db = new PrismaClient({ datasourceUrl: dbUrl });
  const tables = await db.$queryRawUnsafe<{ t: string }[]>(
    `SELECT table_name AS t FROM information_schema.tables WHERE table_schema = ? AND table_name <> '_prisma_migrations'`, name);
  await db.$executeRawUnsafe('SET FOREIGN_KEY_CHECKS = 0');
  for (const { t } of tables) await db.$executeRawUnsafe(`TRUNCATE TABLE \`${t}\``);
  await db.$executeRawUnsafe('SET FOREIGN_KEY_CHECKS = 1');

  const hash = await bcrypt.hash(FIXTURE.password, 4);
  for (const [username, role] of Object.entries(FIXTURE.users)) {
    await db.user.create({ data: { username, role: role as any, passwordHash: hash, fullName: username, phone: '02011112222' } });
  }
  // Two open shops (inside their plan), each with its own team.
  const planEndsAt = new Date(Date.now() + 365 * 86_400_000);
  const shopIds: number[] = [];
  for (const s of FIXTURE.shops) {
    const shop = await db.shop.create({ data: { name: s.name, slug: s.slug, isActive: true, planEndsAt } });
    shopIds.push(shop.shopId);
    for (const [username, role] of s.members) {
      const user = await db.user.findUniqueOrThrow({ where: { username } });
      await db.shopMember.create({ data: { shopId: shop.shopId, userId: user.userId, role: role as any } });
    }
  }
  const category = await db.category.create({ data: { name: 'ເສື້ອ', nameEn: 'Shirts' } });
  for (const p of FIXTURE.products) {
    await db.product.create({ data: { ...p, categoryId: category.categoryId, shopId: shopIds[0]! } });
  }
  for (const p of FIXTURE.shop2Products) {
    await db.product.create({ data: { ...p, categoryId: category.categoryId, shopId: shopIds[1]! } });
  }
  await db.platformBilling.create({ data: { id: 1, trialDays: 90, bankName: 'BCEL', accountName: 'TalatLao', accountNo: '9999' } });
  for (const r of FIXTURE.shippingRates) await db.shippingRate.create({ data: r as any });
  await db.paymentSetting.create({ data: { id: 1, bankName: 'BCEL', accountName: 'Test Shop', accountNo: '0101', shopPhone: '+8562011112222', unpaidCancelHours: 24 } });
  await db.paymentSetting.create({ data: { id: shopIds[1]!, bankName: 'LDB', accountName: 'Second Shop', accountNo: '0202' } });
  await db.$disconnect();
}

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
  await admin.$executeRawUnsafe(`CREATE DATABASE IF NOT EXISTS \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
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
  const category = await db.category.create({ data: { name: 'ເສື້ອ', nameEn: 'Shirts' } });
  for (const p of FIXTURE.products) {
    await db.product.create({ data: { ...p, categoryId: category.categoryId } });
  }
  for (const r of FIXTURE.shippingRates) await db.shippingRate.create({ data: r as any });
  await db.paymentSetting.create({ data: { id: 1, bankName: 'BCEL', accountName: 'Test Shop', accountNo: '0101', shopPhone: '+8562011112222', unpaidCancelHours: 24 } });
  await db.$disconnect();
}

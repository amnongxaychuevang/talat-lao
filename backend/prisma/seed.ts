import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { importThaiAddresses } from './import-thai-addresses';
import { importLaoAddresses } from './import-lao-addresses';
import { DEFAULT_SHIPPING_RATES } from '../src/domain/shipping';

const prisma = new PrismaClient();

async function main() {
  // First admin account: ADMIN_USERNAME / ADMIN_PASSWORD from .env, only when no admin exists.
  if (!(await prisma.user.count({ where: { role: 'admin' } }))) {
    const username = process.env.ADMIN_USERNAME;
    const password = process.env.ADMIN_PASSWORD;
    if (!username || !password) throw new Error('Set ADMIN_USERNAME and ADMIN_PASSWORD in .env');
    await prisma.user.create({ data: { username, passwordHash: await bcrypt.hash(password, 10), role: 'admin', fullName: 'Administrator' } });
    console.log(`Created admin "${username}"`);
  }

  for (const rate of DEFAULT_SHIPPING_RATES) {
    await prisma.shippingRate.upsert({ where: { courier: rate.courier }, update: {}, create: rate as any });
  }

  if (!(await prisma.laoProvince.count())) {
    console.log('Imported Lao addresses:', await importLaoAddresses(prisma));
  }
  if (!(await prisma.province.count())) {
    console.log('Imported Thai addresses:', await importThaiAddresses(prisma));
  }
}

main()
  .catch((err) => { console.error(err); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());

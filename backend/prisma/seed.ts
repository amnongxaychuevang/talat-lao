import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { importThaiAddresses } from './import-thai-addresses';

const prisma = new PrismaClient();

const SHIPPING_RATES = [
  { courier: 'jt', label: 'J&T Express', baseFee: 35, extraPerItem: 0, sortOrder: 1 },
  { courier: 'flash', label: 'Flash Express', baseFee: 40, extraPerItem: 0, sortOrder: 2 },
  { courier: 'kerry', label: 'Kerry Express', baseFee: 50, extraPerItem: 0, sortOrder: 3 },
  { courier: 'pickup', label: 'Pick up at shop', baseFee: 0, extraPerItem: 0, sortOrder: 4 },
] as const;

async function main() {
  // First admin account: ADMIN_USERNAME / ADMIN_PASSWORD from .env, only when no admin exists.
  if (!(await prisma.user.count({ where: { role: 'admin' } }))) {
    const username = process.env.ADMIN_USERNAME;
    const password = process.env.ADMIN_PASSWORD;
    if (!username || !password) throw new Error('Set ADMIN_USERNAME and ADMIN_PASSWORD in .env');
    await prisma.user.create({ data: { username, passwordHash: await bcrypt.hash(password, 10), role: 'admin', fullName: 'Administrator' } });
    console.log(`Created admin "${username}"`);
  }

  for (const rate of SHIPPING_RATES) {
    await prisma.shippingRate.upsert({ where: { courier: rate.courier }, update: {}, create: rate as any });
  }

  if (!(await prisma.province.count())) {
    console.log('Imported Thai addresses:', await importThaiAddresses(prisma));
  }
}

main()
  .catch((err) => { console.error(err); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());

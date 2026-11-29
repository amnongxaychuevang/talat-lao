import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { importAddresses } from './import-addresses';
import { DEFAULT_SHIPPING_RATES } from '../src/domain/shipping';
import { LEGAL_DRAFTS } from './data/legal-drafts';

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

  // Policy pages: drafts, unpublished, only when missing (an edited page is never touched).
  for (const page of LEGAL_DRAFTS) {
    if (!(await prisma.infoPage.findUnique({ where: { slug: page.slug } }))) {
      await prisma.infoPage.create({ data: { ...page, isPublished: false } });
      console.log(`Drafted info page "${page.slug}" (unpublished)`);
    }
  }

  if (!(await prisma.province.count())) {
    console.log('Imported Lao addresses:', await importAddresses(prisma));
  }
}

main()
  .catch((err) => { console.error(err); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());

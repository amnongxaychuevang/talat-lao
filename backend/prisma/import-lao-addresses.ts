import { PrismaClient } from '@prisma/client';
import data from './data/lao-addresses.json';

// The 18 provinces and 148 districts of Laos, [{ id, lo, en, districts: [{ id, lo, en }] }].
// Villages are typed in by the customer, so there is no village list.
type District = { id: number; lo: string; en: string };
type Province = { id: number; lo: string; en: string; districts: District[] };

export async function importLaoAddresses(prisma: PrismaClient) {
  const provinces = data as Province[];
  const districts = provinces.flatMap((p) => p.districts.map((d) => ({ ...d, provinceId: p.id })));

  await prisma.$transaction([
    prisma.laoDistrict.deleteMany(),
    prisma.laoProvince.deleteMany(),
    prisma.laoProvince.createMany({ data: provinces.map((p) => ({ provinceId: p.id, nameLo: p.lo, nameEn: p.en })) }),
    prisma.laoDistrict.createMany({ data: districts.map((d) => ({ districtId: d.id, provinceId: d.provinceId, nameLo: d.lo, nameEn: d.en })) }),
  ]);
  return { provinces: provinces.length, districts: districts.length };
}

if (require.main === module) {
  const prisma = new PrismaClient();
  importLaoAddresses(prisma)
    .then((counts) => console.log('Imported Lao addresses:', counts))
    .catch((err) => { console.error(err); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
}

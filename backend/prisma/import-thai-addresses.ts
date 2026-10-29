import { PrismaClient } from '@prisma/client';
import data from './data/thai-addresses.json';

// Source: github.com/kongvut/thai-province-data (api/latest), compacted to
// [{ id, th, en, districts: [{ id, th, en, subs: [{ id, th, en, zip }] }] }].
type Sub = { id: number; th: string; en: string; zip: string };
type District = { id: number; th: string; en: string; subs: Sub[] };
type Province = { id: number; th: string; en: string; districts: District[] };

export async function importThaiAddresses(prisma: PrismaClient) {
  const provinces = data as Province[];
  const districts = provinces.flatMap((p) => p.districts.map((d) => ({ ...d, provinceId: p.id })));
  const subs = districts.flatMap((d) => d.subs.map((s) => ({ ...s, districtId: d.id })));

  await prisma.$transaction([
    prisma.subDistrict.deleteMany(),
    prisma.district.deleteMany(),
    prisma.province.deleteMany(),
    prisma.province.createMany({ data: provinces.map((p) => ({ provinceId: p.id, nameTh: p.th, nameEn: p.en })) }),
    prisma.district.createMany({ data: districts.map((d) => ({ districtId: d.id, provinceId: d.provinceId, nameTh: d.th, nameEn: d.en })) }),
    prisma.subDistrict.createMany({ data: subs.map((s) => ({ subDistrictId: s.id, districtId: s.districtId, nameTh: s.th, nameEn: s.en, zipcode: s.zip })) }),
  ]);
  return { provinces: provinces.length, districts: districts.length, subDistricts: subs.length };
}

if (require.main === module) {
  const prisma = new PrismaClient();
  importThaiAddresses(prisma)
    .then((counts) => console.log('Imported Thai addresses:', counts))
    .catch((err) => { console.error(err); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
}

import prisma from '../database/PrismaClient';

// Address lists for the pickers. Laos: province → district (village typed in).
// Thailand: province → district → sub-district, which carries the zipcode.
class AddressRepository {
  /** All of Laos in one go (18 provinces, 148 districts), districts nested. */
  laoProvinces() {
    return prisma.laoProvince.findMany({
      orderBy: { provinceId: 'asc' },
      include: { districts: { orderBy: { districtId: 'asc' } } },
    });
  }

  provinces() {
    return prisma.province.findMany({ orderBy: { nameTh: 'asc' } });
  }

  districts(provinceId: number) {
    return prisma.district.findMany({ where: { provinceId }, orderBy: { nameTh: 'asc' } });
  }

  subDistricts(districtId: number) {
    return prisma.subDistrict.findMany({ where: { districtId }, orderBy: { nameTh: 'asc' } });
  }

  count() {
    return prisma.province.count();
  }
}

export default new AddressRepository();

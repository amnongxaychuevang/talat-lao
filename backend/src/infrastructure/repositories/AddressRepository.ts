import prisma from '../database/PrismaClient';

// Thai address lists for the province → district → sub-district pickers.
class AddressRepository {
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

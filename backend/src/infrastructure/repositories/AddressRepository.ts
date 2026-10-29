import prisma from '../database/PrismaClient';

// The Lao address lists for the province → district pickers (the village is typed in).
class AddressRepository {
  /** All of Laos in one go (18 provinces, 148 districts), districts nested. */
  provinces() {
    return prisma.province.findMany({
      orderBy: { provinceId: 'asc' },
      include: { districts: { orderBy: { districtId: 'asc' } } },
    });
  }
}

export default new AddressRepository();

import prisma from '../database/PrismaClient';

export interface BannerInput {
  title?: string | null;
  titleEn?: string | null;
  linkUrl?: string | null;
  sortOrder?: number;
  isActive?: boolean;
  startsAt?: Date | null;
  endsAt?: Date | null;
}

class BannerRepository {
  list() {
    return prisma.banner.findMany({ orderBy: [{ sortOrder: 'asc' }, { bannerId: 'asc' }] });
  }

  find(bannerId: number) {
    return prisma.banner.findUnique({ where: { bannerId } });
  }

  create(imageUrl: string, data: BannerInput) {
    return prisma.banner.create({ data: { imageUrl, ...data } });
  }

  update(bannerId: number, data: BannerInput & { imageUrl?: string }) {
    return prisma.banner.update({ where: { bannerId }, data });
  }

  remove(bannerId: number) {
    return prisma.banner.delete({ where: { bannerId } });
  }
}

export default new BannerRepository();

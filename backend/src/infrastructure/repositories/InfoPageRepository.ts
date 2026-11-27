import prisma from '../database/PrismaClient';

export interface InfoPageInput {
  title: string;
  titleEn?: string | null;
  body: string;
  bodyEn?: string | null;
  isPublished: boolean;
}

class InfoPageRepository {
  list() {
    return prisma.infoPage.findMany();
  }

  find(slug: string) {
    return prisma.infoPage.findUnique({ where: { slug } });
  }

  save(slug: string, data: InfoPageInput, userId: number) {
    const row = { ...data, updatedBy: userId };
    return prisma.infoPage.upsert({ where: { slug }, update: row, create: { slug, ...row } });
  }
}

export default new InfoPageRepository();

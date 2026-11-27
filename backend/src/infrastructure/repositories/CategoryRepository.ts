import prisma from '../database/PrismaClient';

class CategoryRepository {
  list(includeInactive = false, shopId?: number) {
    return prisma.category.findMany({
      where: { ...(includeInactive ? {} : { isActive: true }), ...(shopId ? { shopId } : {}) },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: { _count: { select: { products: true } } },
    });
  }

  findById(categoryId: number) {
    return prisma.category.findUnique({ where: { categoryId } });
  }

  create(data: { name: string; nameEn?: string | null; sortOrder?: number; isActive?: boolean; shopId?: number }) {
    return prisma.category.create({ data });
  }

  update(categoryId: number, data: Partial<{ name: string; nameEn: string | null; sortOrder: number; isActive: boolean }>) {
    return prisma.category.update({ where: { categoryId }, data });
  }

  // Products in it fall back to "no category" (onDelete: SetNull).
  delete(categoryId: number) {
    return prisma.category.delete({ where: { categoryId } });
  }
}

export default new CategoryRepository();

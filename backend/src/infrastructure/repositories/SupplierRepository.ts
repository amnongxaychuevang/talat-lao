import prisma from '../database/PrismaClient';

export interface SupplierInput {
  shopId?: number;
  name?: string;
  contactName?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  note?: string | null;
  isActive?: boolean;
}

class SupplierRepository {
  async list({ search = '', includeInactive = false, shopId }: { search?: string; includeInactive?: boolean; shopId?: number } = {}) {
    const rows = await prisma.supplier.findMany({
      where: {
        ...(shopId ? { shopId } : {}),
        ...(includeInactive ? {} : { isActive: true }),
        ...(search ? { OR: [{ name: { contains: search } }, { phone: { contains: search } }, { contactName: { contains: search } }] } : {}),
      },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      include: { _count: { select: { purchaseOrders: true, stockImports: true } } },
    });
    return rows;
  }

  find(supplierId: number) {
    return prisma.supplier.findUnique({ where: { supplierId } });
  }

  create(data: SupplierInput & { name: string; shopId: number }) {
    return prisma.supplier.create({ data });
  }

  update(supplierId: number, data: SupplierInput) {
    return prisma.supplier.update({ where: { supplierId }, data });
  }
}

export default new SupplierRepository();

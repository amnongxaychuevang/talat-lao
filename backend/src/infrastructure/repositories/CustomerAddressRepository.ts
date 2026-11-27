import prisma from '../database/PrismaClient';

export interface CustomerAddressInput {
  label: string;
  recipientName: string;
  phone: string;
  detail?: string | null;
  village?: string | null;
  district: string;
  province: string;
}

class CustomerAddressRepository {
  list(userId: number) {
    return prisma.customerAddress.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } });
  }

  count(userId: number) {
    return prisma.customerAddress.count({ where: { userId } });
  }

  create(userId: number, data: CustomerAddressInput) {
    return prisma.customerAddress.create({ data: { ...data, userId } });
  }

  /** Only the owner's own address; null when it is not theirs. */
  async update(userId: number, addressId: number, data: CustomerAddressInput) {
    const { count } = await prisma.customerAddress.updateMany({ where: { addressId, userId }, data });
    return count ? prisma.customerAddress.findUnique({ where: { addressId } }) : null;
  }

  async remove(userId: number, addressId: number) {
    const { count } = await prisma.customerAddress.deleteMany({ where: { addressId, userId } });
    return count > 0;
  }
}

export default new CustomerAddressRepository();

import prisma from '../database/PrismaClient';
import { PAID_STATUSES } from '../../domain/orderRules';
import { ROLES } from '../../domain/roles';

const STAFF_ROLE_LIST = [ROLES.admin, ROLES.employee, ROLES.packTeam];

// Fields safe to send to the browser (never the password hash).
const publicUser = {
  userId: true, username: true, role: true, isActive: true, fullName: true, phone: true,
  addressDetail: true, province: true, district: true, subDistrict: true, zipcode: true,
  lastLogin: true, createdAt: true,
} as const;

export interface ProfileInput {
  fullName?: string;
  phone?: string;
  addressDetail?: string;
  province?: string;
  district?: string;
  subDistrict?: string;
  zipcode?: string;
}

class UserRepository {
  findById(userId: number) {
    return prisma.user.findUnique({ where: { userId } });
  }

  findPublicById(userId: number) {
    return prisma.user.findUnique({ where: { userId }, select: publicUser });
  }

  findByUsername(username: string) {
    return prisma.user.findUnique({ where: { username } });
  }

  create(data: { username: string; passwordHash: string; role: any } & ProfileInput) {
    return prisma.user.create({ data, select: publicUser });
  }

  update(userId: number, data: Partial<{ username: string; passwordHash: string; role: any; isActive: boolean; lastLogin: Date }> & ProfileInput) {
    return prisma.user.update({ where: { userId }, data, select: publicUser });
  }

  // ─── Staff accounts ──────────────────────────────────────
  listStaff() {
    return prisma.user.findMany({
      where: { role: { in: STAFF_ROLE_LIST as any } },
      orderBy: [{ role: 'asc' }, { username: 'asc' }],
      select: publicUser,
    });
  }

  // ─── Customers ───────────────────────────────────────────
  // Paid orders only, so unpaid or cancelled bills do not inflate the ranking.
  private async purchaseStats(customerIds?: number[]) {
    const rows = await prisma.order.groupBy({
      by: ['customerId'],
      where: {
        customerId: customerIds ? { in: customerIds } : { not: null },
        status: { in: PAID_STATUSES as any },
      },
      _count: { _all: true },
      _sum: { totalAmount: true },
      _max: { createdAt: true },
    });
    return new Map(rows.map((r) => [r.customerId as number, {
      totalOrders: r._count._all,
      totalSpent: Number(r._sum.totalAmount || 0),
      lastOrderAt: r._max.createdAt,
    }]));
  }

  // Sorted by total purchase, highest first.
  async listCustomers({ search = '', isActive, page = 1, limit = 20 }: { search?: string; isActive?: boolean; page?: number; limit?: number } = {}) {
    const where: any = { role: ROLES.customer };
    if (isActive !== undefined) where.isActive = isActive;
    if (search) {
      where.OR = [
        { username: { contains: search } },
        { fullName: { contains: search } },
        { phone: { contains: search } },
      ];
    }

    const [customers, stats] = await Promise.all([
      prisma.user.findMany({ where, select: publicUser }),
      this.purchaseStats(),
    ]);
    const empty = { totalOrders: 0, totalSpent: 0, lastOrderAt: null };
    const ranked = customers
      .map((c) => ({ ...c, ...(stats.get(c.userId) || empty) }))
      .sort((a, b) => b.totalSpent - a.totalSpent || a.username.localeCompare(b.username));

    const total = ranked.length;
    return { customers: ranked.slice((page - 1) * limit, page * limit), total, page, limit };
  }

  async getCustomer(userId: number) {
    const customer = await prisma.user.findFirst({ where: { userId, role: ROLES.customer }, select: publicUser });
    if (!customer) return null;
    const stats = (await this.purchaseStats([userId])).get(userId);
    return { ...customer, totalOrders: stats?.totalOrders ?? 0, totalSpent: stats?.totalSpent ?? 0, lastOrderAt: stats?.lastOrderAt ?? null };
  }

  // Orders keep their own name/phone/address copy, so they survive (customer link becomes empty).
  deleteCustomer(userId: number) {
    return prisma.user.delete({ where: { userId } });
  }
}

export default new UserRepository();

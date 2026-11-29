import { Prisma } from '@prisma/client';
import prisma from '../database/PrismaClient';
import { PAID_STATUSES } from '../../domain/orderRules';
import { ROLES } from '../../domain/roles';

const STAFF_ROLE_LIST = [ROLES.admin, ROLES.employee, ROLES.packTeam];

// Fields safe to send to the browser (never the password hash).
const publicUser = {
  userId: true, username: true, role: true, isActive: true, fullName: true, phone: true, email: true, employeeId: true,
  addressDetail: true, province: true, district: true, village: true,
  lastLogin: true, createdAt: true,
} as const;

// Customers as staff see them: also their percent off (a number, not Prisma's Decimal).
const customerUser = { ...publicUser, discountPercent: true } as const;
const withPercent = <T extends { discountPercent: unknown }>(c: T) => ({ ...c, discountPercent: c.discountPercent == null ? null : Number(c.discountPercent) || null });

import type { IUserRepository, ProfileInput } from '../../domain/interfaces/IUserRepository';

export type { ProfileInput };

class UserRepository implements IUserRepository {
  findById(userId: number) {
    return prisma.user.findUnique({ where: { userId } });
  }

  findPublicById(userId: number) {
    return prisma.user.findUnique({ where: { userId }, select: publicUser });
  }

  findByUsername(username: string) {
    return prisma.user.findUnique({ where: { username } });
  }

  findByEmail(email: string) {
    return prisma.user.findFirst({ where: { email } });
  }

  findByPhone(phone: string) {
    return prisma.user.findFirst({ where: { phone } });
  }

  findByGoogleId(googleId: string) {
    return prisma.user.findUnique({ where: { googleId } });
  }

  findByFacebookId(facebookId: string) {
    return prisma.user.findUnique({ where: { facebookId } });
  }

  create(data: { username: string; passwordHash: string; role: any; googleId?: string; facebookId?: string; email?: string; employeeId?: number | null } & ProfileInput) {
    return prisma.user.create({ data, select: publicUser });
  }

  update(userId: number, data: Partial<{ username: string; passwordHash: string; role: any; isActive: boolean; lastLogin: Date; discountPercent: number | null }> & ProfileInput) {
    return prisma.user.update({ where: { userId }, data, select: publicUser });
  }

  // ─── Staff & shop owner accounts ─────────────────────────
  async listStaff() {
    const rows = await prisma.user.findMany({
      where: {
        OR: [
          { role: { in: STAFF_ROLE_LIST as any } },
          { shopMemberships: { some: { isActive: true } } },
        ],
      },
      orderBy: [{ role: 'asc' }, { username: 'asc' }],
      select: {
        ...publicUser,
        shopMemberships: {
          where: { isActive: true },
          select: { role: true, shop: { select: { shopId: true, name: true } } },
          orderBy: { shopId: 'asc' },
        },
      },
    });
    return rows.map(({ shopMemberships, ...u }) => ({
      ...u,
      shops: shopMemberships.map((m) => ({ shopId: m.shop.shopId, name: m.shop.name, role: m.role })),
    }));
  }

  // ─── Customers ───────────────────────────────────────────
  // Paid orders only, so unpaid or cancelled bills do not inflate the ranking.
  private async purchaseStats(customerIds?: number[], shopId?: number) {
    const rows = await prisma.order.groupBy({
      by: ['customerId'],
      where: {
        customerId: customerIds ? { in: customerIds } : { not: null },
        status: { in: PAID_STATUSES as any },
        ...(shopId ? { shopId } : {}),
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
  async listCustomers({ search = '', isActive, shopId, page = 1, limit = 20 }: { search?: string; isActive?: boolean; shopId?: number; page?: number; limit?: number } = {}) {
    const where: any = { role: ROLES.customer };
    if (isActive !== undefined) where.isActive = isActive;
    if (shopId) where.orders = { some: { shopId } };
    if (search) {
      where.OR = [
        { username: { contains: search } },
        { fullName: { contains: search } },
        { phone: { contains: search } },
      ];
    }

    const [customers, stats] = await Promise.all([
      prisma.user.findMany({ where, select: customerUser }),
      this.purchaseStats(undefined, shopId),
    ]);
    const empty = { totalOrders: 0, totalSpent: 0, lastOrderAt: null };
    const ranked = customers
      .map((c) => ({ ...withPercent(c), ...(stats.get(c.userId) || empty) }))
      .sort((a, b) => b.totalSpent - a.totalSpent || a.username.localeCompare(b.username));

    const total = ranked.length;
    return { customers: ranked.slice((page - 1) * limit, page * limit), total, page, limit };
  }

  async getCustomer(userId: number, shopId?: number) {
    const customer = await prisma.user.findFirst({
      where: { userId, role: ROLES.customer, ...(shopId ? { orders: { some: { shopId } } } : {}) },
      select: customerUser,
    });
    if (!customer) return null;
    const stats = (await this.purchaseStats([userId], shopId)).get(userId);
    return { ...withPercent(customer), totalOrders: stats?.totalOrders ?? 0, totalSpent: stats?.totalSpent ?? 0, lastOrderAt: stats?.lastOrderAt ?? null };
  }

  /**
   * A customer closes their account: personal details and everything only they use are removed; bills,
   * reviews and chats stay with the shops under the closed name (bills keep their own delivery copy).
   */
  closeAccount(userId: number, username: string, passwordHash: string) {
    return prisma.$transaction([
      prisma.refreshToken.deleteMany({ where: { userId } }),
      prisma.pushSubscription.deleteMany({ where: { userId } }),
      prisma.wishlistItem.deleteMany({ where: { userId } }),
      prisma.customerAddress.deleteMany({ where: { userId } }),
      prisma.stockAlert.deleteMany({ where: { userId } }),
      prisma.cartSnapshot.deleteMany({ where: { userId } }),
      prisma.customerPrice.deleteMany({ where: { customerId: userId } }),
      prisma.loginEvent.deleteMany({ where: { userId } }),
      prisma.shopFollow.deleteMany({ where: { userId } }),
      prisma.user.update({
        where: { userId },
        data: {
          username, passwordHash, isActive: false, googleId: null, facebookId: null, email: null, fullName: null, phone: null,
          addressDetail: null, province: null, district: null, village: null, discountPercent: null,
          totpSecret: null, totpEnabledAt: null, totpLastStep: null, totpRecoveryCodes: Prisma.DbNull,
        },
      }),
    ]);
  }

  // Orders keep their own name/phone/address copy, so they survive (customer link becomes empty).
  deleteCustomer(userId: number) {
    return prisma.user.delete({ where: { userId } });
  }
}

export default new UserRepository();

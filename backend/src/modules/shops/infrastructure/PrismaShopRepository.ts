import { daysLeft, planState } from '../../../domain/shopPlans';
import prisma from '../../../infrastructure/database/PrismaClient';
import { PAID_STATUSES } from '../../../domain/orderRules';
import { round2 } from '../../../domain/money';
import { fail, notFound } from '../../../domain/errors';
import type { CreateShopInput, IShopRepository, ShopAdminSummary, ShopEntity, ShopMemberView, UpdateShopInput } from '../domain/IShopRepository';

const shopSelect = {
  shopId: true,
  name: true,
  nameEn: true,
  slug: true,
  phone: true,
  email: true,
  logoUrl: true,
  coverUrl: true,
  province: true,
  district: true,
  village: true,
  houseNo: true,
  locationUrl: true,
  shippingCouriers: true,
  openingHours: true,
  payoutAccount: true,
  commissionRate: true,
  isActive: true,
  planEndsAt: true,
  taxId: true,
  vatRegistered: true,
  createdAt: true,
} as const;

const mapShop = (row: {
  shopId: number;
  name: string;
  nameEn: string | null;
  slug: string;
  phone: string | null;
  email: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
  province: string | null;
  district: string | null;
  village: string | null;
  houseNo: string | null;
  locationUrl: string | null;
  shippingCouriers: unknown;
  openingHours: unknown;
  payoutAccount: unknown;
  commissionRate: unknown;
  isActive: boolean;
  planEndsAt: Date | null;
  taxId: string | null;
  vatRegistered: boolean;
  createdAt: Date;
}): ShopEntity => ({
  ...row,
  commissionRate: Number(row.commissionRate ?? 0),
  planState: planState(row.planEndsAt),
  planDaysLeft: daysLeft(row.planEndsAt),
});

export class PrismaShopRepository implements IShopRepository {
  async list(includeInactive = false) {
    const rows = await prisma.shop.findMany({
      // The public list: shops open for sale (approved and inside their plan).
      where: { deletedAt: null, ...(includeInactive ? {} : { isActive: true, planEndsAt: { gt: new Date() } }) },
      orderBy: [{ shopId: 'asc' }],
      select: shopSelect,
    });
    return rows.map(mapShop);
  }

  async findBySlug(slug: string) {
    const row = await prisma.shop.findFirst({ where: { slug, deletedAt: null }, select: shopSelect });
    return row ? mapShop(row) : null;
  }

  async findById(shopId: number) {
    const row = await prisma.shop.findFirst({ where: { shopId, deletedAt: null }, select: shopSelect });
    return row ? mapShop(row) : null;
  }

  async listForUser(userId: number) {
    const rows = await prisma.shopMember.findMany({
      where: { userId, isActive: true, shop: { deletedAt: null, isActive: true } },
      select: { role: true, shop: { select: shopSelect } },
      orderBy: { shopId: 'asc' },
    });
    return rows.map((r) => ({ ...mapShop(r.shop), memberRole: r.role }));
  }

  /** Shops this user owns that are not open yet (waiting for approval), with their identity check. */
  async listPendingOwned(userId: number) {
    const rows = await prisma.shopMember.findMany({
      where: { userId, role: 'owner', isActive: true, shop: { deletedAt: null, isActive: false } },
      select: { shop: { select: { ...shopSelect, kyc: { select: { status: true, rejectReason: true } } } } },
      orderBy: { shopId: 'asc' },
    });
    return rows.map(({ shop: { kyc, ...shop } }) => ({ ...mapShop(shop as any), kycStatus: kyc?.status ?? null, kycRejectReason: kyc?.rejectReason ?? null }));
  }

  async create(input: CreateShopInput) {
    const row = await prisma.shop.create({
      data: {
        name: input.name,
        nameEn: input.nameEn ?? null,
        slug: input.slug,
        phone: input.phone ?? null,
        email: input.email ?? null,
        logoUrl: input.logoUrl ?? null,
        coverUrl: input.coverUrl ?? null,
        province: input.province ?? null,
        district: input.district ?? null,
        village: input.village ?? null,
        houseNo: input.houseNo ?? null,
        locationUrl: input.locationUrl ?? null,
        shippingCouriers: (input.shippingCouriers ?? undefined) as any,
        openingHours: (input.openingHours ?? undefined) as any,
        payoutAccount: (input.payoutAccount ?? undefined) as any,
        commissionRate: input.commissionRate ?? 0,
        isActive: input.isActive ?? true,
        ...(input.ownerUserId
          ? { members: { create: { userId: input.ownerUserId, role: 'owner' } } }
          : {}),
      },
      select: shopSelect,
    });
    return mapShop(row);
  }

  async update(shopId: number, data: UpdateShopInput) {
    const row = await prisma.shop.update({ where: { shopId }, data: data as any, select: shopSelect });
    return mapShop(row);
  }

  async listWithStats(includeInactive = true): Promise<ShopAdminSummary[]> {
    const shops = await this.list(includeInactive);
    const [orderAgg, memberCounts] = await Promise.all([
      prisma.order.groupBy({
        by: ['shopId'],
        where: { status: { in: PAID_STATUSES as any } },
        _count: { _all: true },
        _sum: { subtotal: true, discount: true },
      }),
      prisma.shopMember.groupBy({
        by: ['shopId'],
        where: { isActive: true },
        _count: { _all: true },
      }),
    ]);
    const statsByShop = new Map(
      orderAgg.map((o) => [
        o.shopId as number,
        {
          orderCount: o._count._all,
          grossSales: round2(Number(o._sum.subtotal ?? 0) - Number(o._sum.discount ?? 0)),
        },
      ]),
    );
    const membersByShop = new Map(memberCounts.map((m) => [m.shopId, m._count._all]));
    return shops.map((s) => {
      const st = statsByShop.get(s.shopId) ?? { orderCount: 0, grossSales: 0 };
      return {
        ...s,
        orderCount: st.orderCount,
        grossSales: st.grossSales,
        commissionAmount: round2((st.grossSales * s.commissionRate) / 100),
        memberCount: membersByShop.get(s.shopId) ?? 0,
      };
    });
  }

  async listMembers(shopId: number): Promise<ShopMemberView[]> {
    const rows = await prisma.shopMember.findMany({
      where: { shopId, isActive: true },
      orderBy: [{ role: 'asc' }, { memberId: 'asc' }],
      include: { user: { select: { userId: true, username: true, fullName: true, phone: true } } },
    });
    return rows.map((r) => ({
      memberId: r.memberId,
      shopId: r.shopId,
      userId: r.userId,
      username: r.user.username,
      fullName: r.user.fullName,
      phone: r.user.phone,
      role: r.role,
      isActive: r.isActive,
      createdAt: r.createdAt,
    }));
  }

  async addMemberByUsername(shopId: number, username: string, role: 'owner' | 'manager' | 'staff' | 'pack_team'): Promise<ShopMemberView> {
    const user = await prisma.user.findUnique({
      where: { username: username.trim() },
      select: { userId: true, username: true, fullName: true, phone: true, isActive: true },
    });
    if (!user || !user.isActive) throw notFound('User not found or inactive');
    const row = await prisma.shopMember.upsert({
      where: { shopId_userId: { shopId, userId: user.userId } },
      update: { role, isActive: true },
      create: { shopId, userId: user.userId, role, isActive: true },
      include: { user: { select: { userId: true, username: true, fullName: true, phone: true } } },
    });
    return {
      memberId: row.memberId,
      shopId: row.shopId,
      userId: row.userId,
      username: row.user.username,
      fullName: row.user.fullName,
      phone: row.user.phone,
      role: row.role,
      isActive: row.isActive,
      createdAt: row.createdAt,
    };
  }

  async removeMember(shopId: number, userId: number): Promise<void> {
    const existing = await prisma.shopMember.findUnique({ where: { shopId_userId: { shopId, userId } } });
    if (!existing || !existing.isActive) throw notFound('Member not found');
    if (existing.role === 'owner') {
      const owners = await prisma.shopMember.count({ where: { shopId, role: 'owner', isActive: true } });
      if (owners <= 1) throw fail('Cannot remove the last owner of a shop', 409);
    }
    await prisma.shopMember.update({ where: { memberId: existing.memberId }, data: { isActive: false } });
  }
}

export default new PrismaShopRepository();

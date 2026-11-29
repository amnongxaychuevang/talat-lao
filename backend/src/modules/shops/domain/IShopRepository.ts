export interface ShopEntity {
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
  commissionRate: number;
  isActive: boolean;
  /** End of the trial or paid package (see domain/shopPlans). */
  planEndsAt: Date | null;
  planState: 'active' | 'expiring' | 'expired' | 'none';
  planDaysLeft: number;
  /** For invoices: taxpayer number, and whether prices include VAT. */
  taxId: string | null;
  vatRegistered: boolean;
  createdAt: Date;
}

export interface CreateShopInput {
  name: string;
  nameEn?: string | null;
  slug: string;
  phone?: string | null;
  email?: string | null;
  logoUrl?: string | null;
  coverUrl?: string | null;
  province?: string | null;
  district?: string | null;
  village?: string | null;
  houseNo?: string | null;
  locationUrl?: string | null;
  shippingCouriers?: unknown;
  openingHours?: unknown;
  payoutAccount?: unknown;
  commissionRate?: number;
  isActive?: boolean;
  ownerUserId?: number;
}

export interface ShopAdminSummary extends ShopEntity {
  orderCount: number;
  grossSales: number;
  commissionAmount: number;
  memberCount: number;
}

export interface ShopMemberView {
  memberId: number;
  shopId: number;
  userId: number;
  username: string;
  fullName: string | null;
  phone: string | null;
  role: string;
  isActive: boolean;
  createdAt: Date;
}

export type UpdateShopInput = Partial<Omit<CreateShopInput, 'slug' | 'ownerUserId'>> & {
  isActive?: boolean;
  taxId?: string | null;
  vatRegistered?: boolean;
};

export interface IShopRepository {
  list(includeInactive?: boolean): Promise<ShopEntity[]>;
  listWithStats(includeInactive?: boolean): Promise<ShopAdminSummary[]>;
  findBySlug(slug: string): Promise<ShopEntity | null>;
  findById(shopId: number): Promise<ShopEntity | null>;
  listForUser(userId: number): Promise<Array<ShopEntity & { memberRole: string }>>;
  create(input: CreateShopInput): Promise<ShopEntity>;
  update(shopId: number, data: UpdateShopInput): Promise<ShopEntity>;
  listMembers(shopId: number): Promise<ShopMemberView[]>;
  addMemberByUsername(shopId: number, username: string, role: 'owner' | 'manager' | 'staff' | 'pack_team'): Promise<ShopMemberView>;
  removeMember(shopId: number, userId: number): Promise<void>;
}

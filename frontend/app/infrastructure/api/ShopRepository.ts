import type { KycStatus } from '../../domain/models/Trust';
import { useApiClient } from './apiClient';
import { API_ENDPOINTS, path } from './endpoints';
import type { ApiResponse } from './types';
import type { ShopMemberRole, ShopSummary } from '../../domain/models/User';
import { getErrorMessage } from '../../utils/errors';

export interface ShopOpeningHour {
  day: string;
  open: string;
  close: string;
  enabled: boolean;
}

export interface ShopPayoutAccount {
  bankName: string;
  accountName: string;
  accountNumber: string;
}

export interface RegisterShopInput {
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
  shippingCouriers?: {
    houngAloun?: string | null;
    flashExpress?: string | null;
  };
  openingHours?: ShopOpeningHour[];
  payoutAccount?: ShopPayoutAccount | null;
}

export type UpdateShopInput = Partial<Omit<RegisterShopInput, 'slug'>> & {
  commissionRate?: number;
  isActive?: boolean;
  /** Invoices: taxpayer number and whether prices include VAT. */
  taxId?: string | null;
  vatRegistered?: boolean;
};

export interface ShopAdminSummary extends Omit<ShopSummary, 'memberRole'> {
  /** The owner identity check; null = not sent yet. */
  kycStatus?: KycStatus | null;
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
  role: ShopMemberRole;
  isActive: boolean;
  createdAt: string;
}

export const shopRepository = {
  async list(): Promise<ShopSummary[]> {
    const res = await useApiClient()<ApiResponse<{ shops: ShopSummary[] }>>(API_ENDPOINTS.shops.list);
    return res.data.shops;
  },

  async mine(): Promise<ShopSummary[]> {
    const res = await useApiClient()<ApiResponse<{ shops: ShopSummary[] }>>(API_ENDPOINTS.shops.mine);
    return res.data.shops;
  },

  async adminOverview(): Promise<ShopAdminSummary[]> {
    const res = await useApiClient()<ApiResponse<{ shops: ShopAdminSummary[] }>>(API_ENDPOINTS.shops.adminOverview);
    return res.data.shops;
  },

  async getBySlug(slug: string): Promise<ShopSummary> {
    const res = await useApiClient()<ApiResponse<{ shop: ShopSummary }>>(path(API_ENDPOINTS.shops.bySlug, { slug }));
    return res.data.shop;
  },

  async register(input: RegisterShopInput): Promise<ShopSummary> {
    try {
      const res = await useApiClient()<ApiResponse<{ shop: ShopSummary }>>(API_ENDPOINTS.shops.register, {
        method: 'POST',
        body: input,
      });
      return res.data.shop;
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Could not create shop'), { cause: error });
    }
  },

  async uploadImage(file: File): Promise<string> {
    try {
      const body = new FormData();
      body.append('image', file);
      const res = await useApiClient()<ApiResponse<{ url: string }>>(API_ENDPOINTS.shops.upload, {
        method: 'POST',
        body,
      });
      return res.data.url;
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Could not upload image'), { cause: error });
    }
  },

  async update(shopId: number, data: UpdateShopInput): Promise<ShopSummary> {
    try {
      const res = await useApiClient()<ApiResponse<{ shop: ShopSummary }>>(path(API_ENDPOINTS.shops.detail, { id: shopId }), {
        method: 'PUT',
        body: data,
      });
      return res.data.shop;
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Could not update shop'), { cause: error });
    }
  },

  async listMembers(shopId: number): Promise<ShopMemberView[]> {
    const res = await useApiClient()<ApiResponse<{ members: ShopMemberView[] }>>(path(API_ENDPOINTS.shops.members, { id: shopId }));
    return res.data.members;
  },

  async addMember(shopId: number, input: { username: string; role: ShopMemberRole }): Promise<ShopMemberView> {
    try {
      const res = await useApiClient()<ApiResponse<{ member: ShopMemberView }>>(path(API_ENDPOINTS.shops.members, { id: shopId }), {
        method: 'POST',
        body: input,
      });
      return res.data.member;
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Could not add member'), { cause: error });
    }
  },

  async removeMember(shopId: number, userId: number): Promise<void> {
    try {
      await useApiClient()(path(API_ENDPOINTS.shops.memberDetail, { id: shopId, userId }), { method: 'DELETE' });
    } catch (error) {
      throw new Error(getErrorMessage(error, 'Could not remove member'), { cause: error });
    }
  },
};

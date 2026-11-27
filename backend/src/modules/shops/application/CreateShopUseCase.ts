import { fail } from '../../../domain/errors';
import type { CreateShopInput, IShopRepository } from '../domain/IShopRepository';

export class CreateShopUseCase {
  constructor(private readonly shops: IShopRepository) {}

  async execute(input: CreateShopInput) {
    const slug = input.slug
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-|-$/g, '');
    if (!slug) throw fail('Invalid shop slug');
    if (await this.shops.findBySlug(slug)) throw fail('Shop slug already exists', 409);

    return this.shops.create({
      name: input.name.trim(),
      nameEn: input.nameEn?.trim() || null,
      slug,
      phone: input.phone?.trim() || null,
      email: input.email?.trim() || null,
      logoUrl: input.logoUrl?.trim() || null,
      coverUrl: input.coverUrl?.trim() || null,
      province: input.province?.trim() || null,
      district: input.district?.trim() || null,
      village: input.village?.trim() || null,
      houseNo: input.houseNo?.trim() || null,
      locationUrl: input.locationUrl?.trim() || null,
      shippingCouriers: input.shippingCouriers ?? undefined,
      openingHours: input.openingHours ?? undefined,
      payoutAccount: input.payoutAccount ?? undefined,
      commissionRate: input.commissionRate ?? 0,
      isActive: input.isActive ?? true,
      ownerUserId: input.ownerUserId,
    });
  }
}


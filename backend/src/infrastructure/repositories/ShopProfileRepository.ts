import prisma from '../database/PrismaClient';

export interface ShopProfileInput {
  name?: string | null;
  nameEn?: string | null;
  tagline?: string | null;
  taglineEn?: string | null;
  logoUrl?: string | null;
  email?: string | null;
  address?: string | null;
  addressEn?: string | null;
  openingHours?: string | null;
  openingHoursEn?: string | null;
  facebookUrl?: string | null;
  ga4Id?: string | null;
  metaPixelId?: string | null;
}

const PROFILE_ID = 1;
const EMPTY = {
  id: PROFILE_ID, name: null, nameEn: null, tagline: null, taglineEn: null, logoUrl: null, email: null,
  address: null, addressEn: null, openingHours: null, openingHoursEn: null, facebookUrl: null, ga4Id: null, metaPixelId: null, updatedAt: null,
};

// The shop's one profile row (missing until the admin first saves it).
class ShopProfileRepository {
  async get() {
    return (await prisma.shopProfile.findUnique({ where: { id: PROFILE_ID } })) ?? EMPTY;
  }

  save(data: ShopProfileInput) {
    return prisma.shopProfile.upsert({ where: { id: PROFILE_ID }, update: data, create: { id: PROFILE_ID, ...data } });
  }
}

export default new ShopProfileRepository();

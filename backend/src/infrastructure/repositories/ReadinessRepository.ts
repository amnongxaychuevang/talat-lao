import prisma from '../database/PrismaClient';
import { isEmailEnabled } from '../email/EmailSender';
import { pushPublicKey } from '../push/WebPush';
import type { ShopFacts } from '../../domain/readiness';

// Reads what the "ready to open?" checklist needs; the rules are in domain/readiness.ts.
class ReadinessRepository {
  async facts(): Promise<ShopFacts> {
    const [profile, payment, activeProducts, activeCouriers, pages] = await Promise.all([
      prisma.shopProfile.findUnique({ where: { id: 1 } }),
      prisma.paymentSetting.findUnique({ where: { id: 1 } }),
      prisma.product.count({ where: { isActive: true } }),
      prisma.shippingRate.count({ where: { isActive: true, courier: { not: 'pickup' } } }),
      prisma.infoPage.findMany({ where: { isPublished: true }, select: { slug: true } }),
    ]);
    const url = process.env.PUBLIC_URL || (process.env.CORS_ORIGIN || '').split(',')[0] || '';
    return {
      shopName: !!(profile?.name || profile?.nameEn),
      logo: !!profile?.logoUrl,
      contact: !!(profile?.address || profile?.email || profile?.facebookUrl),
      shopPhone: !!payment?.shopPhone,
      bankAccount: !!(payment?.accountNo || payment?.qrImageUrl),
      activeProducts,
      activeCouriers,
      publishedPages: pages.map((p) => p.slug),
      emailEnabled: isEmailEnabled(),
      pushEnabled: !!pushPublicKey(),
      googleEnabled: !!process.env.GOOGLE_CLIENT_ID,
      httpsUrl: url.trim().startsWith('https://'),
    };
  }
}

export default new ReadinessRepository();

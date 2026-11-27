import { Router } from 'express';
import prisma from '../database/PrismaClient';
import addressController from '../../interfaces/controllers/AddressController';
import seoController from '../../interfaces/controllers/SeoController';

// Bounded Context Module Routers (Modular Monolith)
import identityRoutes from '../../modules/identity/interfaces/identityRoutes';
import catalogRoutes from '../../modules/catalog/interfaces/catalogRoutes';
import orderRoutes from '../../modules/orders/interfaces/orderRoutes';
import inventoryRoutes from '../../modules/inventory/interfaces/inventoryRoutes';
import financeRoutes from '../../modules/finance/interfaces/financeRoutes';
import engagementRoutes from '../../modules/engagement/interfaces/engagementRoutes';
import shopRoutes from '../../modules/shops/interfaces/shopRoutes';
import facebookRoutes from '../../modules/facebook/interfaces/facebookRoutes';
import { registerOrderEventHandlers } from '../../modules/orders/application/registerOrderEventHandlers';

registerOrderEventHandlers();

const router = Router();

// Health, public Lao addresses, and sitemap
router.get('/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ success: true, data: { status: 'ok' } });
  } catch {
    res.status(503).json({ success: false, message: 'Database unavailable' });
  }
});
router.get('/provinces', addressController.provinces);
router.get('/seo/sitemap', seoController.sitemap);
router.get('/seo/catalog-feed', seoController.catalogFeed);
router.get('/seo/facebook-catalog', seoController.facebookCatalogJson);
router.get('/seo/facebook-catalog.xml', seoController.facebookCatalogXml);
router.get('/seo/google-merchant.xml', seoController.googleMerchantXml);
router.get('/feed/facebook-catalog.json', seoController.facebookCatalogJson);
router.get('/feed/facebook-catalog.xml', seoController.facebookCatalogXml);
router.get('/feed/google-merchant.xml', seoController.googleMerchantXml);

// Mount Bounded Contexts
router.use(shopRoutes);
router.use(facebookRoutes);
router.use(identityRoutes);
router.use(catalogRoutes);
router.use(orderRoutes);
router.use(inventoryRoutes);
router.use(financeRoutes);
router.use(engagementRoutes);

export default router;

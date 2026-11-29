import { Router } from 'express';
import {
  ADMIN,
  CUSTOMER,
  PLATFORM_ADMIN,
  PRODUCT_PHOTO_MAX_MB,
  SALES,
  guestOrderLimiter,
  optionalToken,
  uploadImage,
  validate,
  verifyToken,
} from '../../../shared/http/routeGuards';
import {
  cartSaveSchema,
  categoryCreateSchema,
  categoryUpdateSchema,
  productCreateSchema,
  productUpdateSchema,
  shippingRateUpdateSchema,
  stockAlertSchema,
} from '../../../interfaces/validators/schemas';
import categoryController from '../../../interfaces/controllers/CategoryController';
import productController from '../../../interfaces/controllers/ProductController';
import pricingController from '../../../interfaces/controllers/PricingController';
import reviewController from '../../../interfaces/controllers/ReviewController';
import exportController from '../../../interfaces/controllers/ExportController';

const catalogRoutes = Router();

// Categories (Platform Admin manages master marketplace categories; everyone can list them)
catalogRoutes.get('/categories', optionalToken, categoryController.list);
catalogRoutes.post('/categories', verifyToken, PLATFORM_ADMIN, validate(categoryCreateSchema), categoryController.create);
catalogRoutes.put('/categories/:id', verifyToken, PLATFORM_ADMIN, validate(categoryUpdateSchema), categoryController.update);
catalogRoutes.delete('/categories/:id', verifyToken, PLATFORM_ADMIN, categoryController.remove);

// Products, Cart & Wishlist
catalogRoutes.get('/products', optionalToken, productController.list);
catalogRoutes.get('/products/groups', optionalToken, productController.groups);
catalogRoutes.get('/products/best-sellers', optionalToken, productController.bestSellers);
catalogRoutes.get('/products/stock-summary', verifyToken, ADMIN, productController.stockSummary);
catalogRoutes.get('/products/brands', optionalToken, productController.brands);
catalogRoutes.get('/products/expiry', verifyToken, SALES, productController.expiry);
catalogRoutes.get('/products/expiry/export', verifyToken, ADMIN, exportController.expiry);
catalogRoutes.get('/products/lookup', verifyToken, SALES, productController.lookup);
catalogRoutes.get('/products/:id/stock-card', verifyToken, SALES, productController.stockCard);
catalogRoutes.get('/products/:id/stock-card/export', verifyToken, ADMIN, exportController.stockCard);
catalogRoutes.get('/products/:id', optionalToken, productController.get);
catalogRoutes.get('/products/:id/family', optionalToken, productController.family);
catalogRoutes.get('/products/:id/bought-together', optionalToken, productController.boughtTogether);
catalogRoutes.get('/products/:id/reviews', reviewController.forProduct);
catalogRoutes.post('/products/:id/stock-alert', guestOrderLimiter, optionalToken, validate(stockAlertSchema), productController.requestStockAlert);

catalogRoutes.get('/cart', verifyToken, CUSTOMER, productController.myCart);
catalogRoutes.put('/cart', verifyToken, CUSTOMER, validate(cartSaveSchema), productController.saveMyCart);
catalogRoutes.get('/wishlist', verifyToken, CUSTOMER, productController.wishlist);
catalogRoutes.put('/wishlist/:productId', verifyToken, CUSTOMER, productController.addToWishlist);
catalogRoutes.delete('/wishlist/:productId', verifyToken, CUSTOMER, productController.removeFromWishlist);

catalogRoutes.post('/products/:id/images', verifyToken, ADMIN, uploadImage('image', PRODUCT_PHOTO_MAX_MB), productController.addImage);
catalogRoutes.delete('/products/:id/images/:imageId', verifyToken, ADMIN, productController.removeImage);
catalogRoutes.post('/products', verifyToken, SALES, validate(productCreateSchema), productController.create);
catalogRoutes.put('/products/:id', verifyToken, SALES, validate(productUpdateSchema), productController.update);
catalogRoutes.post('/products/:id/image', verifyToken, ADMIN, uploadImage('image', PRODUCT_PHOTO_MAX_MB), productController.uploadImage);
catalogRoutes.delete('/products/:id', verifyToken, ADMIN, productController.remove);

// Shipping rates
catalogRoutes.get('/shipping-rates', optionalToken, pricingController.shippingRates);
catalogRoutes.get('/shipping-rates/quote', pricingController.shippingQuote);
catalogRoutes.put('/shipping-rates/:courier', verifyToken, PLATFORM_ADMIN, validate(shippingRateUpdateSchema), pricingController.updateShippingRate);

export default catalogRoutes;

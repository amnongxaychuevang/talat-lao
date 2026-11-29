import { z } from 'zod';
import { Router } from 'express';
import {
  ADMIN,
  CUSTOMER,
  PLATFORM_ADMIN,
  SALES,
  guestOrderLimiter,
  loginLimiter,
  optionalToken,
  validate,
  verifyToken,
} from '../../../shared/http/routeGuards';
import {
  accountStatusSchema,
  changePasswordSchema,
  customerAddressSchema,
  customerPriceSchema,
  customerUpdateSchema,
  employeeCreateSchema,
  employeeUpdateSchema,
  facebookSignInSchema,
  forgotPasswordSchema,
  googleSignInSchema,
  loginSchema,
  logoutSchema,
  profileUpdateSchema,
  refreshTokenSchema,
  registerSchema,
  resetPasswordSchema,
  staffCreateSchema,
  staffUpdateSchema,
} from '../../../interfaces/validators/schemas';
import authController from '../../../interfaces/controllers/AuthController';
import customerController from '../../../interfaces/controllers/CustomerController';
import customerAddressController from '../../../interfaces/controllers/CustomerAddressController';
import exportController from '../../../interfaces/controllers/ExportController';
import pricingController from '../../../interfaces/controllers/PricingController';
import employeeController from './EmployeeController';
import staffController from './StaffController';

const identityRoutes = Router();

// Auth
identityRoutes.post('/auth/login', loginLimiter, validate(loginSchema), authController.login);
identityRoutes.post('/auth/register', loginLimiter, validate(registerSchema), authController.register);
identityRoutes.post('/auth/google', loginLimiter, validate(googleSignInSchema), authController.google);
identityRoutes.post('/auth/facebook', loginLimiter, validate(facebookSignInSchema), authController.facebook);
identityRoutes.post('/auth/refresh', validate(refreshTokenSchema), authController.refresh);
identityRoutes.post('/auth/logout', verifyToken, validate(logoutSchema), authController.logout);
identityRoutes.post('/auth/forgot-password', loginLimiter, validate(forgotPasswordSchema), authController.forgotPassword);
identityRoutes.post('/auth/reset-password', loginLimiter, validate(resetPasswordSchema), authController.resetPassword);
identityRoutes.get('/auth/me', verifyToken, authController.me);
identityRoutes.put('/auth/me', verifyToken, validate(profileUpdateSchema), authController.updateMe);
identityRoutes.post('/auth/delete-account', verifyToken, loginLimiter, validate(z.object({ confirm: z.string().trim().min(1).max(60), password: z.string().max(200).optional() })), authController.deleteMe);
identityRoutes.post('/auth/change-password', verifyToken, validate(changePasswordSchema), authController.changePassword);

// Two-step sign-in, signed-in devices and sign-in history (any account)
const code = z.string().trim().min(6).max(20);
identityRoutes.post('/auth/2fa/verify', loginLimiter, validate(z.object({ challenge: z.string().min(10).max(2000), code })), authController.verifyTwoFactor);
identityRoutes.get('/auth/security', verifyToken, authController.security);
identityRoutes.delete('/auth/sessions/:sessionId', verifyToken, authController.revokeSession);
identityRoutes.post('/auth/sessions/revoke-others', verifyToken, authController.revokeOtherSessions);
identityRoutes.post('/auth/2fa/setup', verifyToken, authController.setupTwoFactor);
identityRoutes.post('/auth/2fa/enable', verifyToken, loginLimiter, validate(z.object({ code })), authController.enableTwoFactor);
identityRoutes.post('/auth/2fa/disable', verifyToken, loginLimiter, validate(z.object({ password: z.string().min(1).max(200), code })), authController.disableTwoFactor);
identityRoutes.post('/auth/2fa/recovery-codes', verifyToken, loginLimiter, validate(z.object({ code })), authController.regenerateRecoveryCodes);
// Platform admin
identityRoutes.post('/users/:id/2fa/reset', verifyToken, PLATFORM_ADMIN, authController.resetTwoFactor);
identityRoutes.get('/security/logins', verifyToken, PLATFORM_ADMIN, authController.loginEvents);

// Employees & Staff Accounts (Admin)
identityRoutes.get('/employees', verifyToken, ADMIN, employeeController.list);
identityRoutes.get('/employees/available', verifyToken, ADMIN, employeeController.listAvailable);
identityRoutes.post('/employees', verifyToken, ADMIN, validate(employeeCreateSchema), employeeController.create);
identityRoutes.put('/employees/:id', verifyToken, ADMIN, validate(employeeUpdateSchema), employeeController.update);

identityRoutes.get('/staff', verifyToken, PLATFORM_ADMIN, staffController.list);
identityRoutes.post('/staff', verifyToken, PLATFORM_ADMIN, validate(staffCreateSchema), staffController.create);
identityRoutes.put('/staff/:id', verifyToken, PLATFORM_ADMIN, validate(staffUpdateSchema), staffController.update);
identityRoutes.patch('/users/:id/status', verifyToken, PLATFORM_ADMIN, validate(accountStatusSchema), staffController.setStatus);

// Customers & Addresses
identityRoutes.get('/addresses', verifyToken, CUSTOMER, customerAddressController.list);
identityRoutes.post('/addresses', verifyToken, CUSTOMER, validate(customerAddressSchema), customerAddressController.create);
identityRoutes.put('/addresses/:id', verifyToken, CUSTOMER, validate(customerAddressSchema), customerAddressController.update);
identityRoutes.delete('/addresses/:id', verifyToken, CUSTOMER, customerAddressController.remove);

identityRoutes.get('/customers', verifyToken, SALES, customerController.list);
identityRoutes.get('/customers/export', verifyToken, ADMIN, exportController.customers);
identityRoutes.get('/customers/:id', verifyToken, SALES, customerController.get);
identityRoutes.put('/customers/:id', verifyToken, ADMIN, validate(customerUpdateSchema), customerController.update);
identityRoutes.patch('/customers/:id/status', verifyToken, PLATFORM_ADMIN, validate(accountStatusSchema), customerController.setStatus);
identityRoutes.delete('/customers/:id', verifyToken, PLATFORM_ADMIN, customerController.remove);

identityRoutes.get('/customers/:customerId/prices', verifyToken, SALES, pricingController.customerPrices);
identityRoutes.put('/customers/:customerId/prices/:productId', verifyToken, ADMIN, validate(customerPriceSchema), pricingController.setCustomerPrice);

// Keep guestOrderLimiter imported if needed for future auth-adjacent throttling
void guestOrderLimiter;
void optionalToken;

export default identityRoutes;

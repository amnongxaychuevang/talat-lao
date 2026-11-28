import { isSafeBannerLink } from "../../domain/banners";
import { isTrackingTemplate } from "../../domain/shipping";
import { z } from "zod";

const id = z.coerce.number().int().positive();
const money = z.coerce.number().min(0).max(99_999_999);
const qty = z.coerce.number().int().min(1).max(1_000_000);
const text = (max: number) => z.string().trim().max(max);
const courier = z.enum(["anousith", "hal", "mixay", "pickup"]);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD");
const phone = z.string().trim().min(9, "Phone number is too short").max(20).regex(/^[0-9+\-\s]+$/, "Invalid phone number");

// Province → district from the lists and the village; a house no. / landmark line is optional
// (the forms no longer ask for it, older saved addresses may still carry one).
const address = z.object({
  detail: text(500).optional(),
  village: text(100).optional(),
  district: text(100).min(1, "District is required"),
  province: text(100).min(1, "Province is required"),
});

// ─── Auth ───────────────────────────────────────────────
export const loginSchema = z.object({
  username: z.string().trim().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});
// "Sign in with Google": the ID token Google gave the browser.
export const googleSignInSchema = z.object({
  credential: z.string().min(20, "Google sign-in failed").max(4096),
});
export const facebookSignInSchema = z.object({
  accessToken: z.string().min(20, "Facebook sign-in failed").max(2048),
});
export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, "Refresh token is required"),
});
export const logoutSchema = z.object({
  refreshToken: z.string().min(1).optional(),
});

const username = z.string().trim().regex(/^[A-Za-z0-9_.-]{3,30}$/, "Username must be 3-30 letters, numbers, dot, dash or underscore");
const password = z.string().min(6, "Password must be at least 6 characters").max(100);

// No email: username, password, phone and an address picked from the lists.
export const registerSchema = z.object({
  identifier: z.string().trim().min(3, "Enter username, phone or email").max(255).optional(),
  username: username.optional(),
  password,
  fullName: text(150).optional(),
  email: z.string().trim().email("Invalid email").max(255).optional().or(z.literal("")),
  phone: phone.optional().or(z.literal("")),
  addressDetail: text(500).optional(),
  province: text(100).optional(),
  district: text(100).optional(),
  village: text(100).optional(),
}).refine((d) => Boolean(d.identifier || d.username), {
  message: "Username, phone number or email is required",
  path: ["identifier"],
});

export const profileUpdateSchema = z.object({
  fullName: text(150).optional(),
  email: z.string().trim().email("Invalid email").max(255).optional().or(z.literal("")),
  phone: phone.optional(),
  addressDetail: text(500).optional(),
  province: text(100).optional(),
  district: text(100).optional(),
  village: text(100).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: password,
});

export const forgotPasswordSchema = z.object({
  identifier: z.string().trim().min(1, "Username or email is required").max(255),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, "Reset token is required").max(2048),
  newPassword: password,
});

// ─── Staff accounts (admin) ─────────────────────────────
export const staffCreateSchema = z.object({
  username,
  password,
  role: z.enum(["admin", "employee", "pack_team", "customer"]),
  employeeId: z.number().int().positive().optional(),
  fullName: text(150).optional(),
  phone: phone.optional().or(z.literal("")),
});
export const employeeCreateSchema = z.object({
  fullName: text(150),
  fullNameEn: text(150).optional().nullable(),
  gender: text(20).optional().nullable(),
  phone: phone.optional().nullable().or(z.literal("")),
  email: z.string().trim().email("Invalid email").max(150).optional().nullable().or(z.literal("")),
  position: text(100).optional().nullable(),
  duty: text(255).optional().nullable(),
  baseSalary: z.coerce.number().min(0).max(999_999_999).optional().nullable(),
  hiredAt: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").optional().nullable().or(z.literal("")),
  idCardNo: text(60).optional().nullable(),
  bankAccount: text(150).optional().nullable(),
  province: text(100).optional().nullable(),
  district: text(100).optional().nullable(),
  village: text(100).optional().nullable(),
  address: text(255).optional().nullable(),
});
export const employeeUpdateSchema = employeeCreateSchema.partial().extend({
  isActive: z.boolean().optional(),
});
export const staffUpdateSchema = z.object({
  role: z.enum(["admin", "employee", "pack_team", "customer"]).optional(),
  password: password.optional(),
  fullName: text(150).optional(),
  phone: phone.optional().or(z.literal("")),
});
export const accountStatusSchema = z.object({
  isActive: z.boolean(),
});

// ─── Customers (staff) ──────────────────────────────────
export const customerUpdateSchema = profileUpdateSchema.extend({
  password: password.optional(),
  // Regular customer: percent off everything (0 or null = none). Staff only, never the customer's own profile.
  discountPercent: z.coerce.number().min(0).max(99).nullable().optional(),
});

export const customerPriceSchema = z.object({
  tiers: z.array(z.object({ minQty: qty, price: money })).max(20),
});

// ─── Catalogue ──────────────────────────────────────────
export const categoryCreateSchema = z.object({
  name: text(100).min(1, "Name is required"),
  nameEn: text(100).nullable().optional(),
  sortOrder: z.coerce.number().int().optional(),
  isActive: z.boolean().optional(),
});
export const categoryUpdateSchema = categoryCreateSchema.partial();

export const productCreateSchema = z.object({
  sku: text(60).optional().transform((v) => (v === undefined ? undefined : v?.trim() || undefined)),
  name: text(200).min(1, "Name is required"),
  nameEn: text(200).nullable().optional(),
  // Optional; empty clears it.
  brand: text(100).nullable().optional().transform((v) => (v === undefined ? undefined : v || null)),
  categoryId: id.nullable().optional(),
  color: text(50).optional(),
  colorEn: text(50).nullable().optional(),
  // Digits and letters only (what scanners send); empty clears it.
  barcode: z.union([
    z.string().trim().max(64).regex(/^[0-9A-Za-z-]+$/, "Barcode may hold only letters, digits and -"),
    z.literal(''),
    z.null(),
  ]).optional().transform((v) => (v === undefined ? undefined : v || null)),
  size: text(50).optional(),
  standardPrice: money,
  description: text(5000).nullable().optional(),
  descriptionEn: text(5000).nullable().optional(),
  costPrice: money.optional(), // admin only; ignored for employees
  stockQty: z.coerce.number().int().min(0).optional(), // admin only
  isActive: z.boolean().optional(),
  // Receiving bills then ask for an expiry date per line (domain/expiry.ts).
  tracksExpiry: z.boolean().optional(),
  mfgDate: z.union([z.null(), z.coerce.date(), z.literal('')]).optional().transform((v) => (v ? new Date(v) : null)),
  expiryDate: z.union([z.null(), z.coerce.date(), z.literal('')]).optional().transform((v) => (v ? new Date(v) : null)),
  // Promotion (admin only): null clears it. The rules (cheaper, ends after it starts) are in domain/pricing.
  promoPrice: money.nullable().optional(),
  promoStartsAt: z.union([z.null(), z.coerce.date()]).optional(),
  promoEndsAt: z.union([z.null(), z.coerce.date()]).optional(),
});
export const productUpdateSchema = productCreateSchema.partial();

export const shippingRateUpdateSchema = z.object({
  label: text(60).min(1).optional(),
  baseFee: money.optional(),
  extraPerItem: money.optional(),
  originBranch: text(150).nullable().optional(),
  codEnabled: z.boolean().optional(),
  codFee: money.optional(),
  trackingUrl: z.union([
    z.string().trim().max(300).refine(isTrackingTemplate, "Tracking address must start with https:// and contain {no}"),
    z.literal("").transform(() => null),
    z.null(),
  ]).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.coerce.number().int().optional(),
});

// ─── Orders ─────────────────────────────────────────────
const cartLine = z.object({ productId: id, qty });

export const orderCreateSchema = z.object({
  items: z.array(cartLine).min(1, "Cart is empty").max(200),
  courier: courier.exclude(["pickup"]),
  recipientName: text(150).min(1, "Recipient name is required"),
  contactPhone: phone,
  address: address.optional(),
  shippingAddress: text(1000).optional(),
  destinationBranch: text(150).min(1, "Destination branch is required"),
  paymentMethod: z.enum(["transfer", "cod"]).optional(),
  usePoints: z.coerce.number().int().min(0).max(10_000_000).optional(),
  // Optional: order e-mails go here, in this language.
  contactEmail: z.union([z.string().trim().max(255).email("Invalid email"), z.literal("")]).optional(),
  lang: z.enum(["lo", "en"]).optional(),
  note: text(1000).optional(),
  couponCode: text(40).optional(),
}).refine((d) => !!d.address || !!d.shippingAddress, { message: "Shipping address is required", path: ["address"] });

export const posOrderCreateSchema = z.object({
  customerId: id.optional(),
  items: z.array(cartLine).min(1, "Cart is empty").max(200),
  courier: courier.optional(),
  recipientName: text(150).optional(),
  contactPhone: z.union([phone, z.literal("")]).optional(),
  address: address.optional(),
  shippingAddress: text(1000).optional(),
  destinationBranch: text(150).optional(),
  paymentMethod: z.enum(["transfer", "cod"]).optional(),
  discount: money.optional(),
  note: text(1000).optional(),
  staffNote: text(1000).optional(),
  paid: z.boolean().optional(),
});

export const billUpdateSchema = z.object({
  items: z.array(z.object({
    itemId: id.optional(),
    productId: id,
    qty,
    unitPrice: money.optional(),
    status: z.enum(["normal", "freebie", "claim", "other"]).optional(),
    note: text(255).optional(),
  })).min(1).max(200).optional(),
  discount: money.optional(),
  shippingCost: money.optional(),
  courier: courier.optional(),
  destinationBranch: text(150).optional(),
  staffNote: text(1000).optional(),
  recipientName: text(150).min(1).optional(),
  contactPhone: phone.optional(),
  shippingAddress: text(1000).optional(),
});

export const orderReturnSchema = z.object({
  lines: z.array(z.object({ itemId: id, qty: z.coerce.number().int().min(0), restock: z.boolean() })).min(1).max(200),
  refundAmount: money.optional(),
  note: text(255).optional(),
});

export const orderStatusSchema = z.object({
  status: z.enum(["pending_payment", "paid", "confirmed", "packed", "shipped", "pack_failed", "cancelled"]),
  trackingNo: text(60).optional(),
  // Cancelling a paid bill: the amount given back (default: all of it) and why.
  refundAmount: money.optional(),
  refundNote: text(255).optional(),
});

export const trackQuerySchema = z.object({
  orderNo: text(40).min(1),
  phone: text(30).min(1),
});

export const trackDeliveryUpdateSchema = z.object({
  orderNo: text(40).min(1),
  phone: text(30).min(1),
  courier,
  recipientName: text(150).min(1, "Recipient name is required"),
  contactPhone: z.union([phone, z.literal("")]).optional(),
  destinationBranch: text(150).optional(),
  shippingAddress: text(1000).min(1, "Shipping address is required"),
});

export const slipRejectSchema = z.object({
  reason: text(255).optional(),
});

// ─── Coupons ─────────────────────────────────────────────
const optionalDate = z.union([z.null(), z.coerce.date()]).optional();
export const couponCreateSchema = z.object({
  // Left empty, the server makes one up.
  code: text(40).optional(),
  type: z.enum(['percent', 'amount', 'free_shipping']),
  // Free shipping has no value of its own (0).
  value: z.coerce.number().min(0).max(99_999_999),
  maxDiscount: money.nullable().optional(),
  minSubtotal: money.optional(),
  startsAt: optionalDate,
  endsAt: optionalDate,
  maxUses: z.coerce.number().int().min(1).max(1_000_000).nullable().optional(),
  maxUsesPerCustomer: z.coerce.number().int().min(1).max(1000).nullable().optional(),
  firstOrderOnly: z.boolean().optional(),
  categoryId: id.nullable().optional(),
  isActive: z.boolean().optional(),
  note: text(255).nullable().optional(),
});
export const couponUpdateSchema = couponCreateSchema.partial();
export const couponCheckSchema = z.object({
  code: text(40).min(1),
  phone: text(30).optional(),
  items: z.array(cartLine).min(1).max(200),
});

// ─── Stock in ───────────────────────────────────────────
// Lot and expiry are kept only for products that track expiry (the use-case checks and drops them).
const importLine = z.object({
  productId: id,
  qty,
  costPerUnit: money.optional(),
  lotNo: text(60).nullable().optional(),
  expiryDate: isoDate.nullable().optional(),
});

export const stockImportCreateSchema = z.object({
  items: z.array(importLine).min(1).max(300),
  supplierId: id.nullable().optional(),
  note: text(1000).optional(),
  approveNow: z.boolean().optional(), // admin only
});
export const stockImportUpdateSchema = z.object({
  supplierId: id.nullable().optional(),
  items: z.array(importLine).min(1).max(300).optional(),
  note: text(1000).optional(),
});

export const stockAdjustmentCreateSchema = z.object({
  reason: z.enum(["damaged", "lost", "count_correction", "sample", "other"]),
  items: z.array(z.object({
    productId: id,
    qtyChange: z.coerce.number().int().min(-1_000_000).max(1_000_000).refine((n) => n !== 0, "Quantity change cannot be 0"),
  })).min(1).max(300),
  note: text(1000).optional(),
});

// ─── Money out ──────────────────────────────────────────
export const expenseCreateSchema = z.object({
  title: text(200).min(1, "Title is required"),
  amount: z.coerce.number().positive().max(99_999_999),
  category: z.enum(["salary", "electricity", "water", "supplies", "rent", "other"]).default("other"),
  note: text(1000).optional(),
});

export const cashAdjustmentSchema = z.object({
  type: z.enum(["opening", "deposit", "withdraw"]),
  amount: z.coerce.number().positive().max(9_999_999_999),
  note: text(255).optional(),
  occurredAt: z.coerce.date().optional(),
});

export const reportRangeQuerySchema = z.object({
  from: isoDate.optional(),
  to: isoDate.optional(),
});

// ─── Shop settings ──────────────────────────────────────
export const paymentSettingSchema = z.object({
  bankName: text(100).optional(),
  accountName: text(150).optional(),
  accountNo: text(50).optional(),
  instructions: text(1000).optional(),
  shopPhone: z.union([phone, z.literal('')]).optional(),
  // 0 = never cancel unpaid online bills; at most 30 days.
  unpaidCancelHours: z.coerce.number().int().min(0).max(720).optional(),
});

// The shop's name, logo and contact (all optional; empty clears).
const httpsUrl = z.string().trim().max(255).refine((v) => v === '' || /^https:\/\/[^\s]+$/i.test(v), "Link must start with https://");
export const shopProfileSchema = z.object({
  name: text(80).optional(),
  nameEn: text(80).optional(),
  tagline: text(150).optional(),
  taglineEn: text(150).optional(),
  email: z.union([z.string().trim().max(150).email("Invalid email"), z.literal('')]).optional(),
  address: text(500).optional(),
  addressEn: text(500).optional(),
  openingHours: text(150).optional(),
  openingHoursEn: text(150).optional(),
  facebookUrl: httpsUrl.optional(),
  ga4Id: z.union([z.string().trim().toUpperCase().regex(/^G-[A-Z0-9]{4,15}$/, "Google Analytics id looks like G-XXXXXXX"), z.literal('')]).optional(),
  metaPixelId: z.union([z.string().trim().regex(/^\d{6,20}$/, "Pixel id is a number"), z.literal('')]).optional(),
});

// An information page: plain text (shown as text, line breaks kept). A page with nothing written cannot go live.
export const infoPageSchema = z.object({
  title: text(120).min(1, "Title is required"),
  titleEn: text(120).optional(),
  body: z.string().max(20000).default(''),
  bodyEn: z.string().max(20000).optional(),
  isPublished: z.boolean().default(false),
}).refine((p) => !p.isPublished || p.body.trim().length > 0, { message: "Write the page before publishing it", path: ["body"] });

export const testEmailSchema = z.object({ to: z.string().trim().max(255).email("Invalid email") });

// A browser error report: bounded so nobody can fill the log with junk.
export const clientErrorSchema = z.object({
  message: z.string().trim().min(1).max(1000),
  stack: z.string().max(8000).optional(),
  path: z.string().max(500).optional(),
});
export const errorResolveSchema = z.object({ resolved: z.boolean().optional() });

export const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional(),
});
export const reviewHideSchema = z.object({ isHidden: z.boolean() });

export const customerAddressSchema = z.object({
  label: text(50).min(1, "Name this address"),
  recipientName: text(150).min(1, "Recipient name is required"),
  phone: phone,
  detail: text(500).optional(),
  village: text(100).optional(),
  district: text(100).min(1, "District is required"),
  province: text(100).min(1, "Province is required"),
});

export const stockAlertSchema = z.object({
  email: z.union([z.string().trim().max(255).email("Invalid email"), z.literal("")]).optional(),
  lang: z.enum(["lo", "en"]).optional(),
});

// Banner fields (sent with the picture as form fields, so everything arrives as text).
export const bannerSchema = z.object({
  title: z.string().trim().max(150).optional(),
  titleEn: z.string().trim().max(150).optional(),
  linkUrl: z.string().trim().max(500).refine((v) => v === '' || isSafeBannerLink(v), "Link must start with / (inside the shop) or https://").optional(),
  sortOrder: z.coerce.number().int().min(0).max(999).optional(),
  isActive: z.union([z.boolean(), z.enum(['true', 'false'])]).optional(),
  startsAt: z.union([z.literal(''), z.null(), z.coerce.date()]).optional(),
  endsAt: z.union([z.literal(''), z.null(), z.coerce.date()]).optional(),
});

export const loyaltyRulesSchema = z.object({
  enabled: z.boolean().optional(),
  kipPerPoint: z.coerce.number().int().min(1).max(100_000_000).optional(),
  pointValue: z.coerce.number().min(0).max(1_000_000).optional(),
  maxRedeemPercent: z.coerce.number().int().min(0).max(100).optional(),
});
export const loyaltyAdjustSchema = z.object({
  points: z.coerce.number().int().refine((n) => n !== 0, "Points cannot be 0").refine((n) => Math.abs(n) <= 1_000_000, "Too many points"),
  note: text(255).min(1, "Say why"),
});

export const cartSaveSchema = z.object({
  items: z.array(cartLine).max(200),
  lang: z.enum(["lo", "en"]).optional(),
});

export const supplierSchema = z.object({
  name: text(150).min(1, "Name is required"),
  contactName: text(150).optional(),
  phone: z.union([phone, z.literal('')]).optional(),
  email: z.union([z.string().trim().max(150).email("Invalid email"), z.literal('')]).optional(),
  address: text(500).optional(),
  note: text(500).optional(),
  isActive: z.boolean().optional(),
});
export const supplierUpdateSchema = supplierSchema.partial();
const poLine = z.object({ productId: id, qty, costPerUnit: money.optional() });
export const purchaseOrderSchema = z.object({
  supplierId: id,
  items: z.array(poLine).min(1).max(300),
  expectedAt: z.union([z.null(), z.coerce.date()]).optional(),
  note: text(1000).optional(),
});
export const purchaseOrderUpdateSchema = purchaseOrderSchema.partial();
export const purchaseOrderStatusSchema = z.object({ status: z.enum(['sent', 'cancelled']) });

// ─── Push notifications ─────────────────────────────────
// The server POSTs to the endpoint, so only the browsers' own push services are accepted
// (an address inside our network would turn this into a way to reach it).
const PUSH_HOSTS = ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'push.apple.com', 'notify.windows.com'];
const pushEndpoint = z.string().trim().max(500).url().refine((value) => {
  const url = new URL(value);
  return url.protocol === 'https:' && PUSH_HOSTS.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`));
}, 'Unknown push service');

export const pushSubscribeSchema = z.object({
  endpoint: pushEndpoint,
  keys: z.object({ p256dh: text(200).min(1), auth: text(100).min(1) }),
  lang: z.enum(['lo', 'en']).default('lo'),
  // A guest follows one bill, proved by its number and phone.
  orderNo: text(40).optional(),
  phone: text(30).optional(),
});

export const pushUnsubscribeSchema = z.object({
  endpoint: z.string().trim().max(500),
});

// ─── Live chat ──────────────────────────────────────────
export const chatSessionSchema = z.object({
  shopId: id.optional(),
  guestToken: text(64).optional(),
  guestName: text(150).optional(),
  guestPhone: z.union([phone, z.literal("")]).optional(),
});

export const chatCustomerMessageSchema = z.object({
  conversationId: id,
  guestToken: text(64).nullable().optional(),
  body: text(2000).min(1, "Message is required"),
});

export const chatReadSchema = z.object({
  conversationId: id,
  guestToken: text(64).nullable().optional(),
});

export const chatStaffMessageSchema = z.object({
  body: text(2000).min(1, "Message is required"),
});


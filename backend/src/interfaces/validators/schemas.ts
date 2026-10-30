import { z } from "zod";

const id = z.coerce.number().int().positive();
const money = z.coerce.number().min(0).max(99_999_999);
const qty = z.coerce.number().int().min(1).max(1_000_000);
const text = (max: number) => z.string().trim().max(max);
const courier = z.enum(["anousith", "hal", "mixay", "pickup"]);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD");
const phone = z.string().trim().min(9, "Phone number is too short").max(20).regex(/^[0-9+\-\s]+$/, "Invalid phone number");

const address = z.object({
  detail: text(500).min(1, "Address is required"),
  village: text(100).optional(),
  district: text(100).optional(),
  province: text(100).optional(),
});

// ─── Auth ───────────────────────────────────────────────
export const loginSchema = z.object({
  username: z.string().trim().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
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
  username,
  password,
  fullName: text(150).optional(),
  phone,
  addressDetail: text(500).min(1, "Address is required"),
  province: text(100).min(1, "Province is required"),
  district: text(100).min(1, "District is required"),
  village: text(100).optional(),
});

export const profileUpdateSchema = z.object({
  fullName: text(150).optional(),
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

// ─── Staff accounts (admin) ─────────────────────────────
export const staffCreateSchema = z.object({
  username,
  password,
  role: z.enum(["admin", "employee", "pack_team"]),
  fullName: text(150).optional(),
  phone: phone.optional(),
});
export const staffUpdateSchema = z.object({
  role: z.enum(["admin", "employee", "pack_team"]).optional(),
  password: password.optional(),
  fullName: text(150).optional(),
  phone: phone.optional(),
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
  sortOrder: z.coerce.number().int().optional(),
  isActive: z.boolean().optional(),
});
export const categoryUpdateSchema = categoryCreateSchema.partial();

export const productCreateSchema = z.object({
  sku: text(60).min(1, "SKU is required"),
  name: text(200).min(1, "Name is required"),
  categoryId: id.nullable().optional(),
  color: text(50).optional(),
  size: text(50).optional(),
  standardPrice: money,
  description: text(5000).nullable().optional(),
  costPrice: money.optional(), // admin only; ignored for employees
  stockQty: z.coerce.number().int().min(0).optional(), // admin only
  isActive: z.boolean().optional(),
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
  staffNote: text(1000).optional(),
  recipientName: text(150).min(1).optional(),
  contactPhone: phone.optional(),
  shippingAddress: text(1000).optional(),
});

export const orderStatusSchema = z.object({
  status: z.enum(["pending_payment", "paid", "confirmed", "packed", "shipped", "pack_failed", "cancelled"]),
  trackingNo: text(60).optional(),
});

export const trackQuerySchema = z.object({
  orderNo: text(40).min(1),
  phone: text(30).min(1),
});

export const slipRejectSchema = z.object({
  reason: text(255).optional(),
});

// ─── Coupons ─────────────────────────────────────────────
const optionalDate = z.union([z.null(), z.coerce.date()]).optional();
export const couponCreateSchema = z.object({
  // Left empty, the server makes one up.
  code: text(40).optional(),
  type: z.enum(['percent', 'amount']),
  value: z.coerce.number().positive().max(99_999_999),
  maxDiscount: money.nullable().optional(),
  minSubtotal: money.optional(),
  startsAt: optionalDate,
  endsAt: optionalDate,
  maxUses: z.coerce.number().int().min(1).max(1_000_000).nullable().optional(),
  isActive: z.boolean().optional(),
  note: text(255).nullable().optional(),
});
export const couponUpdateSchema = couponCreateSchema.partial();
export const couponCheckSchema = z.object({
  code: text(40).min(1),
  items: z.array(cartLine).min(1).max(200),
});

// ─── Stock in ───────────────────────────────────────────
export const stockImportCreateSchema = z.object({
  items: z.array(z.object({ productId: id, qty, costPerUnit: money.optional() })).min(1).max(300),
  note: text(1000).optional(),
  approveNow: z.boolean().optional(), // admin only
});
export const stockImportUpdateSchema = z.object({
  items: z.array(z.object({ productId: id, qty, costPerUnit: money.optional() })).min(1).max(300).optional(),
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
  promptPayId: z.union([z.string().trim().regex(/^[0-9-]{10,20}$/, "PromptPay must be a phone or ID number"), z.literal("")]).optional(),
  instructions: text(1000).optional(),
  shopPhone: z.union([phone, z.literal('')]).optional(),
  // 0 = never cancel unpaid online bills; at most 30 days.
  unpaidCancelHours: z.coerce.number().int().min(0).max(720).optional(),
});

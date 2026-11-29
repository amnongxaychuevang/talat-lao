export interface PaymentSetting {
  bankName: string | null;
  accountName: string | null;
  accountNo: string | null;
  qrImageUrl: string | null;
  instructions: string | null;
  /** The shop's WhatsApp number (forgot password, contact). */
  shopPhone: string | null;
  /** Unpaid online bills are cancelled this many hours after ordering; 0 = never. */
  unpaidCancelHours: number;
  updatedAt: string | null;
}

export type PaymentSettingInput = Partial<Omit<PaymentSetting, 'qrImageUrl' | 'updatedAt'>>;

/** True when there is anything to tell a customer about where to pay. */
export const hasPaymentDetails = (p: PaymentSetting | null) =>
  !!p && !!(p.accountNo || p.qrImageUrl);

/** The shop's own face: name, logo and contact (empty name = the built-in brand). */
export interface ShopProfile {
  name: string | null;
  nameEn: string | null;
  tagline: string | null;
  taglineEn: string | null;
  logoUrl: string | null;
  email: string | null;
  address: string | null;
  addressEn: string | null;
  openingHours: string | null;
  openingHoursEn: string | null;
  facebookUrl: string | null;
  /** Optional visitor statistics: Google Analytics 4 id ("G-…") and Meta Pixel id. */
  ga4Id?: string | null;
  metaPixelId?: string | null;
  /** From the payment settings: the shop's WhatsApp number. */
  shopPhone: string | null;
  updatedAt: string | null;
  /** Order e-mails go out (SMTP set on the server). */
  emailEnabled?: boolean;
}

export type ShopProfileInput = Partial<Omit<ShopProfile, 'logoUrl' | 'shopPhone' | 'updatedAt' | 'emailEnabled'>>;

/** The shop's information pages, in footer order (same set as the server). */
export const INFO_PAGES = ['about', 'contact', 'shipping', 'returns', 'privacy', 'terms', 'sellers'] as const;
export type InfoPageSlug = (typeof INFO_PAGES)[number];

/** Plain text, line breaks kept; shown to customers once published. */
export interface InfoPage {
  slug: InfoPageSlug;
  title: string;
  titleEn: string | null;
  body: string;
  bodyEn: string | null;
  isPublished: boolean;
  updatedAt: string | null;
}

export type InfoPageLink = Pick<InfoPage, 'slug' | 'title' | 'titleEn'>;
export type InfoPageInput = Pick<InfoPage, 'title' | 'titleEn' | 'body' | 'bodyEn' | 'isPublished'>;

/** One line of the "ready to open?" checklist (rules on the server: domain/readiness.ts). */
export interface ReadinessCheck {
  key: string;
  ok: boolean;
  level: 'required' | 'recommended';
}

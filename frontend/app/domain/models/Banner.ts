/** A picture across the top of the shop front (slider). Rules on the server: domain/banners.ts. */
export interface Banner {
  bannerId: number;
  imageUrl: string;
  title: string | null;
  titleEn: string | null;
  /** "/…" inside the shop, or an https page (opens in a new tab). */
  linkUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
}

/** Same check as the server: inside the shop or https. */
export const isSafeBannerLink = (url: string) => /^\/(?!\/)\S*$/.test(url) || /^https:\/\/\S+$/i.test(url);

/** "/uploads/banners/x.webp" → the phone-size copy beside it. */
export const bannerSmall = (url: string) => (url.endsWith('.webp') ? url.replace(/\.webp$/, '-sm.webp') : url);

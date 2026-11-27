// Shop front banners: which show now, and where a click may go.

export interface BannerWindow { isActive: boolean; startsAt?: Date | null; endsAt?: Date | null }

/** On, and inside its dates (either end may be open). */
export const isShowing = (b: BannerWindow, now = new Date()) =>
  b.isActive && (!b.startsAt || b.startsAt <= now) && (!b.endsAt || b.endsAt > now);

/** A link inside the shop ("/…", not "//…") or an https page; anything else is refused. */
export const isSafeBannerLink = (url: string) => /^\/(?!\/)[^\s]*$/.test(url) || /^https:\/\/[^\s]+$/i.test(url);

import { fail } from './errors';

// Report days follow the shop's clock (Thailand, UTC+7), not the server's or the database's (UTC).
export const SHOP_UTC_OFFSET_MINUTES = 7 * 60;
export const SHOP_UTC_OFFSET_SQL = '+07:00';

const YMD = /^\d{4}-\d{2}-\d{2}$/;

// "YYYY-MM-DD" of the shop's calendar at a given instant.
export const shopDayKey = (instant: Date, offsetMinutes = SHOP_UTC_OFFSET_MINUTES) =>
  new Date(instant.getTime() + offsetMinutes * 60000).toISOString().slice(0, 10);

// The instant the shop's day starts.
export const shopDayStart = (ymd: string, offsetMinutes = SHOP_UTC_OFFSET_MINUTES) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d) - offsetMinutes * 60000);
};

const addDays = (ymd: string, days: number) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
};

/** Both ends inclusive in shop days; default = first of this month to today. `to` of the result is exclusive. */
export const parseRange = (from?: unknown, to?: unknown, now = new Date()) => {
  const today = shopDayKey(now);
  const fromKey = typeof from === 'string' && YMD.test(from) ? from : `${today.slice(0, 7)}-01`;
  const toKey = typeof to === 'string' && YMD.test(to) ? to : today;
  if (toKey < fromKey) throw fail('End date must not be before start date');
  return { fromKey, toKey, from: shopDayStart(fromKey), to: shopDayStart(addDays(toKey, 1)) };
};

export const dayKeysBetween = (fromKey: string, toKey: string) => {
  const keys: string[] = [];
  for (let key = fromKey; key <= toKey; key = addDays(key, 1)) keys.push(key);
  return keys;
};

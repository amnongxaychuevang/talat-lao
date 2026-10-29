import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

// Every date and time is shown on the shop's clock, whatever the viewer's device zone.
const SHOP_TIME_ZONE = 'Asia/Bangkok';

type DateInput = string | number | Date | null | undefined;

const toDate = (value: DateInput) => {
  if (value === null || value === undefined || value === '') return null;
  // "YYYY-MM-DD" is a calendar date, not an instant: pin it to noon UTC so it lands on the same day.
  const date = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T12:00:00Z`)
    : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const DATE_LOCALES: Record<string, string> = { lo: 'lo-LA', en: 'en-GB' };

/** Locale-aware dates, numbers and money in Lao kip ("₭129,000"). */
export function useFormat() {
  const { locale } = useI18n();
  const dateLocale = computed(() => DATE_LOCALES[locale.value] ?? 'en-GB');

  const fmt = (value: DateInput, options: Intl.DateTimeFormatOptions) => {
    const date = toDate(value);
    return date ? new Intl.DateTimeFormat(dateLocale.value, { timeZone: SHOP_TIME_ZONE, ...options }).format(date) : '—';
  };

  const number = (value: number | string | null | undefined, maximumFractionDigits = 0, minimumFractionDigits = 0) => {
    if (value === null || value === undefined || value === '') return '—';
    const n = Number(value);
    return Number.isFinite(n) ? new Intl.NumberFormat('en-US', { maximumFractionDigits, minimumFractionDigits }).format(n) : '—';
  };

  return {
    date: (value: DateInput) => fmt(value, { dateStyle: 'medium' }),
    /** "29 Oct" — day and month only, for chart axes */
    shortDate: (value: DateInput) => fmt(value, { day: 'numeric', month: 'short' }),
    dateTime: (value: DateInput) => fmt(value, { dateStyle: 'medium', timeStyle: 'short' }),
    time: (value: DateInput) => fmt(value, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
    number,
    /** Lao kip: ₭129,000 / -₭45,500 (decimals only when there are some) */
    money: (value: number | string | null | undefined) => {
      if (number(value) === '—') return '—';
      const n = Number(value);
      return `${n < 0 ? '-' : ''}₭${number(Math.abs(n), 2, Number.isInteger(n) ? 0 : 2)}`;
    },
    percent: (value: number | null | undefined, digits = 1) =>
      value === null || value === undefined ? '—' : `${number(value, digits)}%`,
  };
}

/** Today's date on the shop clock, as YYYY-MM-DD. */
export function shopToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: SHOP_TIME_ZONE }).format(new Date());
}

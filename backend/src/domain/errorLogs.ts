// Error records: what to keep (no secrets, no customer details in addresses) and how to tell
// "the same error again" from a new one.

export type ErrorSource = 'server' | 'browser';

export interface ErrorReport {
  source: ErrorSource;
  message: string;
  stack?: string | null;
  path?: string | null;
}

const SECRET = /(password|passwd|token|secret|authorization|cookie|api[_-]?key)(["'\s:=]+)([^\s"',;&]+)/gi;

/** Passwords, tokens and keys never reach the log. */
export const scrub = (s: string) => s.replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/g, 'Bearer [hidden]').replace(SECRET, (m, key, sep, value) => (value === 'Bearer' ? m : `${key}${sep}[hidden]`));

export const clip = (s: string, max: number) => (s.length > max ? s.slice(0, max - 1) + '…' : s);

/** The page or route without its query string (which can hold a phone number or an order number). */
export const pathOnly = (p?: string | null) => (p ? p.split(/[?#]/)[0] : null);

/** Ids, numbers and file hashes vary between occurrences of one error; take them out to compare. */
export const normalize = (s: string) =>
  s.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '<id>')
    .replace(/\.[0-9a-f]{6,}\.(js|mjs|css)/gi, '.<hash>.$1')
    .replace(/\d+/g, '<n>');

/** The first stack line that points into code ("at fn (file:line)" or "fn@file:line"). */
const topFrame = (stack?: string | null) =>
  (stack ?? '').split('\n').map((l) => l.trim()).find((l) => l.startsWith('at ') || /@.+:\d+/.test(l)) ?? '';

/** Same source, message, place in the code and page = the same error. */
export const fingerprintKey = (r: ErrorReport) =>
  [r.source, normalize(r.message), normalize(topFrame(r.stack)), normalize(pathOnly(r.path) ?? '')].join('|');

/** What is stored: scrubbed and cut to size. */
export function cleanReport<T extends ErrorReport>(r: T): T {
  return {
    ...r,
    message: clip(scrub(r.message || 'Unknown error'), 500),
    stack: r.stack ? clip(scrub(r.stack), 4000) : null,
    path: r.path ? clip(pathOnly(r.path) as string, 300) : null,
  };
}

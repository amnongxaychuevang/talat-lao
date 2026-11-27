// Is the shop ready to open? Two checks: the server's settings (.env, before deploying) and the
// shop's own setup (what the admin fills in). Both list what is missing, worst first.

export type CheckLevel = 'required' | 'recommended';

export interface ReadinessCheck {
  key: string;
  ok: boolean;
  level: CheckLevel;
}

export interface ShopFacts {
  shopName: boolean;
  logo: boolean;
  contact: boolean;           // address or e-mail or Facebook
  shopPhone: boolean;
  bankAccount: boolean;       // account number or QR
  activeProducts: number;
  activeCouriers: number;
  publishedPages: string[];   // info page slugs
  emailEnabled: boolean;
  pushEnabled: boolean;
  googleEnabled: boolean;
  httpsUrl: boolean;
}

/** The shop's setup, required items first. */
export function shopReadiness(f: ShopFacts): ReadinessCheck[] {
  const checks: ReadinessCheck[] = [
    { key: 'products', ok: f.activeProducts > 0, level: 'required' },
    { key: 'couriers', ok: f.activeCouriers > 0, level: 'required' },
    { key: 'bank', ok: f.bankAccount, level: 'required' },
    { key: 'shop_phone', ok: f.shopPhone, level: 'required' },
    { key: 'https', ok: f.httpsUrl, level: 'required' },
    { key: 'shop_name', ok: f.shopName, level: 'recommended' },
    { key: 'logo', ok: f.logo, level: 'recommended' },
    { key: 'contact', ok: f.contact, level: 'recommended' },
    { key: 'page_returns', ok: f.publishedPages.includes('returns'), level: 'recommended' },
    { key: 'page_privacy', ok: f.publishedPages.includes('privacy'), level: 'recommended' },
    { key: 'email', ok: f.emailEnabled, level: 'recommended' },
    { key: 'push', ok: f.pushEnabled, level: 'recommended' },
    { key: 'google', ok: f.googleEnabled, level: 'recommended' },
  ];
  const rank = (c: ReadinessCheck) => (c.ok ? 2 : c.level === 'required' ? 0 : 1);
  return checks.sort((a, b) => rank(a) - rank(b));
}

export interface EnvProblem {
  key: string;
  level: 'error' | 'warning';
  message: string;
}

const WEAK_PASSWORDS = /^(admin|password|123456|12345678|changeme|demo1234)$/i;

/** Problems in a production .env (empty list = fine). Never prints the values themselves. */
export function envProblems(env: Record<string, string | undefined>): EnvProblem[] {
  const out: EnvProblem[] = [];
  const has = (k: string) => !!env[k]?.trim();
  const err = (key: string, message: string) => out.push({ key, level: 'error', message });
  const warn = (key: string, message: string) => out.push({ key, level: 'warning', message });

  const url = env.PUBLIC_URL?.trim() ?? '';
  if (!url) err('PUBLIC_URL', 'not set');
  else if (!/^https:\/\//.test(url)) err('PUBLIC_URL', 'must start with https://');
  else if (/example\.com/.test(url)) err('PUBLIC_URL', 'still the example domain');
  else if (url.endsWith('/')) warn('PUBLIC_URL', 'remove the trailing /');

  if ((env.JWT_SECRET ?? '').length < 32) err('JWT_SECRET', 'needs at least 32 random characters (openssl rand -hex 32)');
  for (const k of ['DB_PASSWORD', 'DB_ROOT_PASSWORD']) {
    if (!has(k)) err(k, 'not set');
    else if ((env[k] as string).length < 16) warn(k, 'shorter than 16 characters');
  }
  if (!has('ADMIN_PASSWORD')) err('ADMIN_PASSWORD', 'not set');
  else if ((env.ADMIN_PASSWORD as string).length < 10 || WEAK_PASSWORDS.test(env.ADMIN_PASSWORD as string)) err('ADMIN_PASSWORD', 'too weak (10+ characters, not a common password)');

  if (has('VAPID_PUBLIC_KEY') !== has('VAPID_PRIVATE_KEY')) err('VAPID_PUBLIC_KEY', 'set both VAPID keys or neither');
  if (has('VAPID_PUBLIC_KEY') && !/^mailto:|^https:/.test(env.VAPID_SUBJECT ?? '')) err('VAPID_SUBJECT', 'must be mailto:you@example.com');
  if (!has('VAPID_PUBLIC_KEY')) warn('VAPID_PUBLIC_KEY', 'empty: no phone notifications');

  const smtp = ['SMTP_HOST', 'MAIL_FROM'].filter(has).length;
  if (smtp === 1) err('SMTP_HOST', 'set both SMTP_HOST and MAIL_FROM, or neither');
  if (smtp === 0) warn('SMTP_HOST', 'empty: no order e-mails');
  if (has('SMTP_HOST') && !has('SMTP_PASS') && has('SMTP_USER')) err('SMTP_PASS', 'SMTP_USER is set without a password');
  if (has('ALERT_EMAIL') && smtp < 2) warn('ALERT_EMAIL', 'needs the SMTP settings to send');

  if (!has('GOOGLE_CLIENT_ID')) warn('GOOGLE_CLIENT_ID', 'empty: no "Continue with Google"');
  return out.sort((a, b) => (a.level === b.level ? 0 : a.level === 'error' ? -1 : 1));
}

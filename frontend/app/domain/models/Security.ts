// Account security: signed-in devices, sign-in history and two-step sign-in (authenticator app).

export interface DeviceSession {
  sessionId: string;
  userAgent: string | null;
  ipAddress: string | null;
  signedInAt: string;
  lastUsedAt: string;
  expiresAt: string;
  /** The device this page is open on. */
  current: boolean;
}

export type SignInMethod = 'password' | 'google' | 'facebook' | 'two_factor';

export interface SignInEvent {
  eventId: number;
  method: SignInMethod;
  success: boolean;
  /** bad_credentials, banned, bad_code, expired, two_factor_pending, recovery_code… */
  reason: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

export interface TwoFactorStatus {
  enabled: boolean;
  enabledAt: string | null;
  recoveryCodesLeft: number;
}

export interface SecurityOverview {
  twoFactor: TwoFactorStatus;
  sessions: DeviceSession[];
  logins: SignInEvent[];
}

export interface TwoFactorSetup {
  secret: string;
  otpauthUrl: string;
  qrDataUrl: string;
}

/** Platform admin's view of every sign-in. */
export interface SignInEventRow extends SignInEvent {
  userId: number | null;
  identifier: string | null;
  user: { userId: number; username: string; fullName: string | null; role: string } | null;
}

/** "Chrome on Windows", "Safari on iPhone"… from a browser's user-agent text (best effort). */
export function describeDevice(userAgent: string | null | undefined): { browser: string; system: string; mobile: boolean } {
  const ua = userAgent ?? '';
  const browser = /Edg\//.test(ua) ? 'Edge'
    : /OPR\/|Opera/.test(ua) ? 'Opera'
      : /SamsungBrowser/.test(ua) ? 'Samsung Internet'
        : /Chrome\//.test(ua) ? 'Chrome'
          : /Firefox\//.test(ua) ? 'Firefox'
            : /Safari\//.test(ua) ? 'Safari'
              : ua ? 'Browser' : '—';
  const system = /iPhone/.test(ua) ? 'iPhone'
    : /iPad/.test(ua) ? 'iPad'
      : /Android/.test(ua) ? 'Android'
        : /Windows/.test(ua) ? 'Windows'
          : /Mac OS X|Macintosh/.test(ua) ? 'Mac'
            : /Linux/.test(ua) ? 'Linux' : '';
  return { browser, system, mobile: /Mobile|iPhone|Android/.test(ua) };
}

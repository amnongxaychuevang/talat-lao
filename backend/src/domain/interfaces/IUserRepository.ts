/** Contact details a user keeps on their profile. */
export interface ProfileInput {
  fullName?: string;
  email?: string;
  phone?: string;
  addressDetail?: string;
  province?: string;
  district?: string;
  village?: string;
}

export interface IUserRepository {
  findById(userId: number): Promise<any | null>;
  findByUsername(username: string): Promise<any | null>;
  findByEmail(email: string): Promise<any | null>;
  findByPhone(phone: string): Promise<any | null>;
  findByGoogleId(googleId: string): Promise<any | null>;
  findByFacebookId(facebookId: string): Promise<any | null>;
  create(data: { username: string; passwordHash: string; role: any; googleId?: string; facebookId?: string; email?: string } & ProfileInput): Promise<any>;
  update(userId: number, data: Partial<{ username: string; passwordHash: string; googleId: string; facebookId: string; role: any; isActive: boolean; lastLogin: Date; discountPercent: number | null; totpSecret: string | null; totpEnabledAt: Date | null; totpLastStep: number | null; totpRecoveryCodes: any }> & ProfileInput): Promise<any>;
}

export interface SessionInfo {
  sessionId: string;
  userAgent: string | null;
  ipAddress: string | null;
  signedInAt: Date;
  lastUsedAt: Date;
  expiresAt: Date;
}

export interface IRefreshTokenRepository {
  /** The raw token goes to the client; only its hash is stored. A new sign-in gets a new session id. */
  issue(userId: number, userAgent?: string, opts?: { sessionId?: string; ip?: string | null }): Promise<{ rawToken: string; sessionId: string }>;
  findValid(rawToken: string): Promise<any | null>;
  revoke(rawToken: string): Promise<unknown>;
}

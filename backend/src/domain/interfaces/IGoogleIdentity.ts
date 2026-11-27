/** A Google account as proven by a "Sign in with Google" ID token. */
export interface GoogleProfile {
  googleId: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
}

/** Checks a Google ID token (signature, audience, expiry) and returns who it belongs to. */
export interface IGoogleIdentity {
  /** False when no Google client id is configured: the feature is off. */
  isEnabled(): boolean;
  verify(credential: string): Promise<GoogleProfile>;
}

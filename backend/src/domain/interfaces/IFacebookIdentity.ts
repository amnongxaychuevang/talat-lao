/** A Facebook account as proven by a Facebook Login user access token. */
export interface FacebookProfile {
  facebookId: string;
  email: string | null;
  name: string | null;
}

/** Checks a Facebook user access token and returns who it belongs to. */
export interface IFacebookIdentity {
  /** False when no Facebook App ID is configured: the feature is off. */
  isEnabled(): boolean;
  verify(accessToken: string): Promise<FacebookProfile>;
}

import type { AddressCountry } from '../address';

/** Contact details a user keeps on their profile. */
export interface ProfileInput {
  fullName?: string;
  phone?: string;
  country?: AddressCountry;
  addressDetail?: string;
  province?: string;
  district?: string;
  village?: string;
  subDistrict?: string;
  zipcode?: string;
}

export interface IUserRepository {
  findById(userId: number): Promise<any | null>;
  findByUsername(username: string): Promise<any | null>;
  create(data: { username: string; passwordHash: string; role: any } & ProfileInput): Promise<any>;
  update(userId: number, data: Partial<{ username: string; passwordHash: string; role: any; isActive: boolean; lastLogin: Date }> & ProfileInput): Promise<any>;
}

export interface IRefreshTokenRepository {
  /** The raw token goes to the client; only its hash is stored. */
  issue(userId: number, userAgent?: string): Promise<{ rawToken: string }>;
  findValid(rawToken: string): Promise<any | null>;
  revoke(rawToken: string): Promise<unknown>;
}

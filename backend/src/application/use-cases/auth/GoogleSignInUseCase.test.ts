import { beforeAll, describe, expect, it } from 'vitest';
import GoogleSignInUseCase, { usernameFromEmail } from './GoogleSignInUseCase';
import type { GoogleProfile } from '../../../domain/interfaces/IGoogleIdentity';

beforeAll(() => { process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-test-secret-test-secret'; });

const profile = (over: Partial<GoogleProfile> = {}): GoogleProfile => ({
  googleId: 'g-123', email: 'somchai.k@gmail.com', emailVerified: true, name: 'Somchai K', ...over,
});

function setup(users: any[] = [], googleProfile = profile()) {
  const created: any[] = [];
  const userRepository = {
    findById: async (id: number) => users.find((u) => u.userId === id) ?? null,
    findByUsername: async (username: string) => users.find((u) => u.username === username) ?? null,
    findByEmail: async (email: string) => users.find((u) => u.email === email) ?? null,
    findByPhone: async (phone: string) => users.find((u) => u.phone === phone) ?? null,
    findByGoogleId: async (googleId: string) => users.find((u) => u.googleId === googleId) ?? null,
    findByFacebookId: async (facebookId: string) => users.find((u) => u.facebookId === facebookId) ?? null,
    create: async (data: any) => { const u = { userId: 100 + created.length, isActive: true, ...data }; created.push(u); users.push(u); return u; },
    update: async (id: number, data: any) => {
      const target = users.find((u) => u.userId === id);
      if (target) Object.assign(target, data);
      return target ?? {};
    },
  };
  const refreshTokenRepository = { issue: async () => ({ rawToken: 'refresh', sessionId: 'session-1' }), findValid: async () => null, revoke: async () => null };
  const google = { isEnabled: () => true, verify: async () => googleProfile };
  return { useCase: new GoogleSignInUseCase(userRepository, refreshTokenRepository, google), created };
}

describe('usernameFromEmail', () => {
  it('keeps the allowed characters of the e-mail name', () => {
    expect(usernameFromEmail('somchai.k+shop@gmail.com')).toBe('somchai.kshop');
    expect(usernameFromEmail('ສົມໃຈ@gmail.com')).toBe('user');
    expect(usernameFromEmail('ab@x.la')).toBe('userab');
  });
});

describe('GoogleSignInUseCase', () => {
  it('creates a customer on first sign-in, with the Google id and name', async () => {
    const { useCase, created } = setup();
    const result = await useCase.execute('token');
    expect(result.created).toBe(true);
    expect(created[0]).toMatchObject({ username: 'somchai.k', role: 'customer', googleId: 'g-123', fullName: 'Somchai K' });
  });

  it('signs the same Google account into the same customer next time', async () => {
    const { useCase, created } = setup([{ userId: 7, username: 'somchai.k', role: 'customer', isActive: true, googleId: 'g-123' }]);
    const result = await useCase.execute('token');
    expect(result.created).toBe(false);
    expect(result.userId).toBe(7);
    expect('token' in result).toBe(true);
    expect(created).toHaveLength(0);
  });

  it('picks another username when the e-mail name is taken', async () => {
    const { useCase, created } = setup([{ userId: 1, username: 'somchai.k', role: 'customer', isActive: true }]);
    await useCase.execute('token');
    expect(created[0].username).toMatch(/^somchai\.k\d{4}$/);
  });

  it('refuses an unverified e-mail, a staff account and a banned customer', async () => {
    await expect(setup([], profile({ emailVerified: false })).useCase.execute('t')).rejects.toThrow(/verified/);
    await expect(setup([{ userId: 2, username: 'a', role: 'admin', isActive: true, googleId: 'g-123' }]).useCase.execute('t')).rejects.toThrow(/customers only/);
    await expect(setup([{ userId: 3, username: 'b', role: 'customer', isActive: false, googleId: 'g-123' }]).useCase.execute('t')).rejects.toThrow(/banned/);
  });

  it('links Google sign-in to an existing customer with the same email (e.g. from Facebook)', async () => {
    const existing: any[] = [{ userId: 12, username: 'somchai.fb', role: 'customer', isActive: true, facebookId: 'fb-99', email: 'somchai.k@gmail.com' }];
    const { useCase, created } = setup(existing);
    const result = await useCase.execute('token');
    expect(result.created).toBe(false);
    expect(result.userId).toBe(12);
    expect(existing[0]?.googleId).toBe('g-123');
    expect(created).toHaveLength(0);
  });
});

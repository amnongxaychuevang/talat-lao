import { describe, it, expect, beforeAll } from 'vitest';
import bcrypt from 'bcryptjs';
import { api, as, prisma } from './helpers';
import { codeAt } from '../../src/infrastructure/auth/Totp';
import { signResetToken } from '../../src/application/use-cases/auth/tokens';

// Signed-in devices, sign-in history and two-step sign-in, on an account of its own.
const USER = 'sec_user';
const PASS = 'Sec-pass-123';
const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
// Each sign-in from its own address, so the sign-in rate limit (per address) does not get in the way.
let ipN = 0;
const nextIp = () => `10.9.${Math.floor(++ipN / 250)}.${ipN % 250}`;
const login = (password = PASS) => api().post('/api/auth/login').set('X-Forwarded-For', nextIp()).send({ username: USER, password });
const stepNow = () => Math.floor(Date.now() / 30_000);

describe('signed-in devices and sign-in history', () => {
  beforeAll(async () => {
    await prisma.user.create({ data: { username: USER, role: 'customer', passwordHash: await bcrypt.hash(PASS, 4), email: 'sec@example.com' } });
  });

  it('lists every device, marks this one, and records failed attempts', async () => {
    expect((await login('wrong-one')).status).toBe(401);
    const a = (await login()).body.data;
    const b = (await login()).body.data;
    const view = (await api().get('/api/auth/security').set(bearer(a.token))).body.data;
    expect(view.sessions.length).toBeGreaterThanOrEqual(2);
    expect(view.sessions.filter((s: any) => s.current)).toHaveLength(1);
    expect(view.logins.some((l: any) => !l.success && l.reason === 'bad_credentials')).toBe(true);
    expect(view.logins.some((l: any) => l.success && l.method === 'password')).toBe(true);
    expect(view.logins[0].ipAddress).toMatch(/^10.9./);
    // Refreshing keeps the same device.
    const refreshed = (await api().post('/api/auth/refresh').send({ refreshToken: b.refreshToken })).body.data;
    const after = (await api().get('/api/auth/security').set(bearer(refreshed.token))).body.data;
    expect(after.sessions.length).toBe(view.sessions.length);
  });

  it('signing a device out ends it at once, not after the token runs out', async () => {
    const a = (await login()).body.data;
    const b = (await login()).body.data;
    const sessions = (await api().get('/api/auth/security').set(bearer(b.token))).body.data.sessions;
    const bSession = sessions.find((s: any) => s.current).sessionId;
    expect((await api().delete(`/api/auth/sessions/${bSession}`).set(bearer(a.token))).status).toBe(200);
    expect((await api().get('/api/auth/me').set(bearer(b.token))).status).toBe(401);
    expect((await api().post('/api/auth/refresh').send({ refreshToken: b.refreshToken })).status).toBe(401);
    // Someone else's device id is not found.
    expect((await api().delete(`/api/auth/sessions/${bSession}`).set(await as('t_customer'))).status).toBe(404);
    expect((await api().get('/api/auth/me').set(bearer(a.token))).status).toBe(200);
  });

  it('"sign out everywhere else" keeps only this device', async () => {
    const a = (await login()).body.data;
    const b = (await login()).body.data;
    expect((await api().post('/api/auth/sessions/revoke-others').set(bearer(a.token))).status).toBe(200);
    expect((await api().get('/api/auth/me').set(bearer(b.token))).status).toBe(401);
    expect((await api().get('/api/auth/me').set(bearer(a.token))).status).toBe(200);
  });

  it('a password-reset link never works as a sign-in', async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { username: USER } });
    expect((await api().get('/api/auth/me').set(bearer(signResetToken(user)))).status).toBe(401);
  });
});

describe('two-step sign-in', () => {
  let secret = '';
  let recovery: string[] = [];

  it('turns on with a QR code and the first code from the app', async () => {
    const { token } = (await login()).body.data;
    const setup = (await api().post('/api/auth/2fa/setup').set(bearer(token))).body.data;
    expect(setup.qrDataUrl).toMatch(/^data:image\/png;base64,/);
    expect(setup.otpauthUrl).toContain('issuer=TalatLao');
    secret = setup.secret;
    // The secret is not stored in the clear.
    expect((await prisma.user.findUniqueOrThrow({ where: { username: USER } })).totpSecret).not.toContain(secret);
    expect((await api().post('/api/auth/2fa/enable').set(bearer(token)).send({ code: '000000' })).status).toBe(400);
    const enabled = await api().post('/api/auth/2fa/enable').set(bearer(token)).send({ code: codeAt(secret, stepNow()) });
    expect(enabled.status).toBe(200);
    recovery = enabled.body.data.recoveryCodes;
    expect(recovery).toHaveLength(8);
  });

  it('the password alone gives only a short ticket, which opens nothing', async () => {
    const first = (await login()).body.data;
    expect(first.twoFactorRequired).toBe(true);
    expect(first.token).toBeUndefined();
    expect((await api().get('/api/auth/me').set(bearer(first.challenge))).status).toBe(401);
    expect((await api().post('/api/auth/2fa/verify').set('X-Forwarded-For', nextIp()).send({ challenge: first.challenge, code: '123456' })).status).toBe(401);
  });

  it('the next code signs in; the same code cannot be used twice', async () => {
    // The enable step used this window; the next one is new.
    const code = codeAt(secret, stepNow() + 1);
    const first = (await login()).body.data;
    const ok = await api().post('/api/auth/2fa/verify').set('X-Forwarded-For', nextIp()).send({ challenge: first.challenge, code });
    expect(ok.status).toBe(200);
    expect((await api().get('/api/auth/me').set(bearer(ok.body.data.token))).status).toBe(200);
    const again = (await login()).body.data;
    expect((await api().post('/api/auth/2fa/verify').set('X-Forwarded-For', nextIp()).send({ challenge: again.challenge, code })).status).toBe(401);
  });

  it('a recovery code works once', async () => {
    const first = (await login()).body.data;
    const ok = await api().post('/api/auth/2fa/verify').set('X-Forwarded-For', nextIp()).send({ challenge: first.challenge, code: recovery[0]!.toLowerCase() });
    expect(ok.status).toBe(200);
    expect(ok.body.data).toMatchObject({ usedRecoveryCode: true, recoveryCodesLeft: 7 });
    const second = (await login()).body.data;
    expect((await api().post('/api/auth/2fa/verify').set('X-Forwarded-For', nextIp()).send({ challenge: second.challenge, code: recovery[0] })).status).toBe(401);
  });

  it('turning it off needs the password and a code; the platform admin can reset it', async () => {
    const first = (await login()).body.data;
    const { token } = (await api().post('/api/auth/2fa/verify').set('X-Forwarded-For', nextIp()).send({ challenge: first.challenge, code: recovery[1] })).body.data;
    expect((await api().post('/api/auth/2fa/disable').set(bearer(token)).send({ password: 'nope', code: recovery[2] })).status).toBe(400);
    expect((await api().get('/api/auth/security').set(bearer(token))).body.data.twoFactor.enabled).toBe(true);

    const user = await prisma.user.findUniqueOrThrow({ where: { username: USER } });
    expect((await api().post(`/api/users/${user.userId}/2fa/reset`).set(await as('t_customer'))).status).toBe(403);
    expect((await api().post(`/api/users/${user.userId}/2fa/reset`).set(await as('t_admin'))).status).toBe(200);
    // Reset signs every device out and the password works alone again.
    expect((await api().get('/api/auth/me').set(bearer(token))).status).toBe(401);
    expect((await login()).body.data.token).toBeDefined();
  });

  it('the platform admin sees sign-ins, and can filter the failed ones', async () => {
    const res = await api().get('/api/security/logins').set(await as('t_admin')).query({ result: 'failed', search: USER });
    expect(res.status).toBe(200);
    expect(res.body.data.events.length).toBeGreaterThan(0);
    expect(res.body.data.events.every((e: any) => !e.success)).toBe(true);
  });
});

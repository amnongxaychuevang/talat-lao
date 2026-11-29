import { describe, expect, it } from 'vitest';
import { base32Decode, base32Encode, codeAt, hashRecoveryCode, newRecoveryCodes, newSecret, otpauthUrl, verifyCode } from './Totp';
import { open, seal } from './SecretBox';

// RFC 6238 test secret ("12345678901234567890" in ASCII) and its SHA-1 codes (last 6 digits).
const RFC_SECRET = base32Encode(Buffer.from('12345678901234567890'));

describe('TOTP', () => {
  it('matches the RFC 6238 test vectors', () => {
    expect(codeAt(RFC_SECRET, Math.floor(59 / 30))).toBe('287082');
    expect(codeAt(RFC_SECRET, Math.floor(1111111109 / 30))).toBe('081804');
    expect(codeAt(RFC_SECRET, Math.floor(1234567890 / 30))).toBe('005924');
    expect(codeAt(RFC_SECRET, Math.floor(2000000000 / 30))).toBe('279037');
  });

  it('base32 goes both ways', () => {
    const buf = Buffer.from('hello world!');
    expect(base32Decode(base32Encode(buf)).equals(buf)).toBe(true);
    expect(newSecret()).toMatch(/^[A-Z2-7]{32}$/);
  });

  it('accepts the current window and one either side, nothing else', () => {
    const secret = newSecret();
    const now = 1_700_000_000_000;
    const counter = Math.floor(now / 30_000);
    expect(verifyCode(secret, codeAt(secret, counter), now)).toBe(counter);
    expect(verifyCode(secret, codeAt(secret, counter - 1), now)).toBe(counter - 1);
    expect(verifyCode(secret, codeAt(secret, counter + 1), now)).toBe(counter + 1);
    expect(verifyCode(secret, codeAt(secret, counter - 3), now)).toBeNull();
    expect(verifyCode(secret, '12345', now)).toBeNull();
    expect(verifyCode(secret, 'abcdef', now)).toBeNull();
  });

  it('makes an otpauth link the apps understand', () => {
    expect(otpauthUrl('ABC', 'nonh', 'TalatLao')).toBe('otpauth://totp/TalatLao%3Anonh?secret=ABC&issuer=TalatLao&algorithm=SHA1&digits=6&period=30');
  });

  it('recovery codes are unique and compare without dashes or case', () => {
    const codes = newRecoveryCodes();
    expect(new Set(codes).size).toBe(8);
    expect(codes[0]).toMatch(/^[A-Z2-7]{4}-[A-Z2-7]{4}$/);
    expect(hashRecoveryCode(codes[0]!.toLowerCase().replace('-', ''))).toBe(hashRecoveryCode(codes[0]!));
  });
});

describe('SecretBox', () => {
  it('seals and opens; a changed key or text reads as nothing', () => {
    process.env.JWT_SECRET = 'test-key-one-that-is-long-enough-32';
    const sealed = seal('JBSWY3DPEHPK3PXP');
    expect(sealed).not.toContain('JBSWY3DPEHPK3PXP');
    expect(open(sealed)).toBe('JBSWY3DPEHPK3PXP');
    expect(open(sealed.slice(0, -2) + 'xx')).toBeNull();
    process.env.JWT_SECRET = 'another-key-that-is-long-enough-32';
    expect(open(sealed)).toBeNull();
  });
});

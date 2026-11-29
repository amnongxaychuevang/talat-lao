import crypto from 'crypto';

// Encrypts small secrets kept in the database (two-step sign-in keys), so a copied database or
// backup alone does not let anyone generate sign-in codes. AES-256-GCM, key from
// DATA_ENCRYPTION_KEY (falls back to JWT_SECRET for development).
// Changing the key makes stored secrets unreadable: those users then sign in with a recovery code
// or ask the platform admin to reset their two-step sign-in.

const VERSION = 'v1';

function key(): Buffer {
  const material = process.env.DATA_ENCRYPTION_KEY || process.env.JWT_SECRET;
  if (!material) throw new Error('DATA_ENCRYPTION_KEY (or JWT_SECRET) is not set');
  return crypto.createHash('sha256').update(`secretbox:${material}`).digest();
}

export function seal(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [VERSION, iv.toString('base64url'), tag.toString('base64url'), data.toString('base64url')].join('.');
}

/** null when it cannot be read (wrong key, or tampered with). */
export function open(sealed: string | null | undefined): string | null {
  if (!sealed) return null;
  const [version, iv, tag, data] = sealed.split('.');
  if (version !== VERSION || !iv || !tag || !data) return null;
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64url'));
    decipher.setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([decipher.update(Buffer.from(data, 'base64url')), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

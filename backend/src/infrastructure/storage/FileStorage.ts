import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';

const ROOT = path.resolve(process.env.STORAGE_ROOT || 'storage');

// Product photos are public; payment slips hold bank details and are served only through an authenticated route.
export const PUBLIC_DIR = path.join(ROOT, 'public');
const PRIVATE_SLIP_DIR = path.join(ROOT, 'private', 'slips');
export const PUBLIC_URL_PREFIX = '/uploads';

export const IMAGE_EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const randomName = (mimetype: string) => `${crypto.randomUUID()}${IMAGE_EXTENSIONS[mimetype] ?? '.bin'}`;

export const sha256 = (buffer: Buffer) => crypto.createHash('sha256').update(buffer).digest('hex');

async function savePublicImage(folder: 'products' | 'shop', buffer: Buffer, mimetype: string) {
  const dir = path.join(PUBLIC_DIR, folder);
  await fs.mkdir(dir, { recursive: true });
  const name = randomName(mimetype);
  await fs.writeFile(path.join(dir, name), buffer);
  return `${PUBLIC_URL_PREFIX}/${folder}/${name}`;
}

export const saveProductImage = (buffer: Buffer, mimetype: string) => savePublicImage('products', buffer, mimetype);

// Shop pictures everyone may see, e.g. the PromptPay QR code.
export const saveShopImage = (buffer: Buffer, mimetype: string) => savePublicImage('shop', buffer, mimetype);

export async function removePublicFile(url?: string | null) {
  if (!url || !url.startsWith(`${PUBLIC_URL_PREFIX}/`)) return;
  const target = path.join(PUBLIC_DIR, url.slice(PUBLIC_URL_PREFIX.length));
  if (!target.startsWith(PUBLIC_DIR)) return;
  await fs.rm(target, { force: true });
}

// Returns the stored file name (not a URL).
export async function saveSlip(buffer: Buffer, mimetype: string) {
  await fs.mkdir(PRIVATE_SLIP_DIR, { recursive: true });
  const name = randomName(mimetype);
  await fs.writeFile(path.join(PRIVATE_SLIP_DIR, name), buffer);
  return name;
}

export function slipPath(name: string) {
  return path.join(PRIVATE_SLIP_DIR, path.basename(name));
}

export async function removeSlip(name?: string | null) {
  if (!name) return;
  await fs.rm(slipPath(name), { force: true });
}

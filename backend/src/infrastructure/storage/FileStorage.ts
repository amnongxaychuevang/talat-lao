import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { optimizeBanner, optimizeProductPhoto } from './ImageOptimizer';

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

async function savePublicImage(folder: string, buffer: Buffer, mimetype: string) {
  const dir = path.join(PUBLIC_DIR, folder);
  await fs.mkdir(dir, { recursive: true });
  const name = randomName(mimetype);
  await fs.writeFile(path.join(dir, name), buffer);
  const normalizedFolder = folder.replace(/\\/g, '/');
  return `${PUBLIC_URL_PREFIX}/${normalizedFolder}/${name}`;
}

/** "/uploads/products/x.webp" → "/uploads/products/x-sm.webp": the small copy shop cards load. */
export const thumbOf = (url: string) => url.replace(/.webp$/, '-sm.webp');

/**
 * Product photos are resized and saved as WebP (large) with a small copy beside it (same name + "-sm"),
 * whatever was uploaded. Returns the URL of the large one.
 * If shopId is provided, organized into: /uploads/shops/:shopId/products/:name
 */
export async function saveProductImage(buffer: Buffer, _mimetype?: string, shopId?: number) {
  const { large, small } = await optimizeProductPhoto(buffer);
  const subPath = shopId ? path.join('shops', String(shopId), 'products') : 'products';
  const dir = path.join(PUBLIC_DIR, subPath);
  await fs.mkdir(dir, { recursive: true });
  const name = `${crypto.randomUUID()}.webp`;
  await fs.writeFile(path.join(dir, name), large);
  await fs.writeFile(path.join(dir, name.replace(/.webp$/, '-sm.webp')), small);
  const urlPrefix = shopId ? `${PUBLIC_URL_PREFIX}/shops/${shopId}/products` : `${PUBLIC_URL_PREFIX}/products`;
  return `${urlPrefix}/${name}`;
}

/** Banner picture: "/uploads/banners/x.webp" with "x-sm.webp" (phones) beside it. */
export async function saveBannerImage(buffer: Buffer) {
  const { large, small } = await optimizeBanner(buffer);
  const dir = path.join(PUBLIC_DIR, 'banners');
  await fs.mkdir(dir, { recursive: true });
  const name = `${crypto.randomUUID()}.webp`;
  await fs.writeFile(path.join(dir, name), large);
  await fs.writeFile(path.join(dir, name.replace(/.webp$/, '-sm.webp')), small);
  return `${PUBLIC_URL_PREFIX}/banners/${name}`;
}

// Shop pictures (logo, cover, QR). If shopId provided, organized into: /uploads/shops/:shopId/branding/:name
export async function saveShopImage(buffer: Buffer, mimetype: string, shopId?: number, category: string = 'branding') {
  const folder = shopId ? `shops/${shopId}/${category}` : 'shop';
  return savePublicImage(folder, buffer, mimetype);
}

export async function removePublicFile(url?: string | null) {
  if (!url || !url.startsWith(`${PUBLIC_URL_PREFIX}/`)) return;
  const target = path.join(PUBLIC_DIR, url.slice(PUBLIC_URL_PREFIX.length));
  if (!target.startsWith(PUBLIC_DIR)) return;
  // The database change already happened; a file that cannot be removed (locked, gone) is only clutter,
  // so it is logged and never turns a successful delete into an error.
  try {
    await fs.rm(target, { force: true });
    // A product photo's small copy goes with it.
    if (target.endsWith('.webp')) await fs.rm(thumbOf(target), { force: true });
  } catch (err) {
    console.error(`Could not remove ${url}:`, (err as Error).message);
  }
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

// Other private pictures (identity documents for shop checks, complaint photos): never under /uploads,
// served only through routes that check who is asking. Returns the stored file name.
export type PrivateFolder = 'kyc' | 'disputes';
const privateDir = (folder: PrivateFolder) => path.join(ROOT, 'private', folder);

export async function savePrivateImage(folder: PrivateFolder, buffer: Buffer, mimetype: string) {
  await fs.mkdir(privateDir(folder), { recursive: true });
  const name = randomName(mimetype);
  await fs.writeFile(path.join(privateDir(folder), name), buffer);
  return name;
}

export const privatePath = (folder: PrivateFolder, name: string) => path.join(privateDir(folder), path.basename(name));

export async function removePrivateImage(folder: PrivateFolder, name?: string | null) {
  if (!name) return;
  await fs.rm(privatePath(folder, name), { force: true });
}

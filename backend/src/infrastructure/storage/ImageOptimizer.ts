import sharp from 'sharp';
import { fail } from '../../domain/errors';

// Product photos straight from a phone are often 3–10 MB. Shop pages load the small copy on cards and
// the large one on the product page: both WebP, turned the right way up, with camera data (GPS) dropped.
export const PHOTO_MAX_PX = 1600;
export const THUMB_MAX_PX = 480;

const toWebp = (input: Buffer, maxPx: number, quality: number) => sharp(input, { failOn: 'error' })
  .rotate() // honour the phone's orientation flag, then forget it
  .resize({ width: maxPx, height: maxPx, fit: 'inside', withoutEnlargement: true })
  .webp({ quality, effort: 4 })
  .toBuffer();

/** A banner: wide (1920 px) and a phone-size copy (800 px), WebP. */
export async function optimizeBanner(input: Buffer) {
  try {
    const [large, small] = await Promise.all([toWebp(input, 1920, 80), toWebp(input, 800, 78)]);
    return { large, small };
  } catch {
    throw fail('This image could not be read. Please use a JPG, PNG or WebP picture.');
  }
}

/** The large photo and its small copy for shop cards. */
export async function optimizeProductPhoto(input: Buffer) {
  try {
    const [large, small] = await Promise.all([toWebp(input, PHOTO_MAX_PX, 82), toWebp(input, THUMB_MAX_PX, 78)]);
    return { large, small };
  } catch {
    throw fail('This image could not be read. Please use a JPG, PNG or WebP photo.');
  }
}

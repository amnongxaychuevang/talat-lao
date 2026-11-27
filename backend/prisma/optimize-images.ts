// Turns product photos uploaded before resizing existed into the optimized WebP pair (large + "-sm"),
// points the products at the new files and removes the old ones. Safe to run again: WebP photos are skipped.
//   npm run images:optimize            (production: node dist/prisma/optimize-images.js)
import 'dotenv/config';
import fs from 'fs/promises';
import path from 'path';
import prisma from '../src/infrastructure/database/PrismaClient';
import { PUBLIC_DIR, PUBLIC_URL_PREFIX, removePublicFile, saveProductImage } from '../src/infrastructure/storage/FileStorage';

const isOld = (url: string | null): url is string => !!url && url.startsWith(`${PUBLIC_URL_PREFIX}/products/`) && !url.endsWith('.webp');

async function main() {
  const [products, images] = await Promise.all([
    prisma.product.findMany({ where: { imageUrl: { not: null } }, select: { imageUrl: true } }),
    prisma.productImage.findMany({ select: { url: true } }),
  ]);
  const urls = [...new Set([...products.map((p) => p.imageUrl), ...images.map((i) => i.url)].filter(isOld))];
  let done = 0;
  let before = 0;
  let after = 0;
  for (const url of urls) {
    const file = path.join(PUBLIC_DIR, url.slice(PUBLIC_URL_PREFIX.length));
    const buffer = await fs.readFile(file).catch(() => null);
    if (!buffer) {
      console.warn(`Missing file, left as is: ${url}`);
      continue;
    }
    const next = await saveProductImage(buffer);
    await prisma.$transaction([
      prisma.product.updateMany({ where: { imageUrl: url }, data: { imageUrl: next } }),
      prisma.productImage.updateMany({ where: { url }, data: { url: next } }),
    ]);
    await removePublicFile(url);
    before += buffer.length;
    after += (await fs.stat(path.join(PUBLIC_DIR, next.slice(PUBLIC_URL_PREFIX.length)))).size;
    done += 1;
  }
  const mb = (n: number) => (n / 1024 / 1024).toFixed(1);
  console.log(`Optimized ${done} of ${urls.length} photos: ${mb(before)} MB → ${mb(after)} MB (large copies; small copies for cards added).`);
}

main()
  .catch((err) => { console.error(err); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());

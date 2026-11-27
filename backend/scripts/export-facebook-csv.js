const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');
const prisma = new PrismaClient();

async function run() {
  const products = await prisma.product.findMany({
    where: { isActive: true },
    include: { shop: true },
    orderBy: { productId: 'asc' }
  });

  const headers = ['id', 'title', 'description', 'availability', 'condition', 'price', 'link', 'image_link', 'brand', 'item_group_id'];
  const rows = [headers.join(',')];

  const escapeCsv = (str) => {
    if (!str) return '""';
    return '"' + String(str).replace(/"/g, '""').replace(/\r?\n/g, ' ') + '"';
  };

  for (const p of products) {
    const id = p.productId;
    const variant = [p.color, p.size].filter(Boolean).join('/');
    const title = p.name + (variant ? ' (' + variant + ')' : '');
    const desc = p.description || p.descriptionEn || p.name;
    const avail = (p.stockQty ?? 0) > 0 ? 'in stock' : 'out of stock';
    const cond = 'new';
    const price = (Number(p.standardPrice) || 0) + ' LAK';
    const link = 'https://talatlao.la/product/' + p.productId;
    const img = p.imageUrl
      ? (p.imageUrl.startsWith('http') ? p.imageUrl : 'https://talatlao.la' + (p.imageUrl.startsWith('/') ? '' : '/') + p.imageUrl)
      : 'https://talatlao.la/logo.png';
    const rawBrand = p.brand || p.shop?.name || 'ຕະຫຼາດລາວ';
    const brand = rawBrand === 'ຂາຍດີ' ? 'ຕະຫຼາດລາວ' : rawBrand;
    const groupId = p.sku ? p.sku.split('-')[0] : String(p.productId);

    rows.push([
      escapeCsv(id),
      escapeCsv(title),
      escapeCsv(desc),
      escapeCsv(avail),
      escapeCsv(cond),
      escapeCsv(price),
      escapeCsv(link),
      escapeCsv(img),
      escapeCsv(brand),
      escapeCsv(groupId)
    ].join(','));
  }

  const outPath = 'd:/anannapha-workspace/talat lao/facebook_catalog_products.csv';
  fs.writeFileSync(outPath, '\uFEFF' + rows.join('\r\n'), 'utf8');
  console.log('SUCCESS: Exported ' + products.length + ' products to ' + outPath);
  await prisma.$disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

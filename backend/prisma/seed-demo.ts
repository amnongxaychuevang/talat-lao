// Demo shop for the dev database: staff, customers, products, stock, prices, orders
// in every status, expenses and cash, spread over the last few weeks.
// Goes through the real use-cases so stock, cost and totals stay consistent.
// Run after `npm run db:seed`:  npm run db:seed:demo   (does nothing if already seeded)
import { colorEnFor } from '../src/domain/colors';
import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import QRCode from 'qrcode';
import prisma from '../src/infrastructure/database/PrismaClient';
import paymentSettingRepository from '../src/infrastructure/repositories/PaymentSettingRepository';
import { saveProductImage, saveShopImage } from '../src/infrastructure/storage/FileStorage';
import userRepository from '../src/infrastructure/repositories/UserRepository';
import categoryRepository from '../src/infrastructure/repositories/CategoryRepository';
import productRepository from '../src/infrastructure/repositories/ProductRepository';
import pricingRepository from '../src/infrastructure/repositories/PricingRepository';
import shippingRepository from '../src/infrastructure/repositories/ShippingRepository';
import couponRepository from '../src/infrastructure/repositories/CouponRepository';
import orderRepository from '../src/infrastructure/repositories/OrderRepository';
import stockImportRepository from '../src/infrastructure/repositories/StockImportRepository';
import expenseRepository from '../src/infrastructure/repositories/ExpenseRepository';
import reportRepository from '../src/infrastructure/repositories/ReportRepository';
import CreateOrderUseCase from '../src/application/use-cases/orders/CreateOrderUseCase';
import CreatePosOrderUseCase from '../src/application/use-cases/orders/CreatePosOrderUseCase';
import ChangeOrderStatusUseCase from '../src/application/use-cases/orders/ChangeOrderStatusUseCase';
import UpdateBillUseCase from '../src/application/use-cases/orders/UpdateBillUseCase';
import { profileAddress } from '../src/domain/address';
import SaveStockImportUseCase from '../src/application/use-cases/stock/SaveStockImportUseCase';
import ReviewStockImportUseCase from '../src/application/use-cases/stock/ReviewStockImportUseCase';

const DEMO_PASSWORD = 'demo1234';
const DAY = 24 * 60 * 60 * 1000;
// A shop-clock time n days back; "today" never lands in the future (it would look like new activity).
const daysAgo = (n: number, hour = 11) => {
  const at = new Date(Date.now() - n * DAY - (Date.now() % DAY) + (hour - 7) * 60 * 60 * 1000);
  return at > new Date() ? new Date(Date.now() - (60 - hour) * 60 * 1000) : at;
};

const CATEGORIES = ['ເສື້ອຢືດ', 'ໂສ້ງ', 'ໝວກ', 'ກະເປົາ', 'ເສື້ອແຂນຍາວ', 'ກະໂປງ ແລະ ຊຸດ', 'ເກີບ'];

// Money in kip. [sku, name, category, color, size, shop price, cost, qty bought in]
const PRODUCTS: [string, string, string, string, string, number, number, number][] = [
  ['TS-WHT-M', 'ເສື້ອຢືດຄໍມົນ Cotton 100%', 'ເສື້ອຢືດ', 'ຂາວ', 'M', 129000, 55000, 120],
  ['TS-WHT-L', 'ເສື້ອຢືດຄໍມົນ Cotton 100%', 'ເສື້ອຢືດ', 'ຂາວ', 'L', 129000, 55000, 100],
  ['TS-BLK-M', 'ເສື້ອຢືດຄໍມົນ Cotton 100%', 'ເສື້ອຢືດ', 'ດຳ', 'M', 129000, 57000, 120],
  ['TS-BLK-XL', 'ເສື້ອຢືດຄໍມົນ Cotton 100%', 'ເສື້ອຢືດ', 'ດຳ', 'XL', 145000, 60000, 60],
  ['TS-OVS-GRY', 'ເສື້ອຢືດ Oversize', 'ເສື້ອຢືດ', 'ເທົາ', 'Free size', 169000, 72000, 80],
  ['PT-JEAN-30', 'ໂສ້ງຢີນຂາກະບອກ', 'ໂສ້ງ', 'ຟ້າ', '30', 385000, 189000, 40],
  ['PT-JEAN-32', 'ໂສ້ງຢີນຂາກະບອກ', 'ໂສ້ງ', 'ຟ້າ', '32', 385000, 189000, 40],
  ['PT-SHORT-BLK', 'ໂສ້ງຂາສັ້ນຜ້າຮົ່ມ', 'ໂສ້ງ', 'ດຳ', 'Free size', 105000, 39000, 90],
  ['HT-CAP-BLK', 'ໝວກແກັບປັກໂລໂກ້', 'ໝວກ', 'ດຳ', '', 159000, 62000, 50],
  ['HT-BUCKET-BEG', 'ໝວກບັກເກັດ', 'ໝວກ', 'ເບຈ', '', 149000, 58000, 3],
  ['BG-TOTE-CRM', 'ກະເປົາຜ້າ Tote bag', 'ກະເປົາ', 'ຄີມ', '', 119000, 42000, 70],
  ['BG-SLING-BLK', 'ກະເປົາສະພາຍຂ້າງ', 'ກະເປົາ', 'ດຳ', '', 259000, 117000, 0], // sold out: shows grey in the shop
];

const CUSTOMERS = [
  { username: 'souksavanh', fullName: 'ສຸກສະຫວັນ ພົມມະຈັນ', phone: '02055512345', addressDetail: 'ເຮືອນເລກ 12 ໜ່ວຍ 5', village: 'ໂພນສີນວນ', district: 'ສີສັດຕະນາກ', province: 'ນະຄອນຫຼວງວຽງຈັນ' },
  { username: 'malee', fullName: 'ມາລີ ແກ້ວມະນີ', phone: '02099876543', addressDetail: 'ໃກ້ຕະຫຼາດເຊົ້າ', village: 'ວັດແສນ', district: 'ຫຼວງພະບາງ', province: 'ຫຼວງພະບາງ' },
  { username: 'vilay_shop', fullName: 'ຮ້ານວິໄລການຄ້າ (ລູກຄ້າສົ່ງ)', phone: '02077771111', addressDetail: 'ຖະໜົນ 13 ໃຕ້', village: 'ໂພນສະອາດ', district: 'ໄກສອນ ພົມວິຫານ', province: 'ສະຫວັນນະເຂດ' },
  { username: 'somchai', fullName: 'ສົມໃຈ ສີສຸວັນ', phone: '02056667788', addressDetail: 'ຕິດຮ້ານກາເຟ', village: 'ນາຄວາຍ', district: 'ປາກເຊ', province: 'ຈຳປາສັກ' },
];

// Made-up bank account, QR and shop phone so checkout and "forgot password" can be shown.
// Only fills an empty setting: real details typed in by the admin are never overwritten.
// The QR holds plain text, so a bank app cannot pay into it.
async function seedPaymentDetails() {
  const current = await paymentSettingRepository.get();
  if (current.accountNo || current.qrImageUrl || current.shopPhone) return;
  const qr = await QRCode.toBuffer('TalatLao DEMO - not a real bank account / ບໍ່ແມ່ນບັນຊີແທ້', { width: 480, margin: 2 });
  await paymentSettingRepository.save({
    bankName: 'BCEL (ທົດລອງ)',
    accountName: 'ຮ້ານ ຕະຫຼາດລາວ (ບັນຊີທົດລອງ)',
    accountNo: '000-12-00-12345678-001',
    qrImageUrl: await saveShopImage(qr, 'image/png'),
    instructions: 'ໂອນເງິນຕາມຍອດບິນ ແລ້ວອັບໂຫຼດສະລິບໃນໜ້ານີ້. (ຂໍ້ມູນທົດລອງ — ຢ່າໂອນເງິນແທ້)',
    shopPhone: '02012345678',
  });
  console.log('Demo payment details and QR added.');
}

// Product page content for the demo catalogue: a description per family and, per colour,
// a main photo plus two extra ones (drawn pictures in prisma/data/demo-images, not real photos).
const DESCRIPTIONS: Record<string, string> = {
  'ເສື້ອຢືດຄໍມົນ Cotton 100%': 'ເສື້ອຢືດຄໍມົນ ຜ້າ Cotton 100% ເນື້ອນຸ່ມ ໃສ່ສະບາຍ ລະບາຍອາກາດໄດ້ດີ ເໝາະກັບອາກາດຮ້ອນ.\n\n• ຜ້າໜາ 180 ແກຣມ ບໍ່ບາງ ບໍ່ຍານ\n• ຊັກເຄື່ອງໄດ້ ສີບໍ່ຕົກ\n• ຂະໜາດ M: ອົກ 38", ຍາວ 27" · L: ອົກ 40", ຍາວ 28" · XL: ອົກ 42", ຍາວ 29"\n\nແນະນຳ: ຊັກນ້ຳເຢັນ ແລະ ປີ້ນດ້ານໃນອອກກ່ອນຕາກ.',
  'ເສື້ອຢືດ Oversize': 'ເສື້ອຢືດ Oversize ຊົງຫຼວມ ໄຫຼ່ຕົກ ສະໄຕລ໌ເກົາຫຼີ ໃສ່ໄດ້ທັງຍິງ ແລະ ຊາຍ.\n\n• ຜ້າ Cotton ຜະສົມ ເນື້ອໜາ ທິ້ງຕົວສວຍ\n• Free size: ອົກ 46", ຍາວ 29" (ໃສ່ໄດ້ ນ້ຳໜັກ 45–80 ກິໂລ)\n• ເຂົ້າກັບໂສ້ງຢີນ ຫຼື ໂສ້ງຂາສັ້ນ',
  'ໂສ້ງຢີນຂາກະບອກ': 'ໂສ້ງຢີນຂາກະບອກ ຜ້າຢີນເນື້ອໜາ ຢືດໄດ້ເລັກນ້ອຍ ນຸ່ງສະບາຍທັງມື້.\n\n• ຊົງກະບອກຊື່ ເບິ່ງຂາຍາວ\n• ກະເປົາໜ້າ 2 ຫຼັງ 2\n• ໄຊສ໌ 30: ແອວ 30", ຍາວ 40" · ໄຊສ໌ 32: ແອວ 32", ຍາວ 41"\n\nແນະນຳ: ຊັກຄັ້ງທຳອິດແຍກຕ່າງຫາກ ເພາະສີຢີນອາດອອກເລັກນ້ອຍ.',
  'ໂສ້ງຂາສັ້ນຜ້າຮົ່ມ': 'ໂສ້ງຂາສັ້ນຜ້າຮົ່ມ ເບົາ ແຫ້ງໄວ ເໝາະໃສ່ຫຼິ້ນກິລາ ຫຼື ໃສ່ຢູ່ເຮືອນ.\n\n• ແອວຢາງຢືດ ມີເຊືອກຮູດ\n• ມີກະເປົາຂ້າງ 2 ໜ່ວຍ\n• Free size: ແອວ 28"–36"',
  'ໝວກແກັບປັກໂລໂກ້': 'ໝວກແກັບ ປັກໂລໂກ້ດ້ານໜ້າ ຜ້າ Cotton ໜາ ຊົງສວຍ ບໍ່ຍຸບ.\n\n• ສາຍປັບຂະໜາດດ້ານຫຼັງ (ຮອບຫົວ 54–60 ຊມ)\n• ມີຮູລະບາຍອາກາດ\n• ກັນແດດໄດ້ດີ',
  'ໝວກບັກເກັດ': 'ໝວກບັກເກັດ ຜ້າ Cotton ສີເບຈ ສະໄຕລ໌ມິນິມອນ ໃສ່ເທື່ອວ ຫຼື ໃສ່ປະຈຳວັນ.\n\n• ປີກກວ້າງ 6 ຊມ ກັນແດດຮອບດ້ານ\n• ພັບເກັບໃສ່ກະເປົາໄດ້\n• ຮອບຫົວ 56–58 ຊມ',
  'ກະເປົາຜ້າ Tote bag': 'ກະເປົາຜ້າ Tote bag ຜ້າແຄນວາສໜາ ໃສ່ເຄື່ອງໄດ້ຫຼາຍ ໃຊ້ແທນຖົງຢາງ.\n\n• ຂະໜາດ 38 × 40 ຊມ ໃສ່ໂນດບຸກ 14" ໄດ້\n• ມີກະເປົາໃນ 1 ໜ່ວຍ\n• ສາຍຍາວ ສະພາຍບ່າໄດ້',
  'ກະເປົາສະພາຍຂ້າງ': 'ກະເປົາສະພາຍຂ້າງ ຜ້າໄນລອນກັນນ້ຳ ນ້ຳໜັກເບົາ ໃສ່ໂທລະສັບ ກະເປົາເງິນ ແລະ ກະແຈ.\n\n• ຂະໜາດ 24 × 16 × 7 ຊມ\n• ສາຍປັບຄວາມຍາວໄດ້\n• ຊິບ YKK ທົນທານ',
};
// The rest of the 100 demo SKUs: families made of colours × sizes, bought in once 25 days ago.
// [name, category, picture shape, sku prefix, colours, sizes ('' = none), shop price, cost, pieces per SKU, description]
type Family = [string, string, string, string, string[], string[], number, number, number, string];
const EXTRA_FAMILIES: Family[] = [
  ['ເສື້ອຢືດຄໍວີ', 'ເສື້ອຢືດ', 'tshirt', 'TV', ['ຂາວ', 'ດຳ', 'ກົມທ່າ'], ['M', 'L', 'XL'], 119000, 48000, 40,
    'ເສື້ອຢືດຄໍວີ ຜ້າ Cotton ຜະສົມ Spandex ຢືດຕາມຕົວ ໃສ່ອອກງານ ຫຼື ໃສ່ຊ້ອນໃນເສື້ອນອກກໍສວຍ.\n\n• ຄໍວີເລິກພໍດີ ບໍ່ຍານ\n• M: ອົກ 37" · L: ອົກ 39" · XL: ອົກ 41"'],
  ['ເສື້ອໂປໂລ', 'ເສື້ອຢືດ', 'polo', 'PL', ['ຂາວ', 'ກົມທ່າ', 'ແດງ'], ['M', 'L', 'XL'], 189000, 82000, 30,
    'ເສື້ອໂປໂລ ຜ້າ Pique ລະບາຍອາກາດດີ ເໝາະໃສ່ໄປເຮັດວຽກ ຫຼື ຕີກ໊ອຟ.\n\n• ຄໍປົກ ມີກະດຸມ 2 ເມັດ\n• ປັກໂລໂກ້ຮ້ານໃຫ້ໄດ້ (ສັ່ງ 20 ໂຕຂຶ້ນໄປ)\n• M: ອົກ 39" · L: ອົກ 41" · XL: ອົກ 43"'],
  ['ເສື້ອຢືດເດັກ', 'ເສື້ອຢືດ', 'tshirt', 'TK', ['ບົວ', 'ຟ້າ'], ['S', 'M'], 69000, 26000, 35,
    'ເສື້ອຢືດເດັກ ຜ້າ Cotton 100% ອ່ອນໂຍນຕໍ່ຜິວເດັກ.\n\n• S: ອາຍຸ 3–5 ປີ · M: ອາຍຸ 6–8 ປີ\n• ຊັກເຄື່ອງໄດ້ ບໍ່ຫົດ'],
  ['ເສື້ອເຊີ້ດແຂນຍາວ Oxford', 'ເສື້ອແຂນຍາວ', 'longsleeve', 'SO', ['ຂາວ', 'ຟ້າ'], ['M', 'L', 'XL'], 259000, 115000, 25,
    'ເສື້ອເຊີ້ດແຂນຍາວ ຜ້າ Oxford ເນື້ອແໜ້ນ ລີດງ່າຍ ໃສ່ໄປການ ຫຼື ໃສ່ທຳມະດາກໍໄດ້.\n\n• ກະດຸມໜ້າ ມີກະເປົາເທິງເອິກ\n• M: ອົກ 40" · L: ອົກ 42" · XL: ອົກ 44"'],
  ['ເສື້ອຮູດດີ້', 'ເສື້ອແຂນຍາວ', 'hoodie', 'HD', ['ດຳ', 'ເທົາ', 'ກາກີ'], ['M', 'L', 'XL'], 299000, 128000, 20,
    'ເສື້ອຮູດດີ້ ຜ້າສຳລີດ້ານໃນນຸ່ມ ອົບອຸ່ນ ເໝາະກັບລະດູໜາວ ແລະ ຫ້ອງແອ.\n\n• ມີໝວກ ແລະ ເຊືອກຮູດ\n• ກະເປົາຈິງໂຈ້ດ້ານໜ້າ\n• M: ອົກ 42" · L: ອົກ 44" · XL: ອົກ 46"'],
  ['ເສື້ອກັນໜາວໄໝພົມ', 'ເສື້ອແຂນຍາວ', 'longsleeve', 'KN', ['ຄີມ', 'ນ້ຳຕານ'], ['Free size'], 239000, 98000, 18,
    'ເສື້ອກັນໜາວໄໝພົມ ຖັກລາຍໜາ ອົບອຸ່ນ ບໍ່ຄັນ.\n\n• Free size: ອົກ 44", ຍາວ 26"\n• ຊັກມືດ້ວຍນ້ຳເຢັນ ຕາກໃນຮົ່ມ'],
  ['ໂສ້ງສະແລັກ', 'ໂສ້ງ', 'jeans', 'SL', ['ດຳ', 'ກາກີ'], ['30', '32', '34'], 279000, 120000, 20,
    'ໂສ້ງສະແລັກຊົງສະລິມ ຜ້າບໍ່ຍັບງ່າຍ ໃສ່ໄປການ ຫຼື ງານລ້ຽງ.\n\n• ແອວມີຢາງຢືດຂ້າງ ນຸ່ງສະບາຍ\n• ໄຊສ໌ 30 / 32 / 34 = ແອວ (ນິ້ວ)'],
  ['ໂສ້ງຢີນຂາເດບ', 'ໂສ້ງ', 'jeans', 'JW', ['ຟ້າ'], ['28', '30', '32'], 349000, 160000, 25,
    'ໂສ້ງຢີນຂາເດບ ຊົງຫຼວມ ສະໄຕລ໌ວິນເທດ ໃສ່ໄດ້ທັງຍິງ ແລະ ຊາຍ.\n\n• ຜ້າຢີນ 12 oz ບໍ່ຢືດ\n• ໄຊສ໌ 28 / 30 / 32 = ແອວ (ນິ້ວ)'],
  ['ໂສ້ງວໍມ', 'ໂສ້ງ', 'jeans', 'JG', ['ເທົາ', 'ດຳ'], ['M', 'L', 'XL'], 159000, 62000, 30,
    'ໂສ້ງວໍມ ຜ້າສຳລີ ໃສ່ອອກກຳລັງກາຍ ຫຼື ໃສ່ຢູ່ເຮືອນ.\n\n• ແອວຢາງຢືດ ມີເຊືອກຮູດ\n• ປາຍຂາຈັ້ມ\n• M: ແອວ 26–30" · L: 30–34" · XL: 34–38"'],
  ['ກະໂປງພລີດ', 'ກະໂປງ ແລະ ຊຸດ', 'skirt', 'SK', ['ດຳ', 'ເບຈ'], ['S', 'M', 'L'], 189000, 76000, 22,
    'ກະໂປງພລີດ ຍາວຄຸມເຂົ່າ ຜ້າພລີດຖາວອນ ບໍ່ຕ້ອງລີດ.\n\n• ແອວຢາງຢືດດ້ານຫຼັງ\n• S: ແອວ 24–26" · M: 27–29" · L: 30–32"'],
  ['ຊຸດກະໂປງລາຍດອກ', 'ກະໂປງ ແລະ ຊຸດ', 'dress', 'DR', ['ບົວ', 'ຟ້າ'], ['S', 'M', 'L'], 329000, 140000, 15,
    'ຊຸດກະໂປງລາຍດອກ ຜ້າຊີຟອງມີຊັບໃນ ເບົາ ພິ້ວ ເໝາະໄປທ່ຽວ ຫຼື ງານລ້ຽງ.\n\n• ສາຍບ່າປັບໄດ້\n• ຊິບຫຼັງ\n• S: ອົກ 32" · M: ອົກ 34" · L: ອົກ 36"'],
  ['ໝວກແກັບຕາໜ່າງ', 'ໝວກ', 'cap', 'CM', ['ຂາວ', 'ກົມທ່າ', 'ແດງ'], [''], 129000, 45000, 25,
    'ໝວກແກັບຕາໜ່າງ ດ້ານຫຼັງລະບາຍອາກາດ ໃສ່ບໍ່ຮ້ອນຫົວ.\n\n• ສາຍແປະປັບຂະໜາດ (ຮອບຫົວ 55–60 ຊມ)'],
  ['ກະເປົາເປ້ໂນດບຸກ', 'ກະເປົາ', 'backpack', 'BP', ['ດຳ', 'ເທົາ', 'ກົມທ່າ'], [''], 389000, 175000, 15,
    'ກະເປົາເປ້ໃສ່ໂນດບຸກ ຜ້າກັນນ້ຳ ມີຊ່ອງບຸຟອງກັນກະທົບ.\n\n• ໃສ່ໂນດບຸກໄດ້ເຖິງ 15.6"\n• ມີຊ່ອງ USB ສຳລັບສາກໂທລະສັບ\n• ຂະໜາດ 30 × 45 × 15 ຊມ'],
  ['ກະເປົາຄາດເອວ', 'ກະເປົາ', 'sling', 'BW', ['ດຳ', 'ກາກີ'], [''], 149000, 60000, 25,
    'ກະເປົາຄາດເອວ / ຄາດອົກ ໃສ່ໂທລະສັບ ແລະ ກະເປົາເງິນ ຄ່ອງໂຕ.\n\n• ຊິບ 2 ຊ່ອງ\n• ສາຍປັບໄດ້ ຍາວສຸດ 120 ຊມ'],
  ['ເກີບຜ້າໃບ', 'ເກີບ', 'sneaker', 'SN', ['ຂາວ', 'ດຳ'], ['39', '40', '41', '42'], 459000, 210000, 12,
    'ເກີບຜ້າໃບ ພື້ນຢາງກັນລື່ນ ນ້ຳໜັກເບົາ ໃສ່ຍ່າງທັງມື້ບໍ່ເຈັບຕີນ.\n\n• ພື້ນໃນຖອດຊັກໄດ້\n• ໄຊສ໌ 39–42 (ຍາວຕີນ 24.5–26.5 ຊມ)\n\nແນະນຳ: ຖ້າຕີນກວ້າງ ໃຫ້ເອົາໃຫຍ່ຂຶ້ນ 1 ໄຊສ໌.'],
  ['ເກີບແຕະ', 'ເກີບ', 'sandal', 'SD', ['ດຳ', 'ນ້ຳຕານ'], ['40', '41', '42'], 129000, 50000, 20,
    'ເກີບແຕະ ສາຍໜັງທຽມ ພື້ນ EVA ນຸ່ມ ເບົາ ລຸຍນ້ຳໄດ້.\n\n• ໄຊສ໌ 40–42 (ຍາວຕີນ 25–26.5 ຊມ)'],
];
const COLOUR_CODES: Record<string, string> = {
  ຂາວ: 'WHT', ດຳ: 'BLK', ເທົາ: 'GRY', ຟ້າ: 'BLU', ເບຈ: 'BEG', ຄີມ: 'CRM', ກົມທ່າ: 'NVY', ແດງ: 'RED', ບົວ: 'PNK', ນ້ຳຕານ: 'BRN', ກາກີ: 'KHK',
};
const extraSkus = () => EXTRA_FAMILIES.flatMap(([name, category, , prefix, colours, sizes, price, cost, qty]) =>
  colours.flatMap((colour, c) => sizes.map((size, s) => ({
    sku: [prefix, COLOUR_CODES[colour], size.replace(/\s+/g, '')].filter(Boolean).join('-').toUpperCase(),
    name, category, colour, size, price, cost,
    // A little uneven, like a real shelf.
    qty: Math.max(0, qty - ((c * 7 + s * 5) % 11)),
  }))));

Object.assign(DESCRIPTIONS, Object.fromEntries(EXTRA_FAMILIES.map((f) => [f[0], f[9]])));

// Picture sets in prisma/data/demo-images: <shape>-<colour>-1..3.jpg (drawn pictures, not photos).
const SHAPES: Record<string, string> = {
  'ເສື້ອຢືດຄໍມົນ Cotton 100%': 'tshirt', 'ເສື້ອຢືດ Oversize': 'oversize', 'ໂສ້ງຢີນຂາກະບອກ': 'jeans', 'ໂສ້ງຂາສັ້ນຜ້າຮົ່ມ': 'shorts',
  'ໝວກແກັບປັກໂລໂກ້': 'cap', 'ໝວກບັກເກັດ': 'bucket', 'ກະເປົາຜ້າ Tote bag': 'tote', 'ກະເປົາສະພາຍຂ້າງ': 'sling',
  ...Object.fromEntries(EXTRA_FAMILIES.map((f) => [f[0], f[2]])),
};
const PICTURE_COLOURS: Record<string, string> = {
  ຂາວ: 'white', ດຳ: 'black', ເທົາ: 'grey', ຟ້າ: 'denim', ເບຈ: 'beige', ຄີມ: 'cream', ກົມທ່າ: 'navy', ແດງ: 'red', ບົວ: 'pink', ນ້ຳຕານ: 'brown', ກາກີ: 'khaki',
};

// The English shop: category names and, per family, [English name, English description].
const CATEGORY_EN: Record<string, string> = {
  ເສື້ອຢືດ: 'T-shirts', ໂສ້ງ: 'Trousers', ໝວກ: 'Hats', ກະເປົາ: 'Bags', ເສື້ອແຂນຍາວ: 'Long sleeves', 'ກະໂປງ ແລະ ຊຸດ': 'Skirts & dresses', ເກີບ: 'Shoes',
};
const ENGLISH: Record<string, [string, string]> = {
  'ເສື້ອຢືດຄໍມົນ Cotton 100%': ['Crew-neck T-shirt, 100% cotton', 'A soft 100% cotton crew-neck that breathes well in hot weather.\n\n• 180 gsm fabric, not see-through, keeps its shape\n• Machine washable, colour-fast\n• M: chest 38", length 27" · L: chest 40", length 28" · XL: chest 42", length 29"\n\nTip: wash cold and dry inside out.'],
  'ເສື້ອຢືດ Oversize': ['Oversize T-shirt', 'Loose, drop-shoulder Korean-style tee for men and women.\n\n• Thick cotton blend that drapes well\n• Free size: chest 46", length 29" (fits 45–80 kg)\n• Goes with jeans or shorts'],
  'ໂສ້ງຢີນຂາກະບອກ': ['Straight-leg jeans', 'Thick denim with a little stretch, comfortable all day.\n\n• Straight cut that lengthens the legs\n• Two front and two back pockets\n• Size 30: waist 30", length 40" · Size 32: waist 32", length 41"\n\nTip: wash separately the first time, the denim may bleed a little.'],
  'ໂສ້ງຂາສັ້ນຜ້າຮົ່ມ': ['Parachute shorts', 'Light, quick-drying shorts for sport or home.\n\n• Elastic waist with drawstring\n• Two side pockets\n• Free size: waist 28"–36"'],
  'ໝວກແກັບປັກໂລໂກ້': ['Embroidered logo cap', 'Thick cotton cap with an embroidered front logo that keeps its shape.\n\n• Adjustable back strap (head 54–60 cm)\n• Air holes\n• Good sun cover'],
  'ໝວກບັກເກັດ': ['Bucket hat', 'Minimal beige cotton bucket hat for trips or every day.\n\n• 6 cm brim, shade all round\n• Folds into a bag\n• Head 56–58 cm'],
  'ກະເປົາຜ້າ Tote bag': ['Canvas tote bag', 'Thick canvas tote that holds a lot, a good swap for plastic bags.\n\n• 38 × 40 cm, fits a 14" laptop\n• One inner pocket\n• Long handles for the shoulder'],
  'ກະເປົາສະພາຍຂ້າງ': ['Crossbody bag', 'Light, water-resistant nylon bag for phone, wallet and keys.\n\n• 24 × 16 × 7 cm\n• Adjustable strap\n• Durable YKK zips'],
  'ເສື້ອຢືດຄໍວີ': ['V-neck T-shirt', 'Cotton-spandex V-neck that follows the body, on its own or under a jacket.\n\n• Neckline not too deep, does not sag\n• M: chest 37" · L: chest 39" · XL: chest 41"'],
  'ເສື້ອໂປໂລ': ['Polo shirt', 'Breathable piqué polo for work or golf.\n\n• Collar with two buttons\n• Shop logo embroidery on request (20 pieces or more)\n• M: chest 39" · L: chest 41" · XL: chest 43"'],
  'ເສື້ອຢືດເດັກ': ['Kids T-shirt', '100% cotton, gentle on children\'s skin.\n\n• S: age 3–5 · M: age 6–8\n• Machine washable, does not shrink'],
  'ເສື້ອເຊີ້ດແຂນຍາວ Oxford': ['Oxford long-sleeve shirt', 'Dense Oxford cloth that irons easily, for the office or casual wear.\n\n• Button front with a chest pocket\n• M: chest 40" · L: chest 42" · XL: chest 44"'],
  'ເສື້ອຮູດດີ້': ['Hoodie', 'Soft brushed-inside hoodie, warm for cool evenings and air-conditioned rooms.\n\n• Hood with drawstring\n• Front kangaroo pocket\n• M: chest 42" · L: chest 44" · XL: chest 46"'],
  'ເສື້ອກັນໜາວໄໝພົມ': ['Knit sweater', 'Chunky knit sweater, warm and not itchy.\n\n• Free size: chest 44", length 26"\n• Hand wash cold, dry in the shade'],
  'ໂສ້ງສະແລັກ': ['Slim trousers', 'Slim-fit trousers in a crease-resistant fabric, for work or events.\n\n• Side-elastic waist for comfort\n• Sizes 30 / 32 / 34 = waist in inches'],
  'ໂສ້ງຢີນຂາເດບ': ['Wide-leg jeans', 'Loose vintage-style jeans for men and women.\n\n• 12 oz rigid denim\n• Sizes 28 / 30 / 32 = waist in inches'],
  'ໂສ້ງວໍມ': ['Joggers', 'Cotton joggers for exercise or home.\n\n• Elastic waist with drawstring\n• Cuffed ankles\n• M: waist 26–30" · L: 30–34" · XL: 34–38"'],
  'ກະໂປງພລີດ': ['Pleated skirt', 'Knee-length skirt with permanent pleats, no ironing needed.\n\n• Elastic back waist\n• S: waist 24–26" · M: 27–29" · L: 30–32"'],
  'ຊຸດກະໂປງລາຍດອກ': ['Floral dress', 'Light chiffon dress with lining, for trips or parties.\n\n• Adjustable straps\n• Back zip\n• S: chest 32" · M: chest 34" · L: chest 36"'],
  'ໝວກແກັບຕາໜ່າງ': ['Mesh cap', 'Cap with a mesh back that keeps the head cool.\n\n• Snap strap (head 55–60 cm)'],
  'ກະເປົາເປ້ໂນດບຸກ': ['Laptop backpack', 'Water-resistant backpack with a padded laptop sleeve.\n\n• Fits laptops up to 15.6"\n• USB port for charging a phone\n• 30 × 45 × 15 cm'],
  'ກະເປົາຄາດເອວ': ['Waist bag', 'Waist or chest bag for phone and wallet, easy to move with.\n\n• Two zip pockets\n• Adjustable strap up to 120 cm'],
  'ເກີບຜ້າໃບ': ['Canvas sneakers', 'Light sneakers with a non-slip rubber sole, comfortable to walk in all day.\n\n• Washable insole\n• Sizes 39–42 (foot length 24.5–26.5 cm)\n\nTip: for wide feet take one size up.'],
  'ເກີບແຕະ': ['Sandals', 'Faux-leather straps on a soft, light EVA sole that can get wet.\n\n• Sizes 40–42 (foot length 25–26.5 cm)'],
};

// Adds the extra demo SKUs that are missing (safe to run again), with one approved receiving bill for their stock.
async function seedExtraCatalogue(adminId: number, shopId: number) {
  const categoryId = new Map<string, number>();
  for (const [i, name] of CATEGORIES.entries()) {
    const existing = await prisma.category.findUnique({ where: { name } });
    categoryId.set(name, (existing ?? (await categoryRepository.create({ name, sortOrder: i }))).categoryId);
  }
  const wanted = extraSkus();
  const have = new Set((await prisma.product.findMany({ where: { sku: { in: wanted.map((w) => w.sku) } }, select: { sku: true } })).map((p) => p.sku));
  const lines: { productId: number; qty: number; costPerUnit: number }[] = [];
  for (const w of wanted.filter((x) => !have.has(x.sku))) {
    const p = await productRepository.create({ sku: w.sku, name: w.name, categoryId: categoryId.get(w.category), color: w.colour, colorEn: colorEnFor(w.colour), size: w.size || null, standardPrice: w.price, shopId } as any);
    if (w.qty > 0) lines.push({ productId: p.productId, qty: w.qty, costPerUnit: w.cost });
  }
  if (lines.length) {
    const bill = await new SaveStockImportUseCase(stockImportRepository).create({ lines, note: 'ສິນຄ້າໃໝ່ ເພີ່ມເຂົ້າຮ້ານ', shopId }, { userId: adminId, canSetCost: true });
    await new ReviewStockImportUseCase(stockImportRepository).approve(bill.importId, adminId);
    await prisma.stockImport.update({ where: { importId: bill.importId }, data: { createdAt: daysAgo(25, 9), approvedAt: daysAgo(25, 10) } });
  }
  console.log(`Demo catalogue: ${wanted.length - have.size} new SKUs added (${PRODUCTS.length + wanted.length} in the demo list).`);
}

// Safe to run again: only fills a description that is empty, and photos only for a colour that has none.
async function seedProductDetails() {
  const skus = [...PRODUCTS.map(([sku]) => sku), ...extraSkus().map((w) => w.sku)];
  const rows = await prisma.product.findMany({ where: { sku: { in: skus } }, orderBy: { productId: 'asc' } });
  const picture = (file: string) => saveProductImage(fs.readFileSync(path.join(__dirname, 'data', 'demo-images', file)), 'image/jpeg');
  let described = 0;
  let photographed = 0;
  for (const p of rows) {
    const description = DESCRIPTIONS[p.name];
    const [nameEn, descriptionEn] = ENGLISH[p.name] ?? [];
    const data = {
      ...(description && !p.description?.trim() ? { description } : {}),
      ...(nameEn && !p.nameEn?.trim() ? { nameEn } : {}),
      ...(descriptionEn && !p.descriptionEn?.trim() ? { descriptionEn } : {}),
    };
    if (Object.keys(data).length) {
      await prisma.product.update({ where: { productId: p.productId }, data });
      described += 1;
    }
  }
  // English category names, where none was typed yet.
  for (const [name, nameEn] of Object.entries(CATEGORY_EN)) {
    await prisma.category.updateMany({ where: { name, OR: [{ nameEn: null }, { nameEn: '' }] }, data: { nameEn } });
  }
  // One set of pictures per colour: the main photo on every variant, the two extras on the first one.
  const byColour = new Map<string, typeof rows>();
  for (const p of rows) {
    const key = `${p.name}|${p.color ?? ''}`;
    byColour.set(key, [...(byColour.get(key) ?? []), p]);
  }
  for (const variants of byColour.values()) {
    const shape = SHAPES[variants[0].name];
    const colour = PICTURE_COLOURS[variants[0].color ?? ''];
    if (!shape || !colour || variants.some((v) => v.imageUrl)) continue;
    if (await prisma.productImage.count({ where: { productId: { in: variants.map((v) => v.productId) } } })) continue;
    const set = `${shape}-${colour}`;
    const main = await picture(`${set}-1.jpg`);
    await prisma.product.updateMany({ where: { productId: { in: variants.map((v) => v.productId) } }, data: { imageUrl: main } });
    for (const [i, n] of [2, 3].entries()) await productRepository.addImage(variants[0].productId, await picture(`${set}-${n}.jpg`), i);
    photographed += 1;
  }
  console.log(`Demo product details: ${described} descriptions, photos for ${photographed} colours.`);
}

// Recent sales for the dashboard: a demo seeded weeks ago has nothing in "the last 14 days".
// Only when the last 10 days hold fewer than 10 bills. Goes through the real use-cases (stock, cost,
// totals stay right); a fixed pseudo-random sequence, so every run makes the same kind of month.
async function seedRecentSales(adminId: number, shopId: number) {
  const recent = await prisma.order.count({ where: { createdAt: { gte: daysAgo(10, 0) } } });
  if (recent >= 10) return;

  const asAdmin = { userId: adminId, role: 'admin' };
  const createOrder = new CreateOrderUseCase(orderRepository, pricingRepository, shippingRepository, couponRepository);
  const createPos = new CreatePosOrderUseCase(orderRepository, pricingRepository, shippingRepository, userRepository);
  const changeStatus = new ChangeOrderStatusUseCase(orderRepository);
  const customers = await prisma.user.findMany({ where: { username: { in: CUSTOMERS.map((c) => c.username) } } });
  const employee = await prisma.user.findUnique({ where: { username: 'demo_employee' } });
  let seed = 7;
  const rand = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  const pickOne = <T>(list: T[]) => list[Math.floor(rand() * list.length)]!;
  const COURIERS = ['anousith', 'hal', 'mixay'] as const;
  const FLOW = ['paid', 'confirmed', 'packed', 'shipped'] as const;
  let made = 0;

  for (let day = 29; day >= 0; day--) {
    // Busier at the weekend and towards the end of the month.
    const count = 1 + Math.floor(rand() * 3) + (day % 7 < 2 ? 1 : 0);
    for (let n = 0; n < count; n++) {
      const products = await prisma.product.findMany({ where: { isActive: true, stockQty: { gte: 8 } }, select: { productId: true } });
      if (!products.length) return;
      const lines = Array.from({ length: 1 + Math.floor(rand() * 3) }, () => ({ productId: pickOne(products).productId, qty: 1 + Math.floor(rand() * 2) }))
        .filter((l, i, all) => all.findIndex((x) => x.productId === l.productId) === i);
      const when = daysAgo(day, 9 + Math.floor(rand() * 11));
      try {
        let orderId: number;
        if (rand() < 0.25 && employee) {
          // A walk-in or WhatsApp bill keyed in at the shop, paid on the spot.
          const c = pickOne(customers);
          orderId = (await createPos.execute({ userId: employee.userId, role: 'employee', shopId, shopRole: 'staff' }, { customerId: c.userId, items: lines, courier: 'pickup', paid: true, staffNote: 'ສັ່ງທາງ WhatsApp' })).orderId;
          // Reports count a bill on the day it was paid: that day, not today.
          await prisma.order.update({ where: { orderId }, data: { paidAt: when } });
        } else {
          const c = pickOne(CUSTOMERS);
          const account = customers.find((u) => u.username === c.username);
          orderId = (await createOrder.execute(account ? { userId: account.userId, role: 'customer' } : {}, {
            items: lines, courier: pickOne([...COURIERS]), recipientName: c.fullName, contactPhone: c.phone,
            address: profileAddress(c), destinationBranch: `ສາຂາ${c.district}`,
          }))[0].orderId;
          // Older bills have travelled further along; today's may still wait for payment.
          const stop = day > 4 ? 'shipped' : day > 2 ? 'packed' : day > 0 ? 'confirmed' : rand() < 0.5 ? 'paid' : null;
          for (const status of FLOW) {
            if (!stop) break;
            await changeStatus.execute(orderId, asAdmin, { status, ...(status === 'shipped' ? { trackingNo: `AN${200000 + made}LA` } : {}) });
            if (status === stop) break;
          }
          if (stop) await prisma.order.update({ where: { orderId }, data: { paidAt: new Date(when.getTime() + 60 * 60 * 1000), slipStatus: 'verified' } });
        }
        await prisma.order.update({ where: { orderId }, data: { createdAt: when } });
        made += 1;
      } catch (err) {
        console.warn('Skipped one demo sale:', (err as Error).message);
      }
    }
  }
  console.log(`Demo recent sales: ${made} bills over the last 30 days.`);
}

// The demo shop everything below belongs to (marketplace: every product, bill and stock bill has a shop).
async function demoShop() {
  const existing = await prisma.shop.findFirst({ where: { deletedAt: null }, orderBy: { shopId: 'asc' } });
  if (existing) return existing;
  return prisma.shop.create({
    data: { name: 'ຂາຍດີ', nameEn: 'KhaiDee', slug: 'main-shop', isActive: true, planEndsAt: new Date(Date.now() + 90 * 86_400_000) },
  });
}

async function main() {
  await seedPaymentDetails();
  if (await prisma.user.findUnique({ where: { username: 'demo_employee' } })) {
    const firstAdmin = await prisma.user.findFirst({ where: { role: 'admin' }, orderBy: { userId: 'asc' } });
    const shop = await demoShop();
    if (firstAdmin) await seedExtraCatalogue(firstAdmin.userId, shop.shopId);
    await seedProductDetails();
    if (firstAdmin) await seedRecentSales(firstAdmin.userId, shop.shopId);
    console.log('Demo data is already there — only missing product details were filled in.');
    return;
  }
  const admin = await prisma.user.findFirst({ where: { role: 'admin' }, orderBy: { userId: 'asc' } });
  if (!admin) throw new Error('Run `npm run db:seed` first (it creates the admin).');
  const asAdmin = { userId: admin.userId, role: 'admin' };
  await shippingRepository.ensureDefaults();

  // ── Accounts ──
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const employee = await userRepository.create({ username: 'demo_employee', passwordHash, role: 'employee', fullName: 'ນ້ອງແກ້ວ (ພະນັກງານ)', phone: '02000000001' });
  await userRepository.create({ username: 'demo_pack', passwordHash, role: 'pack_team', fullName: 'ອ້າຍຕຸ້ຍ (ທີມແພັກ)', phone: '02000000002' });
  const shop = await demoShop();
  const shopId = shop.shopId;
  const packer = await prisma.user.findUniqueOrThrow({ where: { username: 'demo_pack' } });
  // Back-office rights come from the shop membership.
  await prisma.shopMember.createMany({ data: [
    { shopId, userId: employee.userId, role: 'staff' },
    { shopId, userId: packer.userId, role: 'pack_team' },
  ], skipDuplicates: true });
  const asEmployee = { userId: employee.userId, role: 'employee', shopId, shopRole: 'staff' };
  const customers = [];
  for (const c of CUSTOMERS) customers.push(await userRepository.create({ ...c, passwordHash, role: 'customer' }));
  const [souk, malee, vilay, somchai] = customers;

  // ── Catalogue ──
  const categoryId = new Map<string, number>();
  for (const [i, name] of CATEGORIES.entries()) {
    const existing = await prisma.category.findUnique({ where: { name } });
    categoryId.set(name, (existing ?? (await categoryRepository.create({ name, sortOrder: i }))).categoryId);
  }
  const product = new Map<string, number>();
  for (const [sku, name, category, color, size, price] of PRODUCTS) {
    const p = await productRepository.create({ sku, name, categoryId: categoryId.get(category), color, colorEn: colorEnFor(color), size: size || null, standardPrice: price, shopId } as any);
    product.set(sku, p.productId);
  }
  await seedExtraCatalogue(admin.userId, shopId);
  await seedProductDetails();

  // ── Stock in: a first big round 30 days ago, a second round 10 days ago (re-averages cost) ──
  const saveImport = new SaveStockImportUseCase(stockImportRepository);
  const reviewImport = new ReviewStockImportUseCase(stockImportRepository);
  const adminCost = { userId: admin.userId, canSetCost: true };
  const employeeCost = { userId: employee.userId, canSetCost: false };
  const firstRound = await saveImport.create({
    lines: PRODUCTS.filter((p) => p[7] > 0).map(([sku, , , , , , cost, qty]) => ({ productId: product.get(sku)!, qty, costPerUnit: cost })),
    note: 'ລັອດທຳອິດ ເປີດຮ້ານ',
    shopId,
  }, adminCost);
  await reviewImport.approve(firstRound.importId, admin.userId);
  const restock = [
    { productId: product.get('TS-WHT-M')!, qty: 60, costPerUnit: 52000 },
    { productId: product.get('TS-BLK-M')!, qty: 60, costPerUnit: 55000 },
  ];
  const secondRound = await saveImport.create({ lines: restock, note: 'ເຕີມເສື້ອຢືດຂາຍດີ', shopId }, employeeCost);
  // The employee leaves cost blank; the admin fills it in and approves.
  await saveImport.update(secondRound.importId, { lines: restock }, adminCost);
  await reviewImport.approve(secondRound.importId, admin.userId);
  // One still waiting for the admin (shows on the dashboard).
  await saveImport.create({ lines: [{ productId: product.get('BG-SLING-BLK')!, qty: 30 }], note: 'ຂອງເຂົ້າມື້ນີ້ ລໍແອັດມິນໃສ່ຕົ້ນທຶນ', shopId }, employeeCost);
  await prisma.stockImport.update({ where: { importId: firstRound.importId }, data: { createdAt: daysAgo(30, 9), approvedAt: daysAgo(30, 10) } });
  await prisma.stockImport.update({ where: { importId: secondRound.importId }, data: { createdAt: daysAgo(10, 9), approvedAt: daysAgo(10, 10) } });

  // ── Step prices: the wholesale customer pays less per piece the more they take ──
  for (const sku of ['TS-WHT-M', 'TS-WHT-L', 'TS-BLK-M', 'TS-BLK-XL']) {
    await pricingRepository.replaceTiers(vilay.userId, product.get(sku)!, [{ minQty: 1, price: 117000 }, { minQty: 10, price: 104000 }, { minQty: 50, price: 91000 }]);
  }
  await pricingRepository.replaceTiers(malee.userId, product.get('BG-TOTE-CRM')!, [{ minQty: 1, price: 105000 }]);

  // ── Orders ──
  const createOrder = new CreateOrderUseCase(orderRepository, pricingRepository, shippingRepository, couponRepository);
  const createPos = new CreatePosOrderUseCase(orderRepository, pricingRepository, shippingRepository, userRepository);
  const changeStatus = new ChangeOrderStatusUseCase(orderRepository);
  const updateBill = new UpdateBillUseCase(orderRepository, pricingRepository, shippingRepository);
  const line = (sku: string, qty: number) => ({ productId: product.get(sku)!, qty });
  const asCustomer = (c: { userId: number }) => ({ userId: c.userId, role: 'customer' });
  const shipTo = (c: typeof CUSTOMERS[number]) => ({
    recipientName: c.fullName, contactPhone: c.phone,
    address: profileAddress(c),
    // Demo branch named after the customer's district (couriers deliver branch to branch).
    destinationBranch: `ສາຂາ${c.district}`,
  });
  const guest = {
    recipientName: 'ນາງ ພອນສະຫວັນ (ບໍ່ເປັນສະມາຊິກ)', contactPhone: '02055554444',
    address: { detail: 'ຮ່ອມ 3', village: 'ດົງປ່າລານ', district: 'ສີສັດຕະນາກ', province: 'ນະຄອນຫຼວງວຽງຈັນ' },
    destinationBranch: 'ສາຂາສີສັດຕະນາກ',
  };

  // Walks an order along the status flow; `stop` is where it ends.
  const FLOW = ['paid', 'confirmed', 'packed', 'shipped'] as const;
  let tracking = 100000;
  const advance = async (orderId: number, stop: typeof FLOW[number] | 'pending_payment', when: Date) => {
    for (const status of FLOW) {
      if (stop === 'pending_payment') break;
      await changeStatus.execute(orderId, asAdmin, { status, ...(status === 'shipped' ? { trackingNo: `AN${++tracking}LA` } : {}) });
      if (status === stop) break;
    }
    const hours = (h: number) => new Date(when.getTime() + h * 60 * 60 * 1000);
    await prisma.order.update({
      where: { orderId },
      data: {
        createdAt: when,
        ...(stop !== 'pending_payment' ? { paidAt: hours(1), slipStatus: 'verified' } : {}),
        ...(['confirmed', 'packed', 'shipped'].includes(stop) ? { confirmedAt: hours(2) } : {}),
        ...(['packed', 'shipped'].includes(stop) ? { packedAt: hours(20) } : {}),
        ...(stop === 'shipped' ? { shippedAt: hours(26) } : {}),
      },
    });
  };

  const plan: { who: any; input: any; stop: typeof FLOW[number] | 'pending_payment'; days: number }[] = [
    { who: asCustomer(souk), input: { items: [line('TS-WHT-M', 2), line('HT-CAP-BLK', 1)], courier: 'anousith', ...shipTo(CUSTOMERS[0]) }, stop: 'shipped', days: 21 },
    { who: {}, input: { items: [line('PT-JEAN-30', 1)], courier: 'hal', ...guest, note: 'ຝາກໃສ່ຖົງກັນນ້ຳນຳເດີ້' }, stop: 'shipped', days: 18 },
    { who: asCustomer(vilay), input: { items: [line('TS-BLK-M', 30), line('TS-WHT-L', 20)], courier: 'mixay', ...shipTo(CUSTOMERS[2]) }, stop: 'shipped', days: 15 },
    { who: asCustomer(malee), input: { items: [line('BG-TOTE-CRM', 2), line('TS-OVS-GRY', 1)], courier: 'anousith', ...shipTo(CUSTOMERS[1]) }, stop: 'shipped', days: 12 },
    { who: asCustomer(somchai), input: { items: [line('PT-SHORT-BLK', 3)], courier: 'hal', ...shipTo(CUSTOMERS[3]) }, stop: 'shipped', days: 9 },
    { who: asCustomer(vilay), input: { items: [line('TS-BLK-XL', 12), line('TS-WHT-M', 12)], courier: 'mixay', ...shipTo(CUSTOMERS[2]) }, stop: 'shipped', days: 6 },
    { who: {}, input: { items: [line('HT-BUCKET-BEG', 1), line('BG-TOTE-CRM', 1)], courier: 'hal', ...guest }, stop: 'packed', days: 3 },
    { who: asCustomer(malee), input: { items: [line('PT-JEAN-32', 1)], courier: 'mixay', ...shipTo(CUSTOMERS[1]), shippingAddress: undefined }, stop: 'confirmed', days: 1 },
    { who: asCustomer(souk), input: { items: [line('TS-OVS-GRY', 2)], courier: 'anousith', recipientName: 'ແມ່ຂອງສຸກສະຫວັນ', contactPhone: '02059998888', shippingAddress: 'ບ້ານນາໄຊ ເມືອງໂພນໂຮງ ແຂວງວຽງຈັນ', destinationBranch: 'ສາຂາໂພນໂຮງ' }, stop: 'paid', days: 0 },
    { who: {}, input: { items: [line('TS-BLK-M', 1)], courier: 'anousith', ...guest }, stop: 'pending_payment', days: 0 },
  ];

  const orders: number[] = [];
  for (const p of plan) {
    const [order] = await createOrder.execute(p.who, p.input);
    await advance(order.orderId, p.stop, daysAgo(p.days, 10 + (orders.length % 8)));
    orders.push(order.orderId);
  }

  // Promotion "buy 3 get 1": the customer ordered 4, the employee makes one of them free.
  const [promo] = await createOrder.execute(asCustomer(malee), { items: [line('TS-BLK-M', 4)], courier: 'anousith', ...shipTo(CUSTOMERS[1]) });
  const promoLine = promo.items[0];
  await updateBill.execute(promo.orderId, asEmployee, {
    items: [
      { itemId: promoLine.itemId, productId: promoLine.productId, qty: 3 },
      { productId: promoLine.productId, qty: 1, unitPrice: 0, status: 'freebie', note: 'ໂປຣ 3 ແຖມ 1' },
    ],
    staffNote: 'ໂປຣ 3 ແຖມ 1',
  });
  await advance(promo.orderId, 'paid', daysAgo(0, 9));

  // A WhatsApp order keyed in by the employee, paid at once.
  const pos = await createPos.execute(asEmployee, { customerId: vilay.userId, items: [line('TS-WHT-M', 10)], courier: 'mixay', paid: true, staffNote: 'ສັ່ງທາງ WhatsApp' });
  await prisma.order.update({ where: { orderId: pos.orderId }, data: { createdAt: daysAgo(2, 15), paidAt: daysAgo(2, 15) } });

  // One cancelled order: its stock went back on the shelf.
  const [cancelled] = await createOrder.execute({}, { items: [line('HT-CAP-BLK', 2)], courier: 'anousith', ...guest });
  await changeStatus.execute(cancelled.orderId, asAdmin, { status: 'cancelled' });
  await prisma.order.update({ where: { orderId: cancelled.orderId }, data: { createdAt: daysAgo(5, 13) } });

  // ── Money ──
  await reportRepository.addAdjustment({ type: 'opening', amount: 80000000, note: 'ເງິນທຶນເປີດຮ້ານ', occurredAt: daysAgo(31, 9), shopId }, admin.userId);
  const expenses: [string, number, string, number, boolean][] = [
    ['ຄ່າເຊົ່າໜ້າຮ້ານ', 5200000, 'rent', 28, true],
    ['ຄ່າໄຟເດືອນນີ້', 950000, 'electricity', 7, true],
    ['ຊື້ກ່ອງ ແລະ ເທບແພັກເຄື່ອງ', 400000, 'supplies', 4, true],
    ['ຄ່ານ້ຳ', 120000, 'water', 2, false], // employee's, still waiting for approval
  ];
  for (const [title, amount, category, days, approved] of expenses) {
    const row = await expenseRepository.create({ title, amount, category, shopId }, approved ? admin.userId : employee.userId, approved);
    await prisma.expense.update({ where: { expenseId: row.expenseId }, data: { createdAt: daysAgo(days, 16), ...(approved ? { approvedAt: daysAgo(days, 17) } : {}) } });
  }

  console.log(`Demo data created. Accounts (password "${DEMO_PASSWORD}"): demo_employee, demo_pack, ${CUSTOMERS.map((c) => c.username).join(', ')}`);
}

main()
  .catch((err) => { console.error(err); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());

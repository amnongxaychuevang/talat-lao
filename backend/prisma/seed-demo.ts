// Demo shop for the dev database: staff, customers, products, stock, prices, orders
// in every status, expenses and cash, spread over the last few weeks.
// Goes through the real use-cases so stock, cost and totals stay consistent.
// Run after `npm run db:seed`:  npm run db:seed:demo   (does nothing if already seeded)
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import prisma from '../src/infrastructure/database/PrismaClient';
import userRepository from '../src/infrastructure/repositories/UserRepository';
import categoryRepository from '../src/infrastructure/repositories/CategoryRepository';
import productRepository from '../src/infrastructure/repositories/ProductRepository';
import pricingRepository from '../src/infrastructure/repositories/PricingRepository';
import shippingRepository from '../src/infrastructure/repositories/ShippingRepository';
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

const CATEGORIES = ['ເສື້ອຢືດ', 'ໂສ້ງ', 'ໝວກ', 'ກະເປົາ'];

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

// Three customers in Laos and one in Thailand, so both address forms are shown.
const CUSTOMERS = [
  { username: 'souksavanh', fullName: 'ສຸກສະຫວັນ ພົມມະຈັນ', phone: '02055512345', country: 'LA' as const, addressDetail: 'ເຮືອນເລກ 12 ໜ່ວຍ 5', village: 'ໂພນສີນວນ', district: 'ສີສັດຕະນາກ', province: 'ນະຄອນຫຼວງວຽງຈັນ' },
  { username: 'malee', fullName: 'ມາລີ ແກ້ວມະນີ', phone: '02099876543', country: 'LA' as const, addressDetail: 'ໃກ້ຕະຫຼາດເຊົ້າ', village: 'ວັດແສນ', district: 'ຫຼວງພະບາງ', province: 'ຫຼວງພະບາງ' },
  { username: 'vilay_shop', fullName: 'ຮ້ານວິໄລການຄ້າ (ລູກຄ້າສົ່ງ)', phone: '02077771111', country: 'LA' as const, addressDetail: 'ຖະໜົນ 13 ໃຕ້', village: 'ໂພນສະອາດ', district: 'ໄກສອນ ພົມວິຫານ', province: 'ສະຫວັນນະເຂດ' },
  { username: 'somchai', fullName: 'สมชาย ใจดี', phone: '0812345678', country: 'TH' as const, addressDetail: '99/1 ถ.สีลม', province: 'กรุงเทพมหานคร', district: 'บางรัก', subDistrict: 'สีลม', zipcode: '10500' },
];

async function main() {
  if (await prisma.user.findUnique({ where: { username: 'demo_employee' } })) {
    console.log('Demo data is already there — nothing to do.');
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
  const asEmployee = { userId: employee.userId, role: 'employee' };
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
    const p = await productRepository.create({ sku, name, categoryId: categoryId.get(category), color, size: size || null, standardPrice: price } as any);
    product.set(sku, p.productId);
  }

  // ── Stock in: a first big round 30 days ago, a second round 10 days ago (re-averages cost) ──
  const saveImport = new SaveStockImportUseCase(stockImportRepository);
  const reviewImport = new ReviewStockImportUseCase(stockImportRepository);
  const adminCost = { userId: admin.userId, canSetCost: true };
  const employeeCost = { userId: employee.userId, canSetCost: false };
  const firstRound = await saveImport.create({
    lines: PRODUCTS.filter((p) => p[7] > 0).map(([sku, , , , , , cost, qty]) => ({ productId: product.get(sku)!, qty, costPerUnit: cost })),
    note: 'ລັອດທຳອິດ ເປີດຮ້ານ',
  }, adminCost);
  await reviewImport.approve(firstRound.importId, admin.userId);
  const restock = [
    { productId: product.get('TS-WHT-M')!, qty: 60, costPerUnit: 52000 },
    { productId: product.get('TS-BLK-M')!, qty: 60, costPerUnit: 55000 },
  ];
  const secondRound = await saveImport.create({ lines: restock, note: 'ເຕີມເສື້ອຢືດຂາຍດີ' }, employeeCost);
  // The employee leaves cost blank; the admin fills it in and approves.
  await saveImport.update(secondRound.importId, { lines: restock }, adminCost);
  await reviewImport.approve(secondRound.importId, admin.userId);
  // One still waiting for the admin (shows on the dashboard).
  await saveImport.create({ lines: [{ productId: product.get('BG-SLING-BLK')!, qty: 30 }], note: 'ຂອງເຂົ້າມື້ນີ້ ລໍແອັດມິນໃສ່ຕົ້ນທຶນ' }, employeeCost);
  await prisma.stockImport.update({ where: { importId: firstRound.importId }, data: { createdAt: daysAgo(30, 9), approvedAt: daysAgo(30, 10) } });
  await prisma.stockImport.update({ where: { importId: secondRound.importId }, data: { createdAt: daysAgo(10, 9), approvedAt: daysAgo(10, 10) } });

  // ── Step prices: the wholesale customer pays less per piece the more they take ──
  for (const sku of ['TS-WHT-M', 'TS-WHT-L', 'TS-BLK-M', 'TS-BLK-XL']) {
    await pricingRepository.replaceTiers(vilay.userId, product.get(sku)!, [{ minQty: 1, price: 117000 }, { minQty: 10, price: 104000 }, { minQty: 50, price: 91000 }]);
  }
  await pricingRepository.replaceTiers(malee.userId, product.get('BG-TOTE-CRM')!, [{ minQty: 1, price: 105000 }]);

  // ── Orders ──
  const createOrder = new CreateOrderUseCase(orderRepository, pricingRepository, shippingRepository);
  const createPos = new CreatePosOrderUseCase(orderRepository, pricingRepository, shippingRepository, userRepository);
  const changeStatus = new ChangeOrderStatusUseCase(orderRepository);
  const updateBill = new UpdateBillUseCase(orderRepository, pricingRepository, shippingRepository);
  const line = (sku: string, qty: number) => ({ productId: product.get(sku)!, qty });
  const asCustomer = (c: { userId: number }) => ({ userId: c.userId, role: 'customer' });
  const shipTo = (c: typeof CUSTOMERS[number]) => ({
    recipientName: c.fullName, contactPhone: c.phone,
    address: profileAddress(c),
  });
  const guest = {
    recipientName: 'ນາງ ພອນສະຫວັນ (ບໍ່ເປັນສະມາຊິກ)', contactPhone: '02055554444',
    address: { country: 'LA' as const, detail: 'ຮ່ອມ 3', village: 'ດົງປ່າລານ', district: 'ສີສັດຕະນາກ', province: 'ນະຄອນຫຼວງວຽງຈັນ' },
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
    { who: asCustomer(souk), input: { items: [line('TS-OVS-GRY', 2)], courier: 'anousith', recipientName: 'ແມ່ຂອງສຸກສະຫວັນ', contactPhone: '02059998888', shippingAddress: 'ບ້ານນາໄຊ ເມືອງໂພນໂຮງ ແຂວງວຽງຈັນ' }, stop: 'paid', days: 0 },
    { who: {}, input: { items: [line('TS-BLK-M', 1)], courier: 'anousith', ...guest }, stop: 'pending_payment', days: 0 },
  ];

  const orders: number[] = [];
  for (const p of plan) {
    const order = await createOrder.execute(p.who, p.input);
    await advance(order.orderId, p.stop, daysAgo(p.days, 10 + (orders.length % 8)));
    orders.push(order.orderId);
  }

  // Promotion "buy 3 get 1": the customer ordered 4, the employee makes one of them free.
  const promo = await createOrder.execute(asCustomer(malee), { items: [line('TS-BLK-M', 4)], courier: 'anousith', ...shipTo(CUSTOMERS[1]) });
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
  const cancelled = await createOrder.execute({}, { items: [line('HT-CAP-BLK', 2)], courier: 'anousith', ...guest });
  await changeStatus.execute(cancelled.orderId, asAdmin, { status: 'cancelled' });
  await prisma.order.update({ where: { orderId: cancelled.orderId }, data: { createdAt: daysAgo(5, 13) } });

  // ── Money ──
  await reportRepository.addAdjustment({ type: 'opening', amount: 80000000, note: 'ເງິນທຶນເປີດຮ້ານ', occurredAt: daysAgo(31, 9) }, admin.userId);
  const expenses: [string, number, string, number, boolean][] = [
    ['ຄ່າເຊົ່າໜ້າຮ້ານ', 5200000, 'rent', 28, true],
    ['ຄ່າໄຟເດືອນນີ້', 950000, 'electricity', 7, true],
    ['ຊື້ກ່ອງ ແລະ ເທບແພັກເຄື່ອງ', 400000, 'supplies', 4, true],
    ['ຄ່ານ້ຳ', 120000, 'water', 2, false], // employee's, still waiting for approval
  ];
  for (const [title, amount, category, days, approved] of expenses) {
    const row = await expenseRepository.create({ title, amount, category }, approved ? admin.userId : employee.userId, approved);
    await prisma.expense.update({ where: { expenseId: row.expenseId }, data: { createdAt: daysAgo(days, 16), ...(approved ? { approvedAt: daysAgo(days, 17) } : {}) } });
  }

  console.log(`Demo data created. Accounts (password "${DEMO_PASSWORD}"): demo_employee, demo_pack, ${CUSTOMERS.map((c) => c.username).join(', ')}`);
}

main()
  .catch((err) => { console.error(err); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());

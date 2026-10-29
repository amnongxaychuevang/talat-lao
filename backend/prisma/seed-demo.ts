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
import SaveStockImportUseCase from '../src/application/use-cases/stock/SaveStockImportUseCase';
import ReviewStockImportUseCase from '../src/application/use-cases/stock/ReviewStockImportUseCase';

const DEMO_PASSWORD = 'demo1234';
const DAY = 24 * 60 * 60 * 1000;
// A shop-clock time n days back; "today" never lands in the future (it would look like new activity).
const daysAgo = (n: number, hour = 11) => {
  const at = new Date(Date.now() - n * DAY - (Date.now() % DAY) + (hour - 7) * 60 * 60 * 1000);
  return at > new Date() ? new Date(Date.now() - (60 - hour) * 60 * 1000) : at;
};

const CATEGORIES = ['เสื้อยืด', 'กางเกง', 'หมวก', 'กระเป๋า'];

// [sku, name, category, color, size, shop price, cost, qty bought in]
const PRODUCTS: [string, string, string, string, string, number, number, number][] = [
  ['TS-WHT-M', 'เสื้อยืดคอกลม Cotton 100%', 'เสื้อยืด', 'ขาว', 'M', 199, 85, 120],
  ['TS-WHT-L', 'เสื้อยืดคอกลม Cotton 100%', 'เสื้อยืด', 'ขาว', 'L', 199, 85, 100],
  ['TS-BLK-M', 'เสื้อยืดคอกลม Cotton 100%', 'เสื้อยืด', 'ดำ', 'M', 199, 88, 120],
  ['TS-BLK-XL', 'เสื้อยืดคอกลม Cotton 100%', 'เสื้อยืด', 'ดำ', 'XL', 219, 92, 60],
  ['TS-OVS-GRY', 'เสื้อยืด Oversize', 'เสื้อยืด', 'เทา', 'Free size', 259, 110, 80],
  ['PT-JEAN-30', 'กางเกงยีนส์ขากระบอก', 'กางเกง', 'น้ำเงิน', '30', 590, 290, 40],
  ['PT-JEAN-32', 'กางเกงยีนส์ขากระบอก', 'กางเกง', 'น้ำเงิน', '32', 590, 290, 40],
  ['PT-SHORT-BLK', 'กางเกงขาสั้นผ้าร่ม', 'กางเกง', 'ดำ', 'Free size', 159, 60, 90],
  ['HT-CAP-BLK', 'หมวกแก๊ปปักโลโก้', 'หมวก', 'ดำ', '', 249, 95, 50],
  ['HT-BUCKET-BEG', 'หมวกบักเก็ต', 'หมวก', 'เบจ', '', 229, 90, 3],
  ['BG-TOTE-CRM', 'กระเป๋าผ้า Tote bag', 'กระเป๋า', 'ครีม', '', 179, 65, 70],
  ['BG-SLING-BLK', 'กระเป๋าสะพายข้าง', 'กระเป๋า', 'ดำ', '', 399, 180, 0], // sold out: shows grey in the shop
];

const CUSTOMERS = [
  { username: 'somchai', fullName: 'สมชาย ใจดี', phone: '0812345678', addressDetail: '99/1 ถ.สีลม', province: 'กรุงเทพมหานคร', district: 'บางรัก', subDistrict: 'สีลม', zipcode: '10500' },
  { username: 'malee', fullName: 'มาลี รักสวย', phone: '0898765432', addressDetail: '12 หมู่ 3', province: 'เชียงใหม่', district: 'เมืองเชียงใหม่', subDistrict: 'ศรีภูมิ', zipcode: '50200' },
  { username: 'wichai_shop', fullName: 'ร้านวิชัยการค้า (ลูกค้าส่ง)', phone: '0861112222', addressDetail: '45/7 ถ.มิตรภาพ', province: 'ขอนแก่น', district: 'เมืองขอนแก่น', subDistrict: 'ในเมือง', zipcode: '40000' },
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
  const employee = await userRepository.create({ username: 'demo_employee', passwordHash, role: 'employee', fullName: 'น้องแนน (พนักงาน)', phone: '0800000001' });
  await userRepository.create({ username: 'demo_pack', passwordHash, role: 'pack_team', fullName: 'พี่ต้น (ทีมแพ็ค)', phone: '0800000002' });
  const asEmployee = { userId: employee.userId, role: 'employee' };
  const customers = [];
  for (const c of CUSTOMERS) customers.push(await userRepository.create({ ...c, passwordHash, role: 'customer' }));
  const [somchai, malee, wichai] = customers;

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
    note: 'ล็อตแรก เปิดร้าน',
  }, adminCost);
  await reviewImport.approve(firstRound.importId, admin.userId);
  const restock = [
    { productId: product.get('TS-WHT-M')!, qty: 60, costPerUnit: 80 },
    { productId: product.get('TS-BLK-M')!, qty: 60, costPerUnit: 84 },
  ];
  const secondRound = await saveImport.create({ lines: restock, note: 'เติมเสื้อยืดขายดี' }, employeeCost);
  // The employee leaves cost blank; the admin fills it in and approves.
  await saveImport.update(secondRound.importId, { lines: restock }, adminCost);
  await reviewImport.approve(secondRound.importId, admin.userId);
  // One still waiting for the admin (shows on the dashboard).
  await saveImport.create({ lines: [{ productId: product.get('BG-SLING-BLK')!, qty: 30 }], note: 'ของเข้าวันนี้ รอแอดมินใส่ต้นทุน' }, employeeCost);
  await prisma.stockImport.update({ where: { importId: firstRound.importId }, data: { createdAt: daysAgo(30, 9), approvedAt: daysAgo(30, 10) } });
  await prisma.stockImport.update({ where: { importId: secondRound.importId }, data: { createdAt: daysAgo(10, 9), approvedAt: daysAgo(10, 10) } });

  // ── Step prices: the wholesale customer pays less per piece the more they take ──
  for (const sku of ['TS-WHT-M', 'TS-WHT-L', 'TS-BLK-M', 'TS-BLK-XL']) {
    await pricingRepository.replaceTiers(wichai.userId, product.get(sku)!, [{ minQty: 1, price: 180 }, { minQty: 10, price: 160 }, { minQty: 50, price: 140 }]);
  }
  await pricingRepository.replaceTiers(malee.userId, product.get('BG-TOTE-CRM')!, [{ minQty: 1, price: 159 }]);

  // ── Orders ──
  const createOrder = new CreateOrderUseCase(orderRepository, pricingRepository, shippingRepository);
  const createPos = new CreatePosOrderUseCase(orderRepository, pricingRepository, shippingRepository, userRepository);
  const changeStatus = new ChangeOrderStatusUseCase(orderRepository);
  const updateBill = new UpdateBillUseCase(orderRepository, pricingRepository, shippingRepository);
  const line = (sku: string, qty: number) => ({ productId: product.get(sku)!, qty });
  const asCustomer = (c: { userId: number }) => ({ userId: c.userId, role: 'customer' });
  const shipTo = (c: typeof CUSTOMERS[number]) => ({
    recipientName: c.fullName, contactPhone: c.phone,
    address: { detail: c.addressDetail, subDistrict: c.subDistrict, district: c.district, province: c.province, zipcode: c.zipcode },
  });
  const guest = {
    recipientName: 'คุณแพรวา (ไม่เป็นสมาชิก)', contactPhone: '0954443333',
    address: { detail: '88 ซ.ลาดพร้าว 101', subDistrict: 'คลองจั่น', district: 'บางกะปิ', province: 'กรุงเทพมหานคร', zipcode: '10240' },
  };

  // Walks an order along the status flow; `stop` is where it ends.
  const FLOW = ['paid', 'confirmed', 'packed', 'shipped'] as const;
  let tracking = 100000;
  const advance = async (orderId: number, stop: typeof FLOW[number] | 'pending_payment', when: Date) => {
    for (const status of FLOW) {
      if (stop === 'pending_payment') break;
      await changeStatus.execute(orderId, asAdmin, { status, ...(status === 'shipped' ? { trackingNo: `TH${++tracking}JT` } : {}) });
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
    { who: asCustomer(somchai), input: { items: [line('TS-WHT-M', 2), line('HT-CAP-BLK', 1)], courier: 'jt', ...shipTo(CUSTOMERS[0]) }, stop: 'shipped', days: 21 },
    { who: {}, input: { items: [line('PT-JEAN-30', 1)], courier: 'flash', ...guest, note: 'ฝากใส่ถุงกันน้ำด้วยค่ะ' }, stop: 'shipped', days: 18 },
    { who: asCustomer(wichai), input: { items: [line('TS-BLK-M', 30), line('TS-WHT-L', 20)], courier: 'kerry', ...shipTo(CUSTOMERS[2]) }, stop: 'shipped', days: 15 },
    { who: asCustomer(malee), input: { items: [line('BG-TOTE-CRM', 2), line('TS-OVS-GRY', 1)], courier: 'jt', ...shipTo(CUSTOMERS[1]) }, stop: 'shipped', days: 12 },
    { who: asCustomer(somchai), input: { items: [line('PT-SHORT-BLK', 3)], courier: 'jt', ...shipTo(CUSTOMERS[0]) }, stop: 'shipped', days: 9 },
    { who: asCustomer(wichai), input: { items: [line('TS-BLK-XL', 12), line('TS-WHT-M', 12)], courier: 'kerry', ...shipTo(CUSTOMERS[2]) }, stop: 'shipped', days: 6 },
    { who: {}, input: { items: [line('HT-BUCKET-BEG', 1), line('BG-TOTE-CRM', 1)], courier: 'flash', ...guest }, stop: 'packed', days: 3 },
    { who: asCustomer(malee), input: { items: [line('PT-JEAN-32', 1)], courier: 'flash', ...shipTo(CUSTOMERS[1]), shippingAddress: undefined }, stop: 'confirmed', days: 1 },
    { who: asCustomer(somchai), input: { items: [line('TS-OVS-GRY', 2)], courier: 'jt', recipientName: 'คุณแม่สมชาย', contactPhone: '0819998888', shippingAddress: '7 หมู่ 2 ต.บ้านใหม่ อ.เมือง จ.นครราชสีมา 30000' }, stop: 'paid', days: 0 },
    { who: {}, input: { items: [line('TS-BLK-M', 1)], courier: 'jt', ...guest }, stop: 'pending_payment', days: 0 },
  ];

  const orders: number[] = [];
  for (const p of plan) {
    const order = await createOrder.execute(p.who, p.input);
    await advance(order.orderId, p.stop, daysAgo(p.days, 10 + (orders.length % 8)));
    orders.push(order.orderId);
  }

  // Promotion "buy 3 get 1": the customer ordered 4, the employee makes one of them free.
  const promo = await createOrder.execute(asCustomer(malee), { items: [line('TS-BLK-M', 4)], courier: 'jt', ...shipTo(CUSTOMERS[1]) });
  const promoLine = promo.items[0];
  await updateBill.execute(promo.orderId, asEmployee, {
    items: [
      { itemId: promoLine.itemId, productId: promoLine.productId, qty: 3 },
      { productId: promoLine.productId, qty: 1, unitPrice: 0, status: 'freebie', note: 'โปร 3 แถม 1' },
    ],
    staffNote: 'โปร 3 แถม 1',
  });
  await advance(promo.orderId, 'paid', daysAgo(0, 9));

  // A LINE order keyed in by the employee, paid at once.
  const pos = await createPos.execute(asEmployee, { customerId: wichai.userId, items: [line('TS-WHT-M', 10)], courier: 'kerry', paid: true, staffNote: 'สั่งทาง LINE' });
  await prisma.order.update({ where: { orderId: pos.orderId }, data: { createdAt: daysAgo(2, 15), paidAt: daysAgo(2, 15) } });

  // One cancelled order: its stock went back on the shelf.
  const cancelled = await createOrder.execute({}, { items: [line('HT-CAP-BLK', 2)], courier: 'jt', ...guest });
  await changeStatus.execute(cancelled.orderId, asAdmin, { status: 'cancelled' });
  await prisma.order.update({ where: { orderId: cancelled.orderId }, data: { createdAt: daysAgo(5, 13) } });

  // ── Money ──
  await reportRepository.addAdjustment({ type: 'opening', amount: 120000, note: 'เงินทุนเปิดร้าน', occurredAt: daysAgo(31, 9) }, admin.userId);
  const expenses: [string, number, string, number, boolean][] = [
    ['ค่าเช่าหน้าร้าน', 8000, 'rent', 28, true],
    ['ค่าไฟเดือนนี้', 1450, 'electricity', 7, true],
    ['ซื้อกล่องและเทปแพ็คของ', 620, 'supplies', 4, true],
    ['ค่าน้ำ', 180, 'water', 2, false], // employee's, still waiting for approval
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

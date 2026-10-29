import orderRepository from '../../infrastructure/repositories/OrderRepository';
import userRepository from '../../infrastructure/repositories/UserRepository';
import expenseRepository from '../../infrastructure/repositories/ExpenseRepository';
import reportRepository from '../../infrastructure/repositories/ReportRepository';
import auditLogRepository from '../../infrastructure/repositories/AuditLogRepository';
import { presentOrder } from '../../application/presenters/OrderPresenter';
import { buildWorkbook, sendWorkbook, exportLang, L, type ExportColumn, type ExportLang, type Label } from '../../infrastructure/export/excel';
import { parseRange } from '../../domain/shopTime';
import { ROLES } from '../../domain/roles';
import { fail } from '../../domain/errors';

// Excel exports (admin only: they hold phones, addresses, cost and profit).
// Each uses the same filters as its screen and writes one audit-log entry.

const MAX_ROWS = 20000;

const ORDER_STATUS: Record<string, Label> = {
  pending_payment: L('รอชำระเงิน', 'ລໍຖ້າຊຳລະ', 'Waiting for payment'), paid: L('ชำระแล้ว', 'ຊຳລະແລ້ວ', 'Paid'),
  confirmed: L('ส่งให้ทีมแพ็ค', 'ສົ່ງໃຫ້ທີມແພັກ', 'Sent to packing'), packed: L('แพ็คแล้ว', 'ແພັກແລ້ວ', 'Packed'),
  shipped: L('จัดส่งแล้ว', 'ຈັດສົ່ງແລ້ວ', 'Shipped'), pack_failed: L('แพ็คไม่สำเร็จ', 'ແພັກບໍ່ສຳເລັດ', 'Packing problem'),
  cancelled: L('ยกเลิก', 'ຍົກເລີກ', 'Cancelled'),
};
const APPROVAL: Record<string, Label> = {
  pending: L('รออนุมัติ', 'ລໍຖ້າອະນຸມັດ', 'Waiting'), approved: L('อนุมัติแล้ว', 'ອະນຸມັດແລ້ວ', 'Approved'), rejected: L('ไม่อนุมัติ', 'ບໍ່ອະນຸມັດ', 'Rejected'),
};
const EXPENSE_CATEGORY: Record<string, Label> = {
  salary: L('เงินเดือน', 'ເງິນເດືອນ', 'Salaries'), electricity: L('ค่าไฟ', 'ຄ່າໄຟ', 'Electricity'), water: L('ค่าน้ำ', 'ຄ່ານ້ຳ', 'Water'),
  supplies: L('วัสดุสิ้นเปลือง', 'ວັດສະດຸສິ້ນເປືອງ', 'Supplies'), rent: L('ค่าเช่า', 'ຄ່າເຊົ່າ', 'Rent'), other: L('อื่นๆ', 'ອື່ນໆ', 'Other'),
};
const CASH_TYPE: Record<string, Label> = {
  order: L('ขายสินค้า', 'ຂາຍສິນຄ້າ', 'Sale'), stock_import: L('ซื้อสินค้าเข้า', 'ຊື້ສິນຄ້າເຂົ້າ', 'Stock purchase'),
  expense: L('ค่าใช้จ่าย', 'ລາຍຈ່າຍ', 'Expense'), opening: L('ยอดยกมา', 'ຍອດຍົກມາ', 'Opening balance'),
  deposit: L('เจ้าของนำเงินเข้า', 'ເຈົ້າຂອງນຳເງິນເຂົ້າ', 'Owner deposit'), withdraw: L('เจ้าของถอนเงิน', 'ເຈົ້າຂອງຖອນເງິນ', 'Owner withdrawal'),
};
const COURIER: Record<string, string> = { jt: 'J&T Express', flash: 'Flash Express', kerry: 'Kerry Express', pickup: 'Pick up' };

const label = (map: Record<string, Label>, key: string | null | undefined, lang: ExportLang) => (key ? map[key]?.[lang] ?? key : '');
// Shop-clock date and time, "2026-10-29 14:05".
const stamp = (d?: Date | string | null) => {
  if (!d) return '';
  const t = new Date(new Date(d).getTime() + 7 * 3600e3).toISOString();
  return `${t.slice(0, 10)} ${t.slice(11, 16)}`;
};
const range = (req: any) => parseRange(req.query.from, req.query.to);

async function send(req: any, res: any, opts: { what: string; file: string; sheet: Label; columns: ExportColumn<any>[]; rows: any[]; dated?: boolean }) {
  if (opts.rows.length > MAX_ROWS) throw fail(`Too many rows to export (over ${MAX_ROWS}); narrow the filters`, 413);
  const lang = exportLang(req);
  await auditLogRepository.log({
    userId: req.user.userId, action: 'export', entityType: 'export', entityId: opts.what,
    detail: { rows: opts.rows.length, query: { ...req.query, lang: undefined } }, ipAddress: req.ip,
  });
  sendWorkbook(res, opts.file, buildWorkbook(opts.sheet[lang], opts.columns, opts.rows, lang), { dated: opts.dated ?? true });
}

class ExportController {
  // GET /orders/export?search=&status=&slipStatus=
  async orders(req: any, res: any, next: any) {
    try {
      const lang = exportLang(req);
      const { orders } = await orderRepository.list({
        search: String(req.query.search || '').trim(),
        status: req.query.status || undefined,
        slipStatus: req.query.slipStatus || undefined,
        page: 1, limit: MAX_ROWS + 1,
      });
      await send(req, res, {
        what: 'orders', file: 'orders', sheet: L('ออเดอร์', 'ອໍເດີ', 'Orders'),
        rows: orders.map((o) => ({ ...presentOrder(o, ROLES.admin), channel: o.channel })),
        columns: [
          { header: L('เลขออเดอร์', 'ເລກອໍເດີ', 'Order no.'), value: (o) => o.orderNo, width: 22 },
          { header: L('วันที่', 'ວັນທີ', 'Date'), value: (o) => stamp(o.createdAt), width: 17 },
          { header: L('ช่องทาง', 'ຊ່ອງທາງ', 'Channel'), value: (o) => (o.channel === 'staff' ? L('พนักงาน', 'ພະນັກງານ', 'Staff') : L('ออนไลน์', 'ອອນລາຍ', 'Online'))[lang], width: 10 },
          { header: L('ลูกค้า', 'ລູກຄ້າ', 'Customer'), value: (o) => o.customer?.username ?? L('ไม่เป็นสมาชิก', 'ບໍ່ເປັນສະມາຊິກ', 'Guest')[lang], width: 16 },
          { header: L('ผู้รับ', 'ຜູ້ຮັບ', 'Recipient'), value: (o) => o.recipientName, width: 22 },
          { header: L('เบอร์โทร', 'ເບີໂທ', 'Phone'), value: (o) => o.contactPhone, width: 14 },
          { header: L('ที่อยู่', 'ທີ່ຢູ່', 'Address'), value: (o) => o.shippingAddress, width: 40 },
          { header: L('ขนส่ง', 'ຂົນສົ່ງ', 'Courier'), value: (o) => COURIER[o.courier] ?? o.courier, width: 14 },
          { header: L('เลขพัสดุ', 'ເລກພັດສະດຸ', 'Tracking no.'), value: (o) => o.trackingNo, width: 18 },
          { header: L('จำนวนชิ้น', 'ຈຳນວນຊິ້ນ', 'Pieces'), value: (o) => o.totalQty, width: 9 },
          { header: L('ค่าสินค้า', 'ຄ່າສິນຄ້າ', 'Goods'), value: (o) => o.subtotal, width: 11 },
          { header: L('ส่วนลด', 'ສ່ວນຫຼຸດ', 'Discount'), value: (o) => o.discount, width: 10 },
          { header: L('ค่าส่ง', 'ຄ່າສົ່ງ', 'Shipping'), value: (o) => o.shippingCost, width: 10 },
          { header: L('ยอดรวม', 'ຍອດລວມ', 'Total'), value: (o) => o.totalAmount, width: 11 },
          { header: L('ต้นทุน', 'ຕົ້ນທຶນ', 'Cost'), value: (o) => o.totalCost, width: 11 },
          { header: L('กำไร (ไม่รวมค่าส่ง)', 'ກຳໄລ (ບໍ່ລວມຄ່າສົ່ງ)', 'Profit (no shipping)'), value: (o) => o.profit, width: 14 },
          { header: L('สถานะ', 'ສະຖານະ', 'Status'), value: (o) => label(ORDER_STATUS, o.status, lang), width: 16 },
          { header: L('ชำระเมื่อ', 'ຊຳລະເມື່ອ', 'Paid at'), value: (o) => stamp(o.paidAt), width: 17 },
        ],
      });
    } catch (error) {
      next(error);
    }
  }

  // GET /customers/export?search=&status=
  async customers(req: any, res: any, next: any) {
    try {
      const isActive = req.query.status === 'banned' ? false : req.query.status === 'active' ? true : undefined;
      const { customers } = await userRepository.listCustomers({ search: String(req.query.search || '').trim(), isActive, page: 1, limit: MAX_ROWS + 1 });
      const lang = exportLang(req);
      await send(req, res, {
        what: 'customers', file: 'customers', sheet: L('ลูกค้า', 'ລູກຄ້າ', 'Customers'), rows: customers,
        columns: [
          { header: L('ชื่อผู้ใช้', 'ຊື່ຜູ້ໃຊ້', 'Username'), value: (c) => c.username, width: 16 },
          { header: L('ชื่อ', 'ຊື່', 'Name'), value: (c) => c.fullName, width: 24 },
          { header: L('เบอร์โทร', 'ເບີໂທ', 'Phone'), value: (c) => c.phone, width: 14 },
          { header: L('ที่อยู่', 'ທີ່ຢູ່', 'Address'), value: (c) => c.addressDetail, width: 28 },
          { header: L('ตำบล', 'ຕາແສງ', 'Sub-district'), value: (c) => c.subDistrict, width: 16 },
          { header: L('อำเภอ', 'ເມືອງ', 'District'), value: (c) => c.district, width: 16 },
          { header: L('จังหวัด', 'ແຂວງ', 'Province'), value: (c) => c.province, width: 16 },
          { header: L('รหัสไปรษณีย์', 'ລະຫັດໄປສະນີ', 'Postcode'), value: (c) => c.zipcode, width: 10 },
          { header: L('ออเดอร์', 'ອໍເດີ', 'Orders'), value: (c) => c.totalOrders, width: 9 },
          { header: L('ยอดซื้อรวม', 'ຍອດຊື້ລວມ', 'Total bought'), value: (c) => c.totalSpent, width: 13 },
          { header: L('สั่งล่าสุด', 'ສັ່ງລ່າສຸດ', 'Last order'), value: (c) => stamp(c.lastOrderAt), width: 17 },
          { header: L('สมัครเมื่อ', 'ສະໝັກເມື່ອ', 'Joined'), value: (c) => stamp(c.createdAt), width: 17 },
          { header: L('สถานะ', 'ສະຖານະ', 'Status'), value: (c) => (c.isActive ? L('ใช้งาน', 'ໃຊ້ງານ', 'Active') : L('ถูกแบน', 'ຖືກແບນ', 'Banned'))[lang], width: 10 },
        ],
      });
    } catch (error) {
      next(error);
    }
  }

  // GET /expenses/export?search=&status=&category=
  async expenses(req: any, res: any, next: any) {
    try {
      const lang = exportLang(req);
      const { expenses } = await expenseRepository.list({
        search: String(req.query.search || '').trim(), status: req.query.status || undefined, category: req.query.category || undefined,
        page: 1, limit: MAX_ROWS + 1,
      });
      await send(req, res, {
        what: 'expenses', file: 'expenses', sheet: L('ค่าใช้จ่าย', 'ລາຍຈ່າຍ', 'Expenses'), rows: expenses,
        columns: [
          { header: L('เลขที่', 'ເລກທີ', 'No.'), value: (e) => e.expenseNo, width: 20 },
          { header: L('วันที่', 'ວັນທີ', 'Date'), value: (e) => stamp(e.createdAt), width: 17 },
          { header: L('รายการ', 'ລາຍການ', 'What for'), value: (e) => e.title, width: 30 },
          { header: L('ประเภท', 'ປະເພດ', 'Category'), value: (e) => label(EXPENSE_CATEGORY, e.category, lang), width: 16 },
          { header: L('จำนวนเงิน', 'ຈຳນວນເງິນ', 'Amount'), value: (e) => e.amount, width: 12 },
          { header: L('หมายเหตุ', 'ໝາຍເຫດ', 'Note'), value: (e) => e.note, width: 30 },
          { header: L('โดย', 'ໂດຍ', 'By'), value: (e) => e.creator?.username, width: 14 },
          { header: L('สถานะ', 'ສະຖານະ', 'Status'), value: (e) => label(APPROVAL, e.status, lang), width: 12 },
          { header: L('อนุมัติโดย', 'ອະນຸມັດໂດຍ', 'Approved by'), value: (e) => e.approver?.username, width: 14 },
          { header: L('อนุมัติเมื่อ', 'ອະນຸມັດເມື່ອ', 'Approved at'), value: (e) => stamp(e.approvedAt), width: 17 },
        ],
      });
    } catch (error) {
      next(error);
    }
  }

  // GET /reports/summary/export?from=&to= — profit & loss as label / amount rows
  async summary(req: any, res: any, next: any) {
    try {
      const r = range(req);
      const s = await reportRepository.summary(r);
      const lang = exportLang(req);
      const rows: [Label, number | string][] = [
        [L('ช่วงวันที่', 'ຊ່ວງວັນທີ', 'Period'), `${r.fromKey} – ${r.toKey}`],
        [L('ยอดขายก่อนส่วนลด', 'ຍອດຂາຍກ່ອນສ່ວນຫຼຸດ', 'Sales before discount'), s.netSales + s.discount],
        [L('ส่วนลด', 'ສ່ວນຫຼຸດ', 'Discount'), s.discount],
        [L('ยอดขายสุทธิ', 'ຍອດຂາຍສຸດທິ', 'Net sales'), s.netSales],
        [L('ต้นทุนขาย', 'ຕົ້ນທຶນຂາຍ', 'Cost of goods'), s.costOfGoods],
        [L('กำไรขั้นต้น', 'ກຳໄລຂັ້ນຕົ້ນ', 'Gross profit'), s.grossProfit],
        [L('อัตรากำไร (%)', 'ອັດຕາກຳໄລ (%)', 'Margin (%)'), s.grossMargin],
        [L('ค่าใช้จ่าย', 'ລາຍຈ່າຍ', 'Expenses'), s.expenses],
        [L('สินค้าเสียหาย/สูญหาย', 'ສິນຄ້າເສຍຫາຍ/ເສຍ', 'Stock written off'), s.stockWriteOff],
        [L('กำไรสุทธิ', 'ກຳໄລສຸດທິ', 'Net profit'), s.netProfit],
        [L('ค่าส่งที่เก็บ', 'ຄ່າສົ່ງທີ່ເກັບ', 'Shipping charged'), s.shippingCollected],
        [L('เงินที่รับจากลูกค้า', 'ເງິນທີ່ຮັບຈາກລູກຄ້າ', 'Money received'), s.moneyReceived],
        [L('จำนวนบิล', 'ຈຳນວນບິນ', 'Orders'), s.orderCount],
        [L('ยอดเฉลี่ยต่อบิล', 'ຍອດສະເລ່ຍຕໍ່ບິນ', 'Average order'), s.averageOrderValue],
        [L('ลูกค้าที่ซื้อ', 'ລູກຄ້າທີ່ຊື້', 'Customers who bought'), s.buyingCustomers],
        [L('ลูกค้าใหม่', 'ລູກຄ້າໃໝ່', 'New customers'), s.newCustomers],
        [L('มูลค่าสต็อก (ต้นทุน)', 'ມູນຄ່າສະຕັອກ (ຕົ້ນທຶນ)', 'Stock value (cost)'), s.stockValue],
        [L('เงินคงเหลือ', 'ເງິນຄົງເຫຼືອ', 'Cash balance'), s.cashBalance],
      ];
      await send(req, res, {
        what: 'report_summary', file: `profit-loss-${r.fromKey}-${r.toKey}`, dated: false, sheet: L('กำไรขาดทุน', 'ກຳໄລຂາດທຶນ', 'Profit and loss'), rows,
        columns: [
          { header: L('รายการ', 'ລາຍການ', 'Item'), value: (row) => row[0][lang], width: 30 },
          { header: L('จำนวน', 'ຈຳນວນ', 'Amount'), value: (row) => row[1], width: 18 },
        ],
      });
    } catch (error) {
      next(error);
    }
  }

  // GET /reports/daily/export?from=&to=
  async daily(req: any, res: any, next: any) {
    try {
      const r = range(req);
      await send(req, res, {
        what: 'report_daily', file: `daily-sales-${r.fromKey}-${r.toKey}`, dated: false, sheet: L('รายวัน', 'ລາຍວັນ', 'By day'), rows: await reportRepository.daily(r),
        columns: [
          { header: L('วันที่', 'ວັນທີ', 'Date'), value: (d) => d.day, width: 12 },
          { header: L('จำนวนบิล', 'ຈຳນວນບິນ', 'Orders'), value: (d) => d.orders, width: 10 },
          { header: L('ยอดขายสุทธิ', 'ຍອດຂາຍສຸດທິ', 'Net sales'), value: (d) => d.netSales, width: 14 },
          { header: L('ต้นทุนขาย', 'ຕົ້ນທຶນຂາຍ', 'Cost of goods'), value: (d) => d.costOfGoods, width: 14 },
          { header: L('กำไรขั้นต้น', 'ກຳໄລຂັ້ນຕົ້ນ', 'Gross profit'), value: (d) => d.grossProfit, width: 14 },
        ],
      });
    } catch (error) {
      next(error);
    }
  }

  // GET /reports/top-products/export?from=&to=
  async topProducts(req: any, res: any, next: any) {
    try {
      const r = range(req);
      await send(req, res, {
        what: 'report_top_products', file: `best-sellers-${r.fromKey}-${r.toKey}`, dated: false, sheet: L('สินค้าขายดี', 'ສິນຄ້າຂາຍດີ', 'Best sellers'),
        rows: await reportRepository.topProducts(r, 1000),
        columns: [
          { header: L('อันดับ', 'ອັນດັບ', 'Rank'), value: (p) => p.rank, width: 7 },
          { header: L('SKU', 'SKU', 'SKU'), value: (p) => p.sku, width: 16 },
          { header: L('สินค้า', 'ສິນຄ້າ', 'Product'), value: (p) => p.name, width: 30 },
          { header: L('จำนวน', 'ຈຳນວນ', 'Qty'), value: (p) => p.qty, width: 9 },
          { header: L('ยอดขาย', 'ຍອດຂາຍ', 'Sales'), value: (p) => p.sales, width: 13 },
          { header: L('ต้นทุน', 'ຕົ້ນທຶນ', 'Cost'), value: (p) => p.cost, width: 13 },
          { header: L('กำไร', 'ກຳໄລ', 'Profit'), value: (p) => p.profit, width: 13 },
        ],
      });
    } catch (error) {
      next(error);
    }
  }

  // GET /reports/stock/export?search=
  async stock(req: any, res: any, next: any) {
    try {
      const { items } = await reportRepository.stock({ search: String(req.query.search || '').trim() });
      await send(req, res, {
        what: 'report_stock', file: 'stock-value', sheet: L('มูลค่าสต็อก', 'ມູນຄ່າສະຕັອກ', 'Stock value'), rows: items,
        columns: [
          { header: L('SKU', 'SKU', 'SKU'), value: (s) => s.sku, width: 16 },
          { header: L('สินค้า', 'ສິນຄ້າ', 'Product'), value: (s) => s.name, width: 30 },
          { header: L('หมวดหมู่', 'ໝວດໝູ່', 'Category'), value: (s) => s.category, width: 14 },
          { header: L('คงเหลือ', 'ຄົງເຫຼືອ', 'In stock'), value: (s) => s.stockQty, width: 10 },
          { header: L('ต้นทุน/ชิ้น', 'ຕົ້ນທຶນ/ຊິ້ນ', 'Cost each'), value: (s) => s.costPrice, width: 12 },
          { header: L('ราคาหน้าร้าน', 'ລາຄາໜ້າຮ້ານ', 'Shop price'), value: (s) => s.standardPrice, width: 12 },
          { header: L('มูลค่า', 'ມູນຄ່າ', 'Value'), value: (s) => s.stockValue, width: 13 },
        ],
      });
    } catch (error) {
      next(error);
    }
  }

  // GET /reports/expenses/export?from=&to= — approved expenses by category
  async expensesByCategory(req: any, res: any, next: any) {
    try {
      const r = range(req);
      const lang = exportLang(req);
      const { byCategory } = await reportRepository.expensesByCategory(r);
      await send(req, res, {
        what: 'report_expenses', file: `expenses-by-category-${r.fromKey}-${r.toKey}`, dated: false, sheet: L('ค่าใช้จ่าย', 'ລາຍຈ່າຍ', 'Expenses'), rows: byCategory,
        columns: [
          { header: L('ประเภท', 'ປະເພດ', 'Category'), value: (e) => label(EXPENSE_CATEGORY, e.category, lang), width: 18 },
          { header: L('รายการ', 'ລາຍການ', 'Items'), value: (e) => e.count, width: 9 },
          { header: L('จำนวนเงิน', 'ຈຳນວນເງິນ', 'Amount'), value: (e) => e.total, width: 14 },
        ],
      });
    } catch (error) {
      next(error);
    }
  }

  // GET /reports/cash/export?from=&to= — the statement, oldest first like a bank's
  async cash(req: any, res: any, next: any) {
    try {
      const r = range(req);
      const lang = exportLang(req);
      const ledger = await reportRepository.cashLedger(r);
      const rows = [
        { date: null, type: 'opening_row', ref: null, label: null, amount: null, balance: ledger.openingBalance },
        ...[...ledger.entries].reverse(),
      ];
      await send(req, res, {
        what: 'report_cash', file: `cash-ledger-${r.fromKey}-${r.toKey}`, dated: false, sheet: L('บัญชีเงินสด', 'ບັນຊີເງິນສົດ', 'Cash ledger'), rows,
        columns: [
          { header: L('วันที่', 'ວັນທີ', 'Date'), value: (e) => stamp(e.date), width: 17 },
          { header: L('ประเภท', 'ປະເພດ', 'Type'), value: (e) => (e.type === 'opening_row' ? L('ยอดยกมา', 'ຍອດຍົກມາ', 'Brought forward')[lang] : label(CASH_TYPE, e.type, lang)), width: 18 },
          { header: L('อ้างอิง', 'ອ້າງອີງ', 'Reference'), value: (e) => e.ref, width: 20 },
          { header: L('รายละเอียด', 'ລາຍລະອຽດ', 'Details'), value: (e) => e.label, width: 28 },
          { header: L('เงินเข้า', 'ເງິນເຂົ້າ', 'In'), value: (e) => (e.amount != null && e.amount >= 0 ? e.amount : ''), width: 12 },
          { header: L('เงินออก', 'ເງິນອອກ', 'Out'), value: (e) => (e.amount != null && e.amount < 0 ? -e.amount : ''), width: 12 },
          { header: L('คงเหลือ', 'ຄົງເຫຼືອ', 'Balance'), value: (e) => e.balance, width: 14 },
        ],
      });
    } catch (error) {
      next(error);
    }
  }
}

export default new ExportController();

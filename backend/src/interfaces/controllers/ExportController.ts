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
import { formatAddress, profileAddress } from '../../domain/address';
import { DEFAULT_SHIPPING_RATES } from '../../domain/shipping';

// Excel exports (admin only: they hold phones, addresses, cost and profit).
// Each uses the same filters as its screen and writes one audit-log entry.

const MAX_ROWS = 20000;

const ORDER_STATUS: Record<string, Label> = {
  pending_payment: L('ລໍຖ້າຊຳລະ', 'Waiting for payment'), paid: L('ຊຳລະແລ້ວ', 'Paid'),
  confirmed: L('ສົ່ງໃຫ້ທີມແພັກ', 'Sent to packing'), packed: L('ແພັກແລ້ວ', 'Packed'),
  shipped: L('ຈັດສົ່ງແລ້ວ', 'Shipped'), pack_failed: L('ແພັກບໍ່ສຳເລັດ', 'Packing problem'),
  cancelled: L('ຍົກເລີກ', 'Cancelled'),
};
const APPROVAL: Record<string, Label> = {
  pending: L('ລໍຖ້າອະນຸມັດ', 'Waiting'), approved: L('ອະນຸມັດແລ້ວ', 'Approved'), rejected: L('ບໍ່ອະນຸມັດ', 'Rejected'),
};
const EXPENSE_CATEGORY: Record<string, Label> = {
  salary: L('ເງິນເດືອນ', 'Salaries'), electricity: L('ຄ່າໄຟ', 'Electricity'), water: L('ຄ່ານ້ຳ', 'Water'),
  supplies: L('ວັດສະດຸສິ້ນເປືອງ', 'Supplies'), rent: L('ຄ່າເຊົ່າ', 'Rent'), other: L('ອື່ນໆ', 'Other'),
};
const CASH_TYPE: Record<string, Label> = {
  order: L('ຂາຍສິນຄ້າ', 'Sale'), stock_import: L('ຊື້ສິນຄ້າເຂົ້າ', 'Stock purchase'),
  expense: L('ລາຍຈ່າຍ', 'Expense'), opening: L('ຍອດຍົກມາ', 'Opening balance'),
  deposit: L('ເຈົ້າຂອງນຳເງິນເຂົ້າ', 'Owner deposit'), withdraw: L('ເຈົ້າຂອງຖອນເງິນ', 'Owner withdrawal'),
};
const COURIER: Record<string, string> = Object.fromEntries(DEFAULT_SHIPPING_RATES.map((r) => [r.courier, r.label]));
const COUNTRY: Record<string, Label> = { LA: L('ລາວ', 'Laos'), TH: L('ໄທ', 'Thailand') };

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
        what: 'orders', file: 'orders', sheet: L('ອໍເດີ', 'Orders'),
        rows: orders.map((o) => ({ ...presentOrder(o, ROLES.admin), channel: o.channel })),
        columns: [
          { header: L('ເລກອໍເດີ', 'Order no.'), value: (o) => o.orderNo, width: 22 },
          { header: L('ວັນທີ', 'Date'), value: (o) => stamp(o.createdAt), width: 17 },
          { header: L('ຊ່ອງທາງ', 'Channel'), value: (o) => (o.channel === 'staff' ? L('ພະນັກງານ', 'Staff') : L('ອອນລາຍ', 'Online'))[lang], width: 10 },
          { header: L('ລູກຄ້າ', 'Customer'), value: (o) => o.customer?.username ?? L('ບໍ່ເປັນສະມາຊິກ', 'Guest')[lang], width: 16 },
          { header: L('ຜູ້ຮັບ', 'Recipient'), value: (o) => o.recipientName, width: 22 },
          { header: L('ເບີໂທ', 'Phone'), value: (o) => o.contactPhone, width: 14 },
          { header: L('ທີ່ຢູ່', 'Address'), value: (o) => o.shippingAddress, width: 40 },
          { header: L('ຂົນສົ່ງ', 'Courier'), value: (o) => COURIER[o.courier] ?? o.courier, width: 14 },
          { header: L('ເລກພັດສະດຸ', 'Tracking no.'), value: (o) => o.trackingNo, width: 18 },
          { header: L('ຈຳນວນຊິ້ນ', 'Pieces'), value: (o) => o.totalQty, width: 9 },
          { header: L('ຄ່າສິນຄ້າ', 'Goods'), value: (o) => o.subtotal, width: 11 },
          { header: L('ສ່ວນຫຼຸດ', 'Discount'), value: (o) => o.discount, width: 10 },
          { header: L('ຄ່າສົ່ງ', 'Shipping'), value: (o) => o.shippingCost, width: 10 },
          { header: L('ຍອດລວມ', 'Total'), value: (o) => o.totalAmount, width: 11 },
          { header: L('ຕົ້ນທຶນ', 'Cost'), value: (o) => o.totalCost, width: 11 },
          { header: L('ກຳໄລ (ບໍ່ລວມຄ່າສົ່ງ)', 'Profit (no shipping)'), value: (o) => o.profit, width: 14 },
          { header: L('ສະຖານະ', 'Status'), value: (o) => label(ORDER_STATUS, o.status, lang), width: 16 },
          { header: L('ຊຳລະເມື່ອ', 'Paid at'), value: (o) => stamp(o.paidAt), width: 17 },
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
        what: 'customers', file: 'customers', sheet: L('ລູກຄ້າ', 'Customers'), rows: customers,
        columns: [
          { header: L('ຊື່ຜູ້ໃຊ້', 'Username'), value: (c) => c.username, width: 16 },
          { header: L('ຊື່', 'Name'), value: (c) => c.fullName, width: 24 },
          { header: L('ເບີໂທ', 'Phone'), value: (c) => c.phone, width: 14 },
          { header: L('ປະເທດ', 'Country'), value: (c) => (c.province ? label(COUNTRY, c.country, lang) : ''), width: 10 },
          { header: L('ທີ່ຢູ່', 'Address'), value: (c) => formatAddress(profileAddress(c)), width: 48 },
          { header: L('ອໍເດີ', 'Orders'), value: (c) => c.totalOrders, width: 9 },
          { header: L('ຍອດຊື້ລວມ', 'Total bought'), value: (c) => c.totalSpent, width: 13 },
          { header: L('ສັ່ງລ່າສຸດ', 'Last order'), value: (c) => stamp(c.lastOrderAt), width: 17 },
          { header: L('ສະໝັກເມື່ອ', 'Joined'), value: (c) => stamp(c.createdAt), width: 17 },
          { header: L('ສະຖານະ', 'Status'), value: (c) => (c.isActive ? L('ໃຊ້ງານ', 'Active') : L('ຖືກແບນ', 'Banned'))[lang], width: 10 },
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
        what: 'expenses', file: 'expenses', sheet: L('ລາຍຈ່າຍ', 'Expenses'), rows: expenses,
        columns: [
          { header: L('ເລກທີ', 'No.'), value: (e) => e.expenseNo, width: 20 },
          { header: L('ວັນທີ', 'Date'), value: (e) => stamp(e.createdAt), width: 17 },
          { header: L('ລາຍການ', 'What for'), value: (e) => e.title, width: 30 },
          { header: L('ປະເພດ', 'Category'), value: (e) => label(EXPENSE_CATEGORY, e.category, lang), width: 16 },
          { header: L('ຈຳນວນເງິນ', 'Amount'), value: (e) => e.amount, width: 12 },
          { header: L('ໝາຍເຫດ', 'Note'), value: (e) => e.note, width: 30 },
          { header: L('ໂດຍ', 'By'), value: (e) => e.creator?.username, width: 14 },
          { header: L('ສະຖານະ', 'Status'), value: (e) => label(APPROVAL, e.status, lang), width: 12 },
          { header: L('ອະນຸມັດໂດຍ', 'Approved by'), value: (e) => e.approver?.username, width: 14 },
          { header: L('ອະນຸມັດເມື່ອ', 'Approved at'), value: (e) => stamp(e.approvedAt), width: 17 },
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
        [L('ຊ່ວງວັນທີ', 'Period'), `${r.fromKey} – ${r.toKey}`],
        [L('ຍອດຂາຍກ່ອນສ່ວນຫຼຸດ', 'Sales before discount'), s.netSales + s.discount],
        [L('ສ່ວນຫຼຸດ', 'Discount'), s.discount],
        [L('ຍອດຂາຍສຸດທິ', 'Net sales'), s.netSales],
        [L('ຕົ້ນທຶນຂາຍ', 'Cost of goods'), s.costOfGoods],
        [L('ກຳໄລຂັ້ນຕົ້ນ', 'Gross profit'), s.grossProfit],
        [L('ອັດຕາກຳໄລ (%)', 'Margin (%)'), s.grossMargin],
        [L('ລາຍຈ່າຍ', 'Expenses'), s.expenses],
        [L('ສິນຄ້າເສຍຫາຍ/ເສຍ', 'Stock written off'), s.stockWriteOff],
        [L('ກຳໄລສຸດທິ', 'Net profit'), s.netProfit],
        [L('ຄ່າສົ່ງທີ່ເກັບ', 'Shipping charged'), s.shippingCollected],
        [L('ເງິນທີ່ຮັບຈາກລູກຄ້າ', 'Money received'), s.moneyReceived],
        [L('ຈຳນວນບິນ', 'Orders'), s.orderCount],
        [L('ຍອດສະເລ່ຍຕໍ່ບິນ', 'Average order'), s.averageOrderValue],
        [L('ລູກຄ້າທີ່ຊື້', 'Customers who bought'), s.buyingCustomers],
        [L('ລູກຄ້າໃໝ່', 'New customers'), s.newCustomers],
        [L('ມູນຄ່າສະຕັອກ (ຕົ້ນທຶນ)', 'Stock value (cost)'), s.stockValue],
        [L('ເງິນຄົງເຫຼືອ', 'Cash balance'), s.cashBalance],
      ];
      await send(req, res, {
        what: 'report_summary', file: `profit-loss-${r.fromKey}-${r.toKey}`, dated: false, sheet: L('ກຳໄລຂາດທຶນ', 'Profit and loss'), rows,
        columns: [
          { header: L('ລາຍການ', 'Item'), value: (row) => row[0][lang], width: 30 },
          { header: L('ຈຳນວນ', 'Amount'), value: (row) => row[1], width: 18 },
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
        what: 'report_daily', file: `daily-sales-${r.fromKey}-${r.toKey}`, dated: false, sheet: L('ລາຍວັນ', 'By day'), rows: await reportRepository.daily(r),
        columns: [
          { header: L('ວັນທີ', 'Date'), value: (d) => d.day, width: 12 },
          { header: L('ຈຳນວນບິນ', 'Orders'), value: (d) => d.orders, width: 10 },
          { header: L('ຍອດຂາຍສຸດທິ', 'Net sales'), value: (d) => d.netSales, width: 14 },
          { header: L('ຕົ້ນທຶນຂາຍ', 'Cost of goods'), value: (d) => d.costOfGoods, width: 14 },
          { header: L('ກຳໄລຂັ້ນຕົ້ນ', 'Gross profit'), value: (d) => d.grossProfit, width: 14 },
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
        what: 'report_top_products', file: `best-sellers-${r.fromKey}-${r.toKey}`, dated: false, sheet: L('ສິນຄ້າຂາຍດີ', 'Best sellers'),
        rows: await reportRepository.topProducts(r, 1000),
        columns: [
          { header: L('ອັນດັບ', 'Rank'), value: (p) => p.rank, width: 7 },
          { header: L('SKU', 'SKU'), value: (p) => p.sku, width: 16 },
          { header: L('ສິນຄ້າ', 'Product'), value: (p) => p.name, width: 30 },
          { header: L('ຈຳນວນ', 'Qty'), value: (p) => p.qty, width: 9 },
          { header: L('ຍອດຂາຍ', 'Sales'), value: (p) => p.sales, width: 13 },
          { header: L('ຕົ້ນທຶນ', 'Cost'), value: (p) => p.cost, width: 13 },
          { header: L('ກຳໄລ', 'Profit'), value: (p) => p.profit, width: 13 },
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
        what: 'report_stock', file: 'stock-value', sheet: L('ມູນຄ່າສະຕັອກ', 'Stock value'), rows: items,
        columns: [
          { header: L('SKU', 'SKU'), value: (s) => s.sku, width: 16 },
          { header: L('ສິນຄ້າ', 'Product'), value: (s) => s.name, width: 30 },
          { header: L('ໝວດໝູ່', 'Category'), value: (s) => s.category, width: 14 },
          { header: L('ຄົງເຫຼືອ', 'In stock'), value: (s) => s.stockQty, width: 10 },
          { header: L('ຕົ້ນທຶນ/ຊິ້ນ', 'Cost each'), value: (s) => s.costPrice, width: 12 },
          { header: L('ລາຄາໜ້າຮ້ານ', 'Shop price'), value: (s) => s.standardPrice, width: 12 },
          { header: L('ມູນຄ່າ', 'Value'), value: (s) => s.stockValue, width: 13 },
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
        what: 'report_expenses', file: `expenses-by-category-${r.fromKey}-${r.toKey}`, dated: false, sheet: L('ລາຍຈ່າຍ', 'Expenses'), rows: byCategory,
        columns: [
          { header: L('ປະເພດ', 'Category'), value: (e) => label(EXPENSE_CATEGORY, e.category, lang), width: 18 },
          { header: L('ລາຍການ', 'Items'), value: (e) => e.count, width: 9 },
          { header: L('ຈຳນວນເງິນ', 'Amount'), value: (e) => e.total, width: 14 },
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
        what: 'report_cash', file: `cash-ledger-${r.fromKey}-${r.toKey}`, dated: false, sheet: L('ບັນຊີເງິນສົດ', 'Cash ledger'), rows,
        columns: [
          { header: L('ວັນທີ', 'Date'), value: (e) => stamp(e.date), width: 17 },
          { header: L('ປະເພດ', 'Type'), value: (e) => (e.type === 'opening_row' ? L('ຍອດຍົກມາ', 'Brought forward')[lang] : label(CASH_TYPE, e.type, lang)), width: 18 },
          { header: L('ອ້າງອີງ', 'Reference'), value: (e) => e.ref, width: 20 },
          { header: L('ລາຍລະອຽດ', 'Details'), value: (e) => e.label, width: 28 },
          { header: L('ເງິນເຂົ້າ', 'In'), value: (e) => (e.amount != null && e.amount >= 0 ? e.amount : ''), width: 12 },
          { header: L('ເງິນອອກ', 'Out'), value: (e) => (e.amount != null && e.amount < 0 ? -e.amount : ''), width: 12 },
          { header: L('ຄົງເຫຼືອ', 'Balance'), value: (e) => e.balance, width: 14 },
        ],
      });
    } catch (error) {
      next(error);
    }
  }
}

export default new ExportController();

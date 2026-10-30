import reportRepository from '../../infrastructure/repositories/ReportRepository';
import orderRepository from '../../infrastructure/repositories/OrderRepository';
import auditLogRepository from '../../infrastructure/repositories/AuditLogRepository';
import { parseRange, shopDayKey } from '../../domain/shopTime';
import { isAdmin } from '../../domain/roles';
import { LOW_STOCK_AT } from '../../domain/stockCost';
import { audit, idParam, pageParams } from './http';

const range = (req: any) => parseRange(req.query.from, req.query.to);

// Money reports are admin only (routes enforce it). The dashboard is shared:
// employees get counts and stock alerts, admin also gets live sales and profit.
class ReportController {
  async dashboard(req: any, res: any, next: any) {
    try {
      const [ordersByStatus, low, pending] = await Promise.all([
        orderRepository.countByStatus(),
        reportRepository.lowStock(LOW_STOCK_AT),
        reportRepository.pendingApprovals(),
      ]);
      const data: any = { ordersByStatus, lowStock: low.items, lowStockCount: low.count, lowStockAt: LOW_STOCK_AT, pending, generatedAt: new Date() };

      if (isAdmin(req.user.role)) {
        const today = shopDayKey(new Date());
        const todayRange = parseRange(today, today);
        const monthRange = parseRange(`${today.slice(0, 7)}-01`, today);
        const [todaySummary, monthSummary, topProducts] = await Promise.all([
          reportRepository.summary(todayRange),
          reportRepository.summary(monthRange),
          reportRepository.topProducts(monthRange, 5),
        ]);
        Object.assign(data, { today: todaySummary, month: monthSummary, topProducts });
      }
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async summary(req: any, res: any, next: any) {
    try {
      const r = range(req);
      res.json({ success: true, data: { from: r.fromKey, to: r.toKey, summary: await reportRepository.summary(r) } });
    } catch (error) {
      next(error);
    }
  }

  async daily(req: any, res: any, next: any) {
    try {
      res.json({ success: true, data: { days: await reportRepository.daily(range(req)) } });
    } catch (error) {
      next(error);
    }
  }

  async topProducts(req: any, res: any, next: any) {
    try {
      res.json({ success: true, data: { products: await reportRepository.topProducts(range(req)) } });
    } catch (error) {
      next(error);
    }
  }

  async stock(req: any, res: any, next: any) {
    try {
      res.json({ success: true, data: await reportRepository.stock({ search: String(req.query.search || '').trim() }) });
    } catch (error) {
      next(error);
    }
  }

  async expenses(req: any, res: any, next: any) {
    try {
      res.json({ success: true, data: await reportRepository.expensesByCategory(range(req)) });
    } catch (error) {
      next(error);
    }
  }

  async cashLedger(req: any, res: any, next: any) {
    try {
      const r = range(req);
      res.json({ success: true, data: { from: r.fromKey, to: r.toKey, ...(await reportRepository.cashLedger(r)) } });
    } catch (error) {
      next(error);
    }
  }

  async addCashAdjustment(req: any, res: any, next: any) {
    try {
      const adjustment = await reportRepository.addAdjustment({ ...req.body, occurredAt: req.body.occurredAt || new Date() }, req.user.userId);
      audit(req, 'create', 'cash_adjustment', adjustment.adjustmentId, req.body);
      res.status(201).json({ success: true, data: { adjustment: { ...adjustment, amount: Number(adjustment.amount) } } });
    } catch (error) {
      next(error);
    }
  }

  async deleteCashAdjustment(req: any, res: any, next: any) {
    try {
      const adjustmentId = idParam(req.params.id);
      await reportRepository.deleteAdjustment(adjustmentId);
      audit(req, 'delete', 'cash_adjustment', adjustmentId);
      res.json({ success: true, message: 'Entry deleted' });
    } catch (error) {
      next(error);
    }
  }

  async auditLogs(req: any, res: any, next: any) {
    try {
      const { search, page, limit } = pageParams(req.query, 50);
      const result = await auditLogRepository.findMany({
        search, page, limit,
        entityType: req.query.entityType || undefined,
        action: req.query.action || undefined,
      });
      res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }
}

export default new ReportController();

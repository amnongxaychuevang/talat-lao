import reportRepository from '../../infrastructure/repositories/ReportRepository';
import orderRepository from '../../infrastructure/repositories/OrderRepository';
import productRepository from '../../infrastructure/repositories/ProductRepository';
import chatRepository from '../../infrastructure/repositories/ChatRepository';
import { expiryRows, expirySummary } from '../../application/presenters/ExpiryPresenter';
import auditLogRepository from '../../infrastructure/repositories/AuditLogRepository';
import { parseRange, shopDayKey } from '../../domain/shopTime';
import { isAdmin } from '../../domain/roles';
import { LOW_STOCK_AT } from '../../domain/stockCost';
import { audit, idParam, pageParams, requireShopId, shopIdOf } from './http';

const range = (req: any) => parseRange(req.query.from, req.query.to);

// Money reports are admin only (routes enforce it). The dashboard is shared:
// employees get counts and stock alerts, admin also gets live sales and profit.
class ReportController {
  async dashboard(req: any, res: any, next: any) {
    try {
      const shopId = shopIdOf(req);
      const [ordersByStatus, low, pending, tracking, expiryStock, unreadChats] = await Promise.all([
        orderRepository.countByStatus(shopId),
        reportRepository.lowStock(LOW_STOCK_AT, 10, shopId),
        reportRepository.pendingApprovals(shopId),
        productRepository.anyTracksExpiry(),
        productRepository.expiryStock(),
        chatRepository.unreadStaffCount(shopId).catch(() => 0),
      ]);
      // Shops that track no expiry dates get tracking: false, and the screens leave expiry out.
      const expiry = { tracking, ...expirySummary(expiryRows(expiryStock, shopDayKey(new Date()))) };
      const data: any = {
        ordersByStatus,
        lowStock: low.items,
        lowStockCount: low.count,
        lowStockAt: LOW_STOCK_AT,
        pending: { ...pending, unreadChats },
        expiry,
        generatedAt: new Date(),
      };

      if (isAdmin(req.user)) {
        const today = shopDayKey(new Date());
        const todayRange = parseRange(today, today);
        const monthRange = parseRange(`${today.slice(0, 7)}-01`, today);
        const [todaySummary, monthSummary, topProducts, salesByCategory, salesByChannel] = await Promise.all([
          reportRepository.summary(todayRange, shopId),
          reportRepository.summary(monthRange, shopId),
          reportRepository.topProducts(monthRange, 5, shopId),
          reportRepository.salesByCategory(monthRange, shopId),
          reportRepository.salesByChannel(monthRange, shopId),
        ]);
        Object.assign(data, { today: todaySummary, month: monthSummary, topProducts, salesByCategory, salesByChannel });
      }
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  async summary(req: any, res: any, next: any) {
    try {
      const r = range(req);
      res.json({ success: true, data: { from: r.fromKey, to: r.toKey, summary: await reportRepository.summary(r, shopIdOf(req)) } });
    } catch (error) {
      next(error);
    }
  }

  async daily(req: any, res: any, next: any) {
    try {
      res.json({ success: true, data: { days: await reportRepository.daily(range(req), shopIdOf(req)) } });
    } catch (error) {
      next(error);
    }
  }

  async topProducts(req: any, res: any, next: any) {
    try {
      res.json({ success: true, data: { products: await reportRepository.topProducts(range(req), 20, shopIdOf(req)) } });
    } catch (error) {
      next(error);
    }
  }

  async stock(req: any, res: any, next: any) {
    try {
      const { search, page, limit } = pageParams(req.query, 20);
      res.json({ success: true, data: await reportRepository.stock({ search, page, limit, shopId: shopIdOf(req) }) });
    } catch (error) {
      next(error);
    }
  }

  async expenses(req: any, res: any, next: any) {
    try {
      res.json({ success: true, data: await reportRepository.expensesByCategory(range(req), shopIdOf(req)) });
    } catch (error) {
      next(error);
    }
  }

  async cashLedger(req: any, res: any, next: any) {
    try {
      const r = range(req);
      res.json({ success: true, data: { from: r.fromKey, to: r.toKey, ...(await reportRepository.cashLedger(r, shopIdOf(req))) } });
    } catch (error) {
      next(error);
    }
  }

  async addCashAdjustment(req: any, res: any, next: any) {
    try {
      const adjustment = await reportRepository.addAdjustment({ ...req.body, occurredAt: req.body.occurredAt || new Date(), shopId: requireShopId(req) }, req.user.userId);
      audit(req, 'create', 'cash_adjustment', adjustment.adjustmentId, req.body);
      res.status(201).json({ success: true, data: { adjustment: { ...adjustment, amount: Number(adjustment.amount) } } });
    } catch (error) {
      next(error);
    }
  }

  async deleteCashAdjustment(req: any, res: any, next: any) {
    try {
      const adjustmentId = idParam(req.params.id);
      await reportRepository.deleteAdjustment(adjustmentId, shopIdOf(req));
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

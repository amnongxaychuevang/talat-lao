import { notFound, forbidden } from '../../../domain/errors';
import { shopDayKey, shopDayStart } from '../../../domain/shopTime';
import { daysLeft, planState } from '../../../domain/shopPlans';
import { audit, idParam, pageParams, requireShopId, roleInShop } from '../../../interfaces/controllers/http';
import { saveShopImage, removePublicFile, saveSlip, removeSlip, sha256, slipPath } from '../../../infrastructure/storage/FileStorage';
import billingRepository from '../infrastructure/PrismaBillingRepository';
import { BillingUseCases } from '../application/BillingUseCases';

const billing = new BillingUseCases(billingRepository, { saveSlip, removeSlip, sha256 });

const planView = (p: any) => ({
  planId: p.planId, name: p.name, nameEn: p.nameEn, months: p.months, price: Number(p.price),
  isActive: p.isActive, sortOrder: p.sortOrder,
});

const settingsView = (s: any) => ({
  bankName: s.bankName, accountName: s.accountName, accountNo: s.accountNo, qrImageUrl: s.qrImageUrl,
  instructions: s.instructions, trialDays: s.trialDays,
});

const subscriptionView = (s: any) => ({
  subscriptionId: s.subscriptionId,
  shopId: s.shopId,
  shopName: s.shop?.name ?? null,
  planId: s.planId,
  planName: s.plan?.name ?? null,
  planNameEn: s.plan?.nameEn ?? null,
  kind: s.kind,
  status: s.status,
  months: s.months,
  amount: Number(s.amount),
  hasSlip: !!s.slipUrl,
  note: s.note,
  rejectReason: s.rejectReason,
  periodStart: s.periodStart,
  periodEnd: s.periodEnd,
  createdAt: s.createdAt,
  reviewedAt: s.reviewedAt,
});

/** A shop's plan as its owner sees it: end date, state and days left. */
export const shopPlanView = (shop: { shopId: number; name: string; planEndsAt: Date | null }) => ({
  shopId: shop.shopId,
  name: shop.name,
  planEndsAt: shop.planEndsAt,
  state: planState(shop.planEndsAt),
  daysLeft: daysLeft(shop.planEndsAt),
});

export class BillingController {
  // ─── Platform billing account + trial length ─────────
  async settings(_req: any, res: any, next: any) {
    try {
      res.json({ success: true, data: { settings: settingsView(await billingRepository.settings()) } });
    } catch (error) {
      next(error);
    }
  }

  async saveSettings(req: any, res: any, next: any) {
    try {
      // Empty text clears a field.
      const data = Object.fromEntries(Object.entries(req.body).map(([k, v]) => [k, typeof v === 'string' && !v.trim() ? null : v]));
      const settings = await billingRepository.saveSettings(data);
      audit(req, 'update', 'platform_billing', 1, data);
      res.json({ success: true, data: { settings: settingsView(settings) } });
    } catch (error) {
      next(error);
    }
  }

  async uploadQr(req: any, res: any, next: any) {
    let saved: string | null = null;
    try {
      const before = await billingRepository.settings();
      saved = await saveShopImage(req.file.buffer, req.file.mimetype, undefined, 'platform');
      const settings = await billingRepository.saveSettings({ qrImageUrl: saved });
      await removePublicFile(before.qrImageUrl);
      audit(req, 'update', 'platform_billing', 1, { qrImageUrl: saved });
      res.json({ success: true, data: { settings: settingsView(settings) } });
    } catch (error) {
      if (saved) await removePublicFile(saved);
      next(error);
    }
  }

  async removeQr(req: any, res: any, next: any) {
    try {
      const before = await billingRepository.settings();
      const settings = await billingRepository.saveSettings({ qrImageUrl: null });
      await removePublicFile(before.qrImageUrl);
      audit(req, 'update', 'platform_billing', 1, { qrImageUrl: null });
      res.json({ success: true, data: { settings: settingsView(settings) } });
    } catch (error) {
      next(error);
    }
  }

  // ─── Packages ────────────────────────────────────────
  async plans(req: any, res: any, next: any) {
    try {
      const all = req.user?.role === 'admin' && req.query.all === '1';
      res.json({ success: true, data: { plans: (await billingRepository.listPlans(all)).map(planView) } });
    } catch (error) {
      next(error);
    }
  }

  async createPlan(req: any, res: any, next: any) {
    try {
      const plan = await billing.createPlan(req.body);
      audit(req, 'create', 'shop_plan', plan.planId, req.body);
      res.status(201).json({ success: true, data: { plan: planView(plan) } });
    } catch (error) {
      next(error);
    }
  }

  async updatePlan(req: any, res: any, next: any) {
    try {
      const planId = idParam(req.params.id);
      const plan = await billing.updatePlan(planId, req.body);
      audit(req, 'update', 'shop_plan', planId, req.body);
      res.json({ success: true, data: { plan: planView(plan) } });
    } catch (error) {
      next(error);
    }
  }

  // ─── The shop's own plan ─────────────────────────────
  async mine(req: any, res: any, next: any) {
    try {
      const shopId = requireShopId(req);
      const shop = await billingRepository.shop(shopId);
      if (!shop) throw notFound('Shop not found');
      const { page, limit } = pageParams(req.query, 20);
      const history = await billingRepository.listSubscriptions({ shopId, page, limit });
      res.json({ success: true, data: { plan: shopPlanView(shop), ...history, subscriptions: history.subscriptions.map(subscriptionView) } });
    } catch (error) {
      next(error);
    }
  }

  async submitPayment(req: any, res: any, next: any) {
    try {
      const shopId = requireShopId(req);
      if (!['owner', 'manager'].includes(roleInShop(req, shopId) ?? '')) throw forbidden();
      const sub = await billing.submitPayment(shopId, Number(req.body.planId), { buffer: req.file.buffer, mimetype: req.file.mimetype }, req.user.userId, req.body.note);
      audit(req, 'slip_upload', 'shop_subscription', sub.subscriptionId, { shopId, planId: sub.planId, amount: Number(sub.amount) });
      res.status(201).json({ success: true, data: { subscription: subscriptionView(sub) } });
    } catch (error) {
      next(error);
    }
  }

  // ─── Platform admin: payments from every shop ────────
  async list(req: any, res: any, next: any) {
    try {
      const { page, limit } = pageParams(req.query, 20);
      const status = ['pending', 'approved', 'rejected'].includes(req.query.status) ? req.query.status : undefined;
      const shopId = req.query.shop ? idParam(req.query.shop) : undefined;
      const result = await billingRepository.listSubscriptions({ status, shopId, page, limit });
      res.json({ success: true, data: { ...result, subscriptions: result.subscriptions.map(subscriptionView), pending: await billingRepository.pendingCount(), incomeThisMonth: await billingRepository.approvedTotalSince(shopDayStart(shopDayKey(new Date()).slice(0, 8) + '01')) } });
    } catch (error) {
      next(error);
    }
  }

  async approve(req: any, res: any, next: any) {
    try {
      const id = idParam(req.params.id);
      const sub = await billing.approve(id, req.user.userId);
      audit(req, 'approve', 'shop_subscription', id, { shopId: sub.shopId, months: sub.months, periodEnd: sub.periodEnd });
      res.json({ success: true, data: { subscription: subscriptionView(sub) } });
    } catch (error) {
      next(error);
    }
  }

  async reject(req: any, res: any, next: any) {
    try {
      const id = idParam(req.params.id);
      const sub = await billing.reject(id, req.user.userId, req.body.reason);
      audit(req, 'reject', 'shop_subscription', id, { shopId: sub.shopId, reason: req.body.reason });
      res.json({ success: true, data: { subscription: subscriptionView(sub) } });
    } catch (error) {
      next(error);
    }
  }

  async grant(req: any, res: any, next: any) {
    try {
      const shopId = idParam(req.params.id);
      const sub = await billing.grant(shopId, req.body, req.user.userId);
      audit(req, 'create', 'shop_subscription', sub.subscriptionId, { shopId, grant: req.body });
      res.status(201).json({ success: true, data: { subscription: subscriptionView(sub) } });
    } catch (error) {
      next(error);
    }
  }

  /** The slip image: the platform admin, or the owner / manager of that shop. */
  async slip(req: any, res: any, next: any) {
    try {
      const sub = await billingRepository.findSubscription(idParam(req.params.id));
      if (!sub || !sub.slipUrl) throw notFound('Slip not found');
      const role = roleInShop(req, sub.shopId);
      if (!role || !['owner', 'manager'].includes(role)) throw notFound('Slip not found');
      res.sendFile(slipPath(sub.slipUrl), (err: any) => err && next(notFound('Slip not found')));
    } catch (error) {
      next(error);
    }
  }
}

/** Called when the platform admin opens a shop: a new shop gets its free trial. */
export const startTrialIfNew = (shopId: number) => billing.startTrialIfNew(shopId);

export default new BillingController();

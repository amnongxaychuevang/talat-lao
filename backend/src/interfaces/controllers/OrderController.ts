import cartRepository from '../../infrastructure/repositories/CartRepository';
import loyaltyRepository from '../../infrastructure/repositories/LoyaltyRepository';
import orderRepository from '../../infrastructure/repositories/OrderRepository';
import pricingRepository from '../../infrastructure/repositories/PricingRepository';
import shippingRepository from '../../infrastructure/repositories/ShippingRepository';
import userRepository from '../../infrastructure/repositories/UserRepository';
import couponRepository from '../../infrastructure/repositories/CouponRepository';
import slipVerifier from '../../infrastructure/payments/SlipVerifier';
import { saveSlip, removeSlip, sha256, slipPath } from '../../infrastructure/storage/FileStorage';
import dealRepository from '../../modules/sales/infrastructure/PrismaDealRepository';
import CreateOrderUseCase from '../../application/use-cases/orders/CreateOrderUseCase';
import CreatePosOrderUseCase from '../../application/use-cases/orders/CreatePosOrderUseCase';
import UpdateBillUseCase from '../../application/use-cases/orders/UpdateBillUseCase';
import ChangeOrderStatusUseCase from '../../application/use-cases/orders/ChangeOrderStatusUseCase';
import DeleteOrderUseCase from '../../application/use-cases/orders/DeleteOrderUseCase';
import SubmitSlipUseCase from '../../application/use-cases/orders/SubmitSlipUseCase';
import { CancelOwnOrderUseCase } from '../../application/use-cases/orders/cancelOrder';
import { presentOrder } from '../../application/presenters/OrderPresenter';
import { PACK_STATUSES, billTotals, canSeeOrder, guestOwnsOrder } from '../../domain/orderRules';
import { quoteShipping } from '../../application/use-cases/orders/pricedLines';
import { ROLES, effectiveRole, isSalesDesk } from '../../domain/roles';
import { fail, notFound } from '../../domain/errors';
import { audit, idParam, pageParams, shopIdOf, viewer } from './http';
import { orderChanged } from '../../infrastructure/realtime/orderNotifier';
import CreateReturnUseCase from '../../application/use-cases/orders/CreateReturnUseCase';
import CollectCodUseCase from '../../application/use-cases/orders/CollectCodUseCase';
import returnRepository from '../../infrastructure/repositories/ReturnRepository';

const createOrderUseCase = new CreateOrderUseCase(orderRepository, pricingRepository, shippingRepository, couponRepository, loyaltyRepository, dealRepository);
const createPosOrderUseCase = new CreatePosOrderUseCase(orderRepository, pricingRepository, shippingRepository, userRepository);
const updateBillUseCase = new UpdateBillUseCase(orderRepository, pricingRepository, shippingRepository);
const cancelOwnOrderUseCase = new CancelOwnOrderUseCase(orderRepository);
const changeStatusUseCase = new ChangeOrderStatusUseCase(orderRepository);
const createReturnUseCase = new CreateReturnUseCase(orderRepository, returnRepository);
const collectCodUseCase = new CollectCodUseCase(orderRepository);
const deleteOrderUseCase = new DeleteOrderUseCase(orderRepository);
const submitSlipUseCase = new SubmitSlipUseCase(orderRepository, slipVerifier, { saveSlip, removeSlip, sha256 });

/**
 * The caller's role over one bill. Staff rights apply only to bills of the shop they work in
 * (the platform admin: every shop). Anywhere else a shop owner or employee is just a customer, so
 * their own purchase from another shop is theirs to see, but never theirs to manage.
 */
function roleOverOrder(req: any, order: { shopId: number }): string {
  if (req.user?.role === ROLES.admin) return ROLES.admin;
  const eff = effectiveRole(req.user) ?? ROLES.customer;
  return eff !== ROLES.customer && order.shopId === req.user?.shopId ? eff : ROLES.customer;
}

// Someone else's bill answers "not found", so its existence is not given away.
// Sets req.orderRole: how this caller may see the bill (presenters use it).
async function visibleOrder(req: any) {
  const order = await orderRepository.getById(idParam(req.params.id));
  const role = roleOverOrder(req, order);
  if (!canSeeOrder(order as any, { ...req.user, role })) throw notFound('Order not found');
  req.orderRole = role;
  return order;
}

/** A bill the caller manages as staff of its shop (edit, status, returns, slips, delete). */
async function staffOrder(req: any) {
  const order = await visibleOrder(req);
  if (req.orderRole === ROLES.customer) throw notFound('Order not found');
  return order;
}

async function guestOrder(orderNo: string, phone: string) {
  const order = await orderRepository.findByOrderNo(String(orderNo || '').trim());
  if (!order || !guestOwnsOrder(order, phone)) throw notFound('Order not found');
  return order;
}

class OrderController {
  async create(req: any, res: any, next: any) {
    try {
      // One bill per shop in the cart, all placed together (see CreateOrderUseCase).
      const orders = await createOrderUseCase.execute(viewer(req), req.body);
      if (req.user?.role === ROLES.customer) void cartRepository.clear(req.user.userId).catch(() => undefined);
      for (const order of orders) {
        audit(req, 'create', 'order', order.orderId, { orderNo: order.orderNo, total: Number(order.totalAmount), shopId: order.shopId, bills: orders.length });
        orderChanged(null, order);
      }
      // A customer's own bills are shown as a customer, whatever shop they also work in.
      const views = orders.map((o) => presentOrder(o, ROLES.customer));
      res.status(201).json({ success: true, data: { order: views[0], orders: views } });
    } catch (error) {
      next(error);
    }
  }

  async createPos(req: any, res: any, next: any) {
    try {
      const order = await createPosOrderUseCase.execute(viewer(req), req.body);
      audit(req, 'create', 'order', order.orderId, { orderNo: order.orderNo, channel: 'staff', total: Number(order.totalAmount) });
      orderChanged(null, order);
      res.status(201).json({ success: true, data: { order: presentOrder(order, roleOverOrder(req, order)) } });
    } catch (error) {
      next(error);
    }
  }

  async track(req: any, res: any, next: any) {
    try {
      const order = await guestOrder(req.query.orderNo, req.query.phone);
      res.json({ success: true, data: { order: presentOrder(order, ROLES.customer) } });
    } catch (error) {
      next(error);
    }
  }

  async myOrders(req: any, res: any, next: any) {
    try {
      const { search, page, limit } = pageParams(req.query);
      const result = await orderRepository.list({ customerId: req.user.userId, search, page, limit, status: req.query.status || undefined });
      res.json({ success: true, data: { ...result, orders: result.orders.map((o) => presentOrder(o, ROLES.customer, req.user.userId)) } });
    } catch (error) {
      next(error);
    }
  }

  // Back office list. Pack team sees only bills an admin sent to packing, and no money.
  async list(req: any, res: any, next: any) {
    try {
      const role = effectiveRole(req.user) ?? req.user.role;
      const { search, page, limit } = pageParams(req.query);
      const status = req.query.status ? String(req.query.status) : undefined;
      const isPack = role === ROLES.packTeam;
      const packStatuses = status
        ? (PACK_STATUSES.includes(status as any) ? [status] : []) // other statuses are not theirs to see
        : PACK_STATUSES.filter((s) => s !== 'shipped');
      const slipStatus = ['pending_review', 'verified', 'rejected', 'none'].includes(String(req.query.slipStatus)) ? String(req.query.slipStatus) : undefined;
      const result = await orderRepository.list({
        shopId: shopIdOf(req),
        search, page, limit,
        ...(isPack ? { statuses: packStatuses } : { status, slipStatus, codPending: req.query.codPending === '1' }),
        limitedSearch: isPack,
      });
      res.json({ success: true, data: { ...result, orders: result.orders.map((o) => presentOrder(o, role)) } });
    } catch (error) {
      next(error);
    }
  }

  // Back office alerts. The client sends back `now` as the next `since`, so the
  // server clock decides what is new. The pack team hears only about bills to pack, without money.
  async activity(req: any, res: any, next: any) {
    try {
      const now = new Date();
      const asked = req.query.since ? new Date(String(req.query.since)) : now;
      // Never look back more than a day, whatever the client sends.
      const since = Number.isNaN(asked.getTime()) || asked > now ? now : new Date(Math.max(asked.getTime(), now.getTime() - 24 * 60 * 60 * 1000));
      const isPack = (effectiveRole(req.user) ?? req.user.role) === ROLES.packTeam;
      const result = await orderRepository.activitySince(since, { packOnly: isPack, shopId: shopIdOf(req) });
      const view = (o: any, at: Date | null) => ({
        orderId: o.orderId,
        orderNo: o.orderNo,
        recipientName: o.recipientName,
        at,
        ...(isPack ? {} : { totalAmount: Number(o.totalAmount) }),
      });
      res.json({
        success: true,
        data: {
          now,
          newOrders: result.newOrders.map((o) => view(o, o.createdAt)),
          newSlips: result.newSlips.map((o) => view(o, o.slipUploadedAt)),
          toPack: result.toPack.map((o) => view(o, o.confirmedAt)),
        },
      });
    } catch (error) {
      next(error);
    }
  }

  async countByStatus(req: any, res: any, next: any) {
    try {
      const counts = await orderRepository.countByStatus(shopIdOf(req));
      const visible = (effectiveRole(req.user) ?? req.user.role) === ROLES.packTeam
        ? Object.fromEntries(Object.entries(counts).filter(([s]) => PACK_STATUSES.includes(s as any)))
        : counts;
      res.json({ success: true, data: { counts: visible } });
    } catch (error) {
      next(error);
    }
  }

  async get(req: any, res: any, next: any) {
    try {
      const order = await visibleOrder(req);
      res.json({ success: true, data: { order: presentOrder(order, req.orderRole, req.user.userId) } });
    } catch (error) {
      next(error);
    }
  }

  async updateBill(req: any, res: any, next: any) {
    try {
      const before = await staffOrder(req);
      const orderId = before.orderId;
      const order = await updateBillUseCase.execute(orderId, viewer(req), req.body);
      audit(req, 'update', 'order', orderId, {
        before: { total: Number(before.totalAmount), discount: Number(before.discount), items: before.items.map((i) => ({ sku: i.product.sku, qty: i.qty, unitPrice: Number(i.unitPrice), status: i.status })) },
        changes: req.body,
      });
      orderChanged(before, order);
      res.json({ success: true, data: { order: presentOrder(order, req.orderRole) } });
    } catch (error) {
      next(error);
    }
  }

  /** Admin: the courier paid the shop the cash it collected for this delivered COD parcel. */
  async collectCod(req: any, res: any, next: any) {
    try {
      const before = await staffOrder(req);
      const orderId = before.orderId;
      const order = await collectCodUseCase.execute(orderId);
      audit(req, 'update', 'order', orderId, { codCollected: Number(order.totalAmount) });
      orderChanged(before, order);
      res.json({ success: true, data: { order: presentOrder(order, req.orderRole) } });
    } catch (error) {
      next(error);
    }
  }

  /** Goods back after delivery (admin): restock or write off per line, refund recorded. */
  async createReturn(req: any, res: any, next: any) {
    try {
      const existing = await staffOrder(req);
      const orderId = existing.orderId;
      const { ret, order } = await createReturnUseCase.execute(orderId, viewer(req), req.body);
      audit(req, 'create', 'order_return', ret.returnId, {
        orderId, returnNo: ret.returnNo, refundAmount: Number(ret.refundAmount),
        lines: ret.items.map((i: any) => ({ itemId: i.orderItemId, qty: i.qty, restock: i.restock })),
      });
      orderChanged(order, order);
      res.status(201).json({ success: true, data: { order: presentOrder(order, req.orderRole) } });
    } catch (error) {
      next(error);
    }
  }

  async changeStatus(req: any, res: any, next: any) {
    try {
      const before = await staffOrder(req);
      const orderId = before.orderId;
      const order = await changeStatusUseCase.execute(orderId, viewer(req), req.body);
      audit(req, 'status_change', 'order', orderId, { from: before.status, to: order.status, trackingNo: req.body.trackingNo });
      orderChanged(before, order);
      res.json({ success: true, data: { order: presentOrder(order, req.orderRole) } });
    } catch (error) {
      next(error);
    }
  }

  async remove(req: any, res: any, next: any) {
    try {
      const existing = await staffOrder(req);
      const order = await deleteOrderUseCase.execute(existing.orderId, viewer(req));
      await removeSlip(order.slipUrl);
      audit(req, 'delete', 'order', order.orderId, { orderNo: order.orderNo, status: order.status, total: Number(order.totalAmount) });
      orderChanged(order, order);
      res.json({ success: true, message: 'Order deleted' });
    } catch (error) {
      next(error);
    }
  }

  // ─── Slips ───────────────────────────────────────────────
  async uploadSlip(req: any, res: any, next: any) {
    try {
      const order = await visibleOrder(req);
      if (req.orderRole === ROLES.packTeam) throw notFound('Order not found');
      const updated = await submitSlipUseCase.execute(order, req.file);
      audit(req, 'slip_upload', 'order', order.orderId, { slipStatus: updated.slipStatus, message: updated.slipMessage });
      orderChanged(order, updated);
      res.json({ success: true, data: { order: presentOrder(updated, req.orderRole) } });
    } catch (error) {
      next(error);
    }
  }

  // A signed-in customer cancels their own unpaid bill (stock goes back).
  async cancelOwn(req: any, res: any, next: any) {
    try {
      const order = await orderRepository.getById(idParam(req.params.id));
      if (req.user.role !== ROLES.customer || order.customerId !== req.user.userId) throw notFound('Order not found');
      const updated = await cancelOwnOrderUseCase.execute(order.orderId);
      audit(req, 'customer_cancel', 'order', order.orderId, { orderNo: order.orderNo });
      orderChanged(order, updated);
      res.json({ success: true, data: { order: presentOrder(updated, ROLES.customer) } });
    } catch (error) {
      next(error);
    }
  }

  // The same for a guest, who proves the bill is theirs with the order number and phone.
  async cancelGuest(req: any, res: any, next: any) {
    try {
      const order = await guestOrder(req.body.orderNo, req.body.phone);
      const updated = await cancelOwnOrderUseCase.execute(order.orderId);
      audit(req, 'customer_cancel', 'order', order.orderId, { orderNo: order.orderNo, guest: true });
      orderChanged(order, updated);
      res.json({ success: true, data: { order: presentOrder(updated, ROLES.customer) } });
    } catch (error) {
      next(error);
    }
  }

  async uploadGuestSlip(req: any, res: any, next: any) {
    try {
      const order = await guestOrder(req.body.orderNo, req.body.phone);
      const updated = await submitSlipUseCase.execute(order, req.file);
      audit(req, 'slip_upload', 'order', order.orderId, { slipStatus: updated.slipStatus, guest: true });
      orderChanged(order, updated);
      res.json({ success: true, data: { order: presentOrder(updated, ROLES.customer) } });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Guest / Facebook Live CF buyer updates their courier, destination branch, recipient name,
   * phone and shipping address on an unpaid bill before uploading a payment slip.
   */
  async updateGuestDelivery(req: any, res: any, next: any) {
    try {
      const order = await guestOrder(req.body.orderNo, req.body.phone);
      if (order.status !== 'pending_payment' || order.slipStatus === 'pending_review' || order.slipStatus === 'verified') {
        throw fail('This bill can no longer be edited', 409);
      }
      const nextCourier = String(req.body.courier || 'pickup');
      const destinationBranch = nextCourier === 'pickup' ? null : String(req.body.destinationBranch || '').trim() || null;
      if (nextCourier !== 'pickup' && !destinationBranch) {
        throw fail('Destination branch is required', 400);
      }

      const lines = order.items.map((i) => ({
        qty: i.qty,
        unitPrice: Number(i.unitPrice),
        costPrice: Number(i.costPrice),
        status: i.status,
      }));
      const pieces = lines.reduce((t, l) => t + l.qty, 0);
      const shippingCost = await quoteShipping(
        shippingRepository,
        nextCourier,
        pieces,
        undefined,
        order.paymentMethod === 'cod',
      );
      const totals = billTotals(lines, Number(order.discount), shippingCost);
      const nextPhone = String(req.body.contactPhone || '').trim() || order.contactPhone;

      const updated = await orderRepository.update(order.orderId, {
        courier: nextCourier as any,
        destinationBranch,
        recipientName: String(req.body.recipientName || '').trim() || order.recipientName,
        contactPhone: nextPhone,
        shippingAddress: String(req.body.shippingAddress || '').trim(),
        ...totals,
      });
      audit(req, 'update', 'order', order.orderId, {
        guestDelivery: true,
        courier: nextCourier,
        destinationBranch,
        total: Number(updated.totalAmount),
      });
      orderChanged(order, updated);
      res.json({ success: true, data: { order: presentOrder(updated, ROLES.customer) } });
    } catch (error) {
      next(error);
    }
  }

  // Staff marks a slip as wrong, so the customer can send another.
  async rejectSlip(req: any, res: any, next: any) {
    try {
      const order = await staffOrder(req);
      if (order.status !== 'pending_payment' || !order.slipUrl) throw fail('There is no slip waiting to be checked', 409);
      const updated = await orderRepository.update(order.orderId, {
        slipStatus: 'rejected',
        // Only the staff member's own words are stored; without them the screens show a generic, translated line.
        slipMessage: req.body.reason ? String(req.body.reason).slice(0, 255) : null,
      });
      audit(req, 'reject', 'order_slip', order.orderId, { reason: req.body.reason });
      orderChanged(order, updated);
      res.json({ success: true, data: { order: presentOrder(updated, req.orderRole) } });
    } catch (error) {
      next(error);
    }
  }

  // Slip image for the order owner or staff (never public).
  async slipImage(req: any, res: any, next: any) {
    try {
      const order = await visibleOrder(req);
      if (!order.slipUrl || !(isSalesDesk(req.orderRole) || order.customerId === req.user.userId)) throw notFound('Slip not found');
      res.sendFile(slipPath(order.slipUrl), (err) => err && next(notFound('Slip not found')));
    } catch (error) {
      next(error);
    }
  }
}

export default new OrderController();

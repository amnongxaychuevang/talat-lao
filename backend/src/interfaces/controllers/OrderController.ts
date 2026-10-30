import orderRepository from '../../infrastructure/repositories/OrderRepository';
import pricingRepository from '../../infrastructure/repositories/PricingRepository';
import shippingRepository from '../../infrastructure/repositories/ShippingRepository';
import userRepository from '../../infrastructure/repositories/UserRepository';
import couponRepository from '../../infrastructure/repositories/CouponRepository';
import slipVerifier from '../../infrastructure/payments/SlipVerifier';
import { saveSlip, removeSlip, sha256, slipPath } from '../../infrastructure/storage/FileStorage';
import CreateOrderUseCase from '../../application/use-cases/orders/CreateOrderUseCase';
import CreatePosOrderUseCase from '../../application/use-cases/orders/CreatePosOrderUseCase';
import UpdateBillUseCase from '../../application/use-cases/orders/UpdateBillUseCase';
import ChangeOrderStatusUseCase from '../../application/use-cases/orders/ChangeOrderStatusUseCase';
import DeleteOrderUseCase from '../../application/use-cases/orders/DeleteOrderUseCase';
import SubmitSlipUseCase from '../../application/use-cases/orders/SubmitSlipUseCase';
import { CancelOwnOrderUseCase } from '../../application/use-cases/orders/cancelOrder';
import { presentOrder } from '../../application/presenters/OrderPresenter';
import { PACK_STATUSES, canSeeOrder, guestOwnsOrder } from '../../domain/orderRules';
import { ROLES, isSalesDesk } from '../../domain/roles';
import { fail, notFound } from '../../domain/errors';
import { audit, idParam, pageParams, viewer } from './http';

const createOrderUseCase = new CreateOrderUseCase(orderRepository, pricingRepository, shippingRepository, couponRepository);
const createPosOrderUseCase = new CreatePosOrderUseCase(orderRepository, pricingRepository, shippingRepository, userRepository);
const updateBillUseCase = new UpdateBillUseCase(orderRepository, pricingRepository, shippingRepository);
const cancelOwnOrderUseCase = new CancelOwnOrderUseCase(orderRepository);
const changeStatusUseCase = new ChangeOrderStatusUseCase(orderRepository);
const deleteOrderUseCase = new DeleteOrderUseCase(orderRepository);
const submitSlipUseCase = new SubmitSlipUseCase(orderRepository, slipVerifier, { saveSlip, removeSlip, sha256 });

// Someone else's bill answers "not found", so its existence is not given away.
async function visibleOrder(req: any) {
  const order = await orderRepository.getById(idParam(req.params.id));
  if (!canSeeOrder(order as any, req.user)) throw notFound('Order not found');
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
      const order = await createOrderUseCase.execute(viewer(req), req.body);
      audit(req, 'create', 'order', order.orderId, { orderNo: order.orderNo, total: Number(order.totalAmount) });
      res.status(201).json({ success: true, data: { order: presentOrder(order, req.user?.role ?? ROLES.customer) } });
    } catch (error) {
      next(error);
    }
  }

  async createPos(req: any, res: any, next: any) {
    try {
      const order = await createPosOrderUseCase.execute(viewer(req), req.body);
      audit(req, 'create', 'order', order.orderId, { orderNo: order.orderNo, channel: 'staff', total: Number(order.totalAmount) });
      res.status(201).json({ success: true, data: { order: presentOrder(order, req.user.role) } });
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
      res.json({ success: true, data: { ...result, orders: result.orders.map((o) => presentOrder(o, ROLES.customer)) } });
    } catch (error) {
      next(error);
    }
  }

  // Back office list. Pack team sees only bills an admin sent to packing, and no money.
  async list(req: any, res: any, next: any) {
    try {
      const role = req.user.role;
      const { search, page, limit } = pageParams(req.query);
      const status = req.query.status ? String(req.query.status) : undefined;
      const isPack = role === ROLES.packTeam;
      const packStatuses = status
        ? (PACK_STATUSES.includes(status as any) ? [status] : []) // other statuses are not theirs to see
        : PACK_STATUSES.filter((s) => s !== 'shipped');
      const slipStatus = ['pending_review', 'verified', 'rejected', 'none'].includes(String(req.query.slipStatus)) ? String(req.query.slipStatus) : undefined;
      const result = await orderRepository.list({
        search, page, limit,
        ...(isPack ? { statuses: packStatuses } : { status, slipStatus }),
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
      const isPack = req.user.role === ROLES.packTeam;
      const result = await orderRepository.activitySince(since, { packOnly: isPack });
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
      const counts = await orderRepository.countByStatus();
      const visible = req.user.role === ROLES.packTeam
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
      res.json({ success: true, data: { order: presentOrder(order, req.user.role) } });
    } catch (error) {
      next(error);
    }
  }

  async updateBill(req: any, res: any, next: any) {
    try {
      const orderId = idParam(req.params.id);
      const before = await orderRepository.getById(orderId);
      const order = await updateBillUseCase.execute(orderId, viewer(req), req.body);
      audit(req, 'update', 'order', orderId, {
        before: { total: Number(before.totalAmount), discount: Number(before.discount), items: before.items.map((i) => ({ sku: i.product.sku, qty: i.qty, unitPrice: Number(i.unitPrice), status: i.status })) },
        changes: req.body,
      });
      res.json({ success: true, data: { order: presentOrder(order, req.user.role) } });
    } catch (error) {
      next(error);
    }
  }

  async changeStatus(req: any, res: any, next: any) {
    try {
      const orderId = idParam(req.params.id);
      const before = await orderRepository.getById(orderId);
      const order = await changeStatusUseCase.execute(orderId, viewer(req), req.body);
      audit(req, 'status_change', 'order', orderId, { from: before.status, to: order.status, trackingNo: req.body.trackingNo });
      res.json({ success: true, data: { order: presentOrder(order, req.user.role) } });
    } catch (error) {
      next(error);
    }
  }

  async remove(req: any, res: any, next: any) {
    try {
      const order = await deleteOrderUseCase.execute(idParam(req.params.id), viewer(req));
      await removeSlip(order.slipUrl);
      audit(req, 'delete', 'order', order.orderId, { orderNo: order.orderNo, status: order.status, total: Number(order.totalAmount) });
      res.json({ success: true, message: 'Order deleted' });
    } catch (error) {
      next(error);
    }
  }

  // ─── Slips ───────────────────────────────────────────────
  async uploadSlip(req: any, res: any, next: any) {
    try {
      const order = await visibleOrder(req);
      if (req.user.role === ROLES.packTeam) throw notFound('Order not found');
      const updated = await submitSlipUseCase.execute(order, req.file);
      audit(req, 'slip_upload', 'order', order.orderId, { slipStatus: updated.slipStatus, message: updated.slipMessage });
      res.json({ success: true, data: { order: presentOrder(updated, req.user.role) } });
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
      res.json({ success: true, data: { order: presentOrder(updated, ROLES.customer) } });
    } catch (error) {
      next(error);
    }
  }

  // Staff marks a slip as wrong, so the customer can send another.
  async rejectSlip(req: any, res: any, next: any) {
    try {
      const order = await orderRepository.getById(idParam(req.params.id));
      if (order.status !== 'pending_payment' || !order.slipUrl) throw fail('There is no slip waiting to be checked', 409);
      const updated = await orderRepository.update(order.orderId, {
        slipStatus: 'rejected',
        // Only the staff member's own words are stored; without them the screens show a generic, translated line.
        slipMessage: req.body.reason ? String(req.body.reason).slice(0, 255) : null,
      });
      audit(req, 'reject', 'order_slip', order.orderId, { reason: req.body.reason });
      res.json({ success: true, data: { order: presentOrder(updated, req.user.role) } });
    } catch (error) {
      next(error);
    }
  }

  // Slip image for the order owner or staff (never public).
  async slipImage(req: any, res: any, next: any) {
    try {
      const order = await visibleOrder(req);
      if (!order.slipUrl || !(isSalesDesk(req.user.role) || order.customerId === req.user.userId)) throw notFound('Slip not found');
      res.sendFile(slipPath(order.slipUrl), (err) => err && next(notFound('Slip not found')));
    } catch (error) {
      next(error);
    }
  }
}

export default new OrderController();

import orderRepository from '../../infrastructure/repositories/OrderRepository';
import pushSubscriptionRepository from '../../infrastructure/repositories/PushSubscriptionRepository';
import orderEventHub from '../../infrastructure/realtime/OrderEventHub';
import { pushPublicKey } from '../../infrastructure/push/WebPush';
import { guestOwnsOrder } from '../../domain/orderRules';
import { ROLES, effectiveRole } from '../../domain/roles';
import { fail, notFound } from '../../domain/errors';

async function guestOrder(orderNo: unknown, phone: unknown) {
  const order = await orderRepository.findByOrderNo(String(orderNo || '').trim());
  if (!order || !guestOwnsOrder(order, String(phone || ''))) throw notFound('Order not found');
  return order;
}

// Live order updates (event stream) and phone notifications (Web Push).
class LiveController {
  // Back office: every bill its role & active shop may see. Customer: their own bills.
  stream(req: any, res: any) {
    const { userId, shopId } = req.user;
    const eff = effectiveRole(req.user) ?? req.user.role;
    orderEventHub.subscribe(
      req,
      res,
      eff === ROLES.customer ? { kind: 'customer', userId } : { kind: 'staff', role: eff, userId, shopId },
    );
  }

  // A guest on the tracking page: that one bill.
  async trackStream(req: any, res: any, next: any) {
    try {
      const order = await guestOrder(req.query.orderNo, req.query.phone);
      orderEventHub.subscribe(req, res, { kind: 'guest', orderId: order.orderId });
    } catch (error) {
      next(error);
    }
  }

  pushKey(req: any, res: any) {
    res.json({ success: true, data: { publicKey: pushPublicKey() } });
  }

  async subscribe(req: any, res: any, next: any) {
    try {
      if (!pushPublicKey()) throw fail('Notifications are not set up on this shop', 503);
      const { endpoint, keys, lang, orderNo, phone } = req.body;
      const userId = req.user?.role === ROLES.customer ? req.user.userId : null;
      const orderId = orderNo ? (await guestOrder(orderNo, phone)).orderId : null;
      if (!userId && !orderId) throw fail('Sign in or open your order first');
      await pushSubscriptionRepository.save({ endpoint, p256dh: keys.p256dh, auth: keys.auth, userId, orderId, lang });
      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  }

  async unsubscribe(req: any, res: any, next: any) {
    try {
      await pushSubscriptionRepository.remove(req.body.endpoint);
      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  }
}

export default new LiveController();

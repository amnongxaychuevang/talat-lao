import type { Request, Response } from 'express';
import { PACK_STATUSES, type OrderStatus } from '../../domain/orderRules';
import { ROLES, isSalesDesk } from '../../domain/roles';

// Live order updates over Server-Sent Events. Each open page keeps one stream; when a bill
// changes, the pages allowed to see it get `{ orderId }` and reload it through the normal API,
// so what each role may see is still decided there. One backend instance is assumed (see DEPLOY.md).

export type Listener =
  | { kind: 'staff'; role: string; userId: number; shopId?: number }
  | { kind: 'customer'; userId: number }
  | { kind: 'guest'; orderId: number };

export interface OrderEvent {
  orderId: number;
  shopId?: number | null;
  customerId: number | null;
  /** Status before and after the change: the pack team hears a bill that is, or was, theirs. */
  statuses: OrderStatus[];
}

const HEARTBEAT_MS = 25_000;
// Streams are closed now and then so the client reconnects with a fresh (or revoked) token.
const MAX_OPEN_MS = 10 * 60_000;
const MAX_LISTENERS = 2000;

function mayHear(l: Listener, e: OrderEvent) {
  if (l.kind === 'customer') return e.customerId === l.userId;
  if (l.kind === 'guest') return e.orderId === l.orderId;
  if (l.shopId && e.shopId && l.shopId !== e.shopId) return false;
  if (isSalesDesk(l.role)) return true;
  return l.role === ROLES.packTeam && e.statuses.some((s) => PACK_STATUSES.includes(s));
}

class OrderEventHub {
  private open = new Map<Response, Listener>();

  /** Turns the response into an event stream until the client goes away. */
  subscribe(req: Request, res: Response, listener: Listener) {
    if (this.open.size >= MAX_LISTENERS) {
      res.status(503).json({ success: false, message: 'Too many live connections, please try again shortly' });
      return;
    }
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no', // nginx: pass each event on at once
    });
    res.write(': open\n\n');
    this.open.set(res, listener);
    const beat = setInterval(() => res.write(': ping\n\n'), HEARTBEAT_MS);
    const stop = setTimeout(() => res.end(), MAX_OPEN_MS);
    req.on('close', () => {
      clearInterval(beat);
      clearTimeout(stop);
      this.open.delete(res);
    });
  }

  /**
   * Back-office data other than bills changed (stock bills, expenses, products…): the sales desk
   * pages showing that area reload it. Only the area name is sent; the person who made the change
   * already has the result on screen, so their own pages are skipped.
   */
  publishWork(area: string, byUserId: number | null, shopId?: number) {
    const message = `event: work\ndata: ${JSON.stringify({ area })}\n\n`;
    for (const [res, listener] of this.open) {
      if (listener.kind === 'staff' && isSalesDesk(listener.role) && listener.userId !== byUserId) {
        if (shopId && listener.shopId && listener.shopId !== shopId) continue;
        res.write(message);
      }
    }
  }

  publish(e: OrderEvent) {
    const message = `event: order\ndata: ${JSON.stringify({ orderId: e.orderId })}\n\n`;
    for (const [res, listener] of this.open) {
      if (mayHear(listener, e)) res.write(message);
    }
  }
}

export default new OrderEventHub();

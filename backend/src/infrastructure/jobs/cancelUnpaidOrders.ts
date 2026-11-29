import { scheduleJob } from './jobRunner';
import orderRepository from '../repositories/OrderRepository';
import paymentSettingRepository from '../repositories/PaymentSettingRepository';
import auditLogRepository from '../repositories/AuditLogRepository';
import { CancelUnpaidOrdersUseCase } from '../../application/use-cases/orders/cancelOrder';
import { orderChanged } from '../realtime/orderNotifier';

const EVERY_MS = 10 * 60 * 1000;
const useCase = new CancelUnpaidOrdersUseCase(orderRepository);

/** One pass: cancel overdue unpaid online bills (stock back) and note each in the audit log as the system. */
export async function cancelUnpaidOrdersOnce() {
  const { unpaidCancelHours } = await paymentSettingRepository.get();
  const cancelled = await useCase.execute(unpaidCancelHours);
  for (const o of cancelled) {
    await auditLogRepository.log({ userId: null, action: 'auto_cancel', entityType: 'order', entityId: o.orderId, detail: { orderNo: o.orderNo, hours: unpaidCancelHours } });
    orderChanged({ status: 'pending_payment' }, await orderRepository.getById(o.orderId));
  }
  return cancelled;
}

/** Runs shortly after start, then every 10 minutes; only one backend container runs it at a time. */
export function startUnpaidOrderJob() {
  scheduleJob('cancel_unpaid_orders', EVERY_MS, 30_000, cancelUnpaidOrdersOnce);
}

import { domainEventBus } from '../../../shared/events/DomainEventBus';
import { ORDER_EVENTS, type OrderStatusChangedEvent } from '../domain/OrderEvents';

let registered = false;

/**
 * Registers decoupled Domain Event listeners for the Orders bounded context.
 * Cross-module reactions (analytics, notifications, audit) subscribe here
 * without coupling ChangeOrderStatusUseCase to external services.
 */
export function registerOrderEventHandlers() {
  if (registered) return;
  registered = true;

  domainEventBus.subscribe<OrderStatusChangedEvent>(ORDER_EVENTS.STATUS_CHANGED, (event) => {
    if (process.env.NODE_ENV !== 'test') {
      console.info(`[DomainEvent] ${ORDER_EVENTS.STATUS_CHANGED}: #${event.orderNo} ${event.previousStatus} -> ${event.newStatus}`);
    }
  });
}

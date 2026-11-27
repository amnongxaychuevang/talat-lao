export type DomainEventHandler<T = unknown> = (payload: T) => void | Promise<void>;

/**
 * Lightweight in-process Domain Event Bus for cross-module communication
 * in a Modular Monolith without coupling module internals.
 */
class DomainEventBus {
  private readonly handlers = new Map<string, Set<DomainEventHandler<any>>>();

  subscribe<T>(eventName: string, handler: DomainEventHandler<T>): () => void {
    let set = this.handlers.get(eventName);
    if (!set) {
      set = new Set();
      this.handlers.set(eventName, set);
    }
    set.add(handler);
    return () => set!.delete(handler);
  }

  async publish<T>(eventName: string, payload: T): Promise<void> {
    const set = this.handlers.get(eventName);
    if (!set || set.size === 0) return;
    await Promise.allSettled([...set].map((fn) => fn(payload)));
  }
}

export const domainEventBus = new DomainEventBus();

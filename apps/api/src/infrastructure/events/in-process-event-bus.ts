import { Logger } from '@nestjs/common';
import type { DomainEvent } from '../../shared-kernel/domain/aggregate-root.js';
import type { EventBus, EventHandler } from '../../shared-kernel/application/event-bus.js';

/** Synchronous in-process bus: handlers run inside the caller's transaction. */
export class InProcessEventBus implements EventBus {
  private readonly handlers = new Map<string, EventHandler[]>();
  private readonly logger = new Logger('EventBus');

  subscribe<E extends DomainEvent>(type: E['type'], handler: EventHandler<E>): void {
    const list = this.handlers.get(type) ?? [];
    list.push(handler as EventHandler);
    this.handlers.set(type, list);
  }

  async publish(events: readonly DomainEvent[]): Promise<void> {
    for (const e of events) {
      for (const h of this.handlers.get(e.type) ?? []) {
        this.logger.debug(`dispatch ${e.type}`);
        await h(e);
      }
    }
  }
}

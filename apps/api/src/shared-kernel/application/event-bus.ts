import type { DomainEvent } from '../domain/aggregate-root.js';

export const EVENT_BUS = Symbol('EventBus');

export type EventHandler<E extends DomainEvent = DomainEvent> = (event: E) => Promise<void> | void;

export interface EventBus {
  publish(events: readonly DomainEvent[]): Promise<void>;
  subscribe<E extends DomainEvent>(type: E['type'], handler: EventHandler<E>): void;
}

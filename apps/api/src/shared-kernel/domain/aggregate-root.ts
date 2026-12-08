export interface DomainEvent {
  readonly type: string;
  readonly occurredAt: Date;
}

export abstract class AggregateRoot {
  #events: DomainEvent[] = [];

  protected record(event: DomainEvent): void {
    this.#events.push(event);
  }

  pullEvents(): DomainEvent[] {
    const out = this.#events;
    this.#events = [];
    return out;
  }
}

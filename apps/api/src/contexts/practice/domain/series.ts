import { invariant } from '../../../shared-kernel/domain/domain-error.js';
import { newId, type OwnerId } from '../../../shared-kernel/domain/ids.js';
import { addDays, diffDays } from '../../../shared-kernel/domain/local-date.js';
import type { SessionMode } from './client.js';
import type { PaymentMethod } from './session.js';

/** Weekly repeat days ahead to keep materialized (legacy HORIZON). */
export const HORIZON_DAYS = 62;

export interface SeriesProps {
  id: string;
  ownerId: OwnerId;
  clientId: string;
  anchorDate: string;
  startTime: string;
  durationMin: number | null;
  priceMinor: number;
  paymentMethod: PaymentMethod;
  serviceId: string | null;
  serviceName: string | null;
  mode: SessionMode | null;
  materializedUntil: string;
  active: boolean;
  endedOn: string | null;
  legacyRef: string | null;
}

/** Template of a weekly recurring appointment; occurrences are materialized as sessions. */
export class RecurringSeries {
  private constructor(private props: SeriesProps) {}

  static start(input: Omit<SeriesProps, 'id' | 'materializedUntil' | 'active' | 'endedOn' | 'legacyRef'> & {
    id?: string;
    legacyRef?: string | null;
  }): RecurringSeries {
    invariant(input.priceMinor >= 0, 'Цена не может быть отрицательной');
    return new RecurringSeries({
      ...input,
      id: input.id ?? newId(),
      materializedUntil: input.anchorDate,
      active: true,
      endedOn: null,
      legacyRef: input.legacyRef ?? null,
    });
  }

  static restore(props: SeriesProps): RecurringSeries {
    return new RecurringSeries({ ...props });
  }

  get id() {
    return this.props.id;
  }
  get clientId() {
    return this.props.clientId;
  }
  get active() {
    return this.props.active;
  }
  get materializedUntil() {
    return this.props.materializedUntil;
  }

  snapshot(): Readonly<SeriesProps> {
    return { ...this.props };
  }

  /** Occurrence dates on the anchor cadence after materializedUntil, up to `until` inclusive. */
  pendingDates(until: string): string[] {
    if (!this.props.active) return [];
    const out: string[] = [];
    const gap = diffDays(this.props.materializedUntil, this.props.anchorDate);
    let k = Math.floor(gap / 7) + 1;
    for (;;) {
      const d = addDays(this.props.anchorDate, 7 * k);
      if (d > until) break;
      if (!this.props.endedOn || d <= this.props.endedOn) out.push(d);
      k += 1;
    }
    return out;
  }

  markMaterialized(until: string): void {
    if (until > this.props.materializedUntil) this.props.materializedUntil = until;
  }

  stop(on: string): void {
    this.props.active = false;
    this.props.endedOn = on;
  }

  template() {
    const { startTime, durationMin, priceMinor, paymentMethod, serviceId, serviceName, mode } = this.props;
    return { startTime, durationMin, priceMinor, paymentMethod, serviceId, serviceName, mode };
  }
}

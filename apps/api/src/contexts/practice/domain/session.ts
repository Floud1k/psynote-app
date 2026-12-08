import { DomainError, invariant } from '../../../shared-kernel/domain/domain-error.js';
import { newId, type OwnerId } from '../../../shared-kernel/domain/ids.js';
import { toMinutes } from '../../../shared-kernel/domain/local-date.js';
import type { SessionMode } from './client.js';

export type PaymentMethod = 'cash' | 'card';
export type SessionStatus = 'scheduled' | 'cancelled' | 'no_show';
export type SessionTiming = 'later' | 'now' | 'done';
export type TechniqueRating = 0 | 1 | 2;
export type GoalMark = -1 | 0 | 1;

export interface SessionNote {
  did: string;
  obs: string;
  hw: string;
  plan: string;
}

export interface SessionTechnique {
  slug: string;
  title: string;
  rating: TechniqueRating | null;
}

export interface SessionProps {
  id: string;
  ownerId: OwnerId;
  clientId: string;
  seriesId: string | null;
  originalDate: string;
  date: string;
  time: string;
  durationMin: number | null;
  priceMinor: number;
  paymentMethod: PaymentMethod;
  paid: boolean;
  serviceId: string | null;
  serviceName: string | null;
  mode: SessionMode | null;
  status: SessionStatus;
  packageId: string | null;
  noPackage: boolean;
  note: SessionNote | null;
  techniques: SessionTechnique[];
  goalMarks: Record<string, GoalMark>;
  load: number | null;
  legacyRef: string | null;
}

export interface Slot {
  date: string;
  time: string;
  durationMin: number | null;
}

const emptyNote = (n: SessionNote | null) => !n || !(n.did.trim() || n.obs.trim() || n.hw.trim() || n.plan.trim());

export class Session {
  private constructor(private props: SessionProps) {}

  static book(input: {
    ownerId: OwnerId;
    clientId: string;
    slot: Slot;
    priceMinor: number;
    paymentMethod: PaymentMethod;
    serviceId?: string | null;
    serviceName?: string | null;
    mode?: SessionMode | null;
    seriesId?: string | null;
    originalDate?: string;
    cancelled?: boolean;
    id?: string;
    legacyRef?: string | null;
  }): Session {
    invariant(input.priceMinor >= 0, 'Цена не может быть отрицательной');
    return new Session({
      id: input.id ?? newId(),
      ownerId: input.ownerId,
      clientId: input.clientId,
      seriesId: input.seriesId ?? null,
      originalDate: input.originalDate ?? input.slot.date,
      date: input.slot.date,
      time: input.slot.time,
      durationMin: input.slot.durationMin,
      priceMinor: input.priceMinor,
      paymentMethod: input.paymentMethod,
      paid: false,
      serviceId: input.serviceId ?? null,
      serviceName: input.serviceName ?? null,
      mode: input.mode ?? null,
      status: input.cancelled ? 'cancelled' : 'scheduled',
      packageId: null,
      noPackage: false,
      note: null,
      techniques: [],
      goalMarks: {},
      load: null,
      legacyRef: input.legacyRef ?? null,
    });
  }

  static restore(props: SessionProps): Session {
    return new Session({ ...props, techniques: [...props.techniques], goalMarks: { ...props.goalMarks } });
  }

  get id() {
    return this.props.id;
  }
  get ownerId() {
    return this.props.ownerId;
  }
  get clientId() {
    return this.props.clientId;
  }
  get seriesId() {
    return this.props.seriesId;
  }
  get date() {
    return this.props.date;
  }
  get time() {
    return this.props.time;
  }
  get status() {
    return this.props.status;
  }
  get paid() {
    return this.props.paid;
  }
  get packageId() {
    return this.props.packageId;
  }
  get priceMinor() {
    return this.props.priceMinor;
  }
  get note() {
    return this.props.note;
  }
  get isScheduled() {
    return this.props.status === 'scheduled';
  }

  snapshot(): Readonly<SessionProps> {
    return { ...this.props, techniques: [...this.props.techniques], goalMarks: { ...this.props.goalMarks } };
  }

  duration(defaultMin: number): number {
    return this.props.durationMin ?? defaultMin;
  }

  /** later / now / done relative to the owner's local now. */
  timing(nowDate: string, nowMinutes: number, defaultMin: number): SessionTiming {
    if (this.props.date < nowDate) return 'done';
    if (this.props.date > nowDate) return 'later';
    const start = toMinutes(this.props.time);
    if (nowMinutes >= start + this.duration(defaultMin)) return 'done';
    return nowMinutes >= start ? 'now' : 'later';
  }

  reschedule(slot: Slot): void {
    this.props.date = slot.date;
    this.props.time = slot.time;
    this.props.durationMin = slot.durationMin;
  }

  updateTerms(patch: {
    priceMinor?: number;
    paymentMethod?: PaymentMethod;
    serviceId?: string | null;
    serviceName?: string | null;
    mode?: SessionMode | null;
  }): void {
    if (patch.priceMinor !== undefined) {
      invariant(patch.priceMinor >= 0, 'Цена не может быть отрицательной');
      this.props.priceMinor = patch.priceMinor;
    }
    if (patch.paymentMethod !== undefined) this.props.paymentMethod = patch.paymentMethod;
    if (patch.serviceId !== undefined) this.props.serviceId = patch.serviceId;
    if (patch.serviceName !== undefined) this.props.serviceName = patch.serviceName;
    if (patch.mode !== undefined) this.props.mode = patch.mode;
  }

  detachFromSeries(): void {
    this.props.seriesId = null;
  }

  attachToSeries(seriesId: string): void {
    this.props.seriesId = seriesId;
    this.props.originalDate = this.props.date;
  }

  setPaid(paid: boolean, method?: PaymentMethod, priceMinor?: number): void {
    if (method) this.props.paymentMethod = method;
    if (priceMinor !== undefined) this.updateTerms({ priceMinor });
    this.props.paid = paid;
    if (!paid && this.props.packageId) {
      // Undoing a package write-off: don't let the allocator take it again.
      this.props.packageId = null;
      this.props.noPackage = true;
    }
  }

  /** Written off against a prepaid package (legacy auto-allocation). */
  chargeToPackage(packageId: string): void {
    if (this.props.noPackage) throw DomainError.rule('Встреча исключена из абонемента');
    this.props.packageId = packageId;
    this.props.paid = true;
  }

  setNoPackage(noPackage: boolean): void {
    this.props.noPackage = noPackage;
    if (noPackage && this.props.packageId) {
      this.props.packageId = null;
      this.props.paid = false;
    }
  }

  cancel(): void {
    if (this.props.paid && !this.props.packageId) throw DomainError.rule('Оплаченную встречу нельзя отменить — сначала снимите оплату');
    this.props.status = 'cancelled';
    this.props.packageId = null;
    if (this.props.paid) this.props.paid = false;
  }

  markNoShow(): void {
    this.props.status = 'no_show';
    if (this.props.packageId) {
      this.props.packageId = null;
      this.props.paid = false;
    }
  }

  restoreScheduled(): void {
    this.props.status = 'scheduled';
  }

  setNote(note: SessionNote): void {
    this.props.note = emptyNote(note) ? null : { ...note };
  }

  setTechniques(list: SessionTechnique[]): void {
    const seen = new Set<string>();
    this.props.techniques = list.filter((t) => (seen.has(t.slug) ? false : (seen.add(t.slug), true)));
  }

  setGoalMarks(marks: Record<string, GoalMark>, validGoal: (goalId: string) => boolean): void {
    for (const id of Object.keys(marks)) if (!validGoal(id)) throw DomainError.notFound('Цель');
    this.props.goalMarks = { ...marks };
  }

  dropGoalMark(goalId: string): void {
    delete this.props.goalMarks[goalId];
  }

  setLoad(load: number | null): void {
    invariant(load === null || (Number.isInteger(load) && load >= 1 && load <= 5), 'Нагрузка от 1 до 5');
    this.props.load = load;
  }

  hasHomeworkOrPlan(): boolean {
    return !!this.props.note && !!(this.props.note.hw.trim() || this.props.note.plan.trim());
  }
}

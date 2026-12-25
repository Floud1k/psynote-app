import { AggregateRoot, type DomainEvent } from '../../../shared-kernel/domain/aggregate-root.js';
import { DomainError, invariant } from '../../../shared-kernel/domain/domain-error.js';
import { newId, type OwnerId } from '../../../shared-kernel/domain/ids.js';
import { isValidTimeZone } from '../../../shared-kernel/domain/local-date.js';

export type SessionMode = 'online' | 'offline';
export type ArchiveReason = 'goal_reached' | 'client_decided' | 'lost_contact' | 'referred' | 'other';

export interface PriorHistory {
  count: number;
  receivedMinor: number;
  debtMinor: number;
  last: string[];
}

export interface Archive {
  date: string;
  reason: ArchiveReason;
  summary: string;
}

export interface Goal {
  id: string;
  text: string;
  sort: number;
}

export interface ClientPackage {
  id: string;
  sessionsCount: number;
  priceMinor: number;
  purchasedOn: string;
}

/** Identity data for the records Polish law requires; stored encrypted, every field optional. */
export interface ClientIdentity {
  fullName: string;
  birthDate: string | null;
  address: string;
  pesel: string;
  idDocument: string;
  representatives: string;
}

export interface ClientProps {
  id: string;
  ownerId: OwnerId;
  name: string;
  contact: string;
  mode: SessionMode;
  /** Client's own IANA time zone; null = same as the psychologist's. */
  timezone: string | null;
  request: string;
  priorHistory: PriorHistory;
  identity: ClientIdentity | null;
  archive: Archive | null;
  goals: Goal[];
  packages: ClientPackage[];
  createdAt: Date;
  legacyRef: string | null;
}

export class ClientArchived implements DomainEvent {
  readonly type = 'practice.client_archived';
  constructor(
    readonly ownerId: OwnerId,
    readonly clientId: string,
    readonly date: string,
    readonly occurredAt: Date,
  ) {}
}

export const EMPTY_HISTORY: PriorHistory = { count: 0, receivedMinor: 0, debtMinor: 0, last: [] };

export class Client extends AggregateRoot {
  private constructor(private props: ClientProps) {
    super();
  }

  static create(input: {
    ownerId: OwnerId;
    name: string;
    contact?: string;
    mode?: SessionMode;
    timezone?: string | null;
    request?: string;
    now: Date;
    id?: string;
    legacyRef?: string | null;
  }): Client {
    const name = input.name.trim();
    invariant(name.length > 0, 'Укажите имя клиента');
    return new Client({
      id: input.id ?? newId(),
      ownerId: input.ownerId,
      name: name.slice(0, 200),
      contact: (input.contact ?? '').trim(),
      mode: input.mode ?? 'online',
      timezone: Client.checkTz(input.timezone ?? null),
      request: (input.request ?? '').trim(),
      priorHistory: { ...EMPTY_HISTORY },
      identity: null,
      archive: null,
      goals: [],
      packages: [],
      createdAt: input.now,
      legacyRef: input.legacyRef ?? null,
    });
  }

  private static checkTz(tz: string | null): string | null {
    if (tz === null || tz === '') return null;
    if (!isValidTimeZone(tz)) throw DomainError.rule('Неизвестный часовой пояс');
    return tz;
  }

  static restore(props: ClientProps): Client {
    return new Client({ ...props, goals: [...props.goals], packages: [...props.packages] });
  }

  get id() {
    return this.props.id;
  }
  get ownerId() {
    return this.props.ownerId;
  }
  get name() {
    return this.props.name;
  }
  get mode() {
    return this.props.mode;
  }
  get archived() {
    return this.props.archive !== null;
  }
  get archive() {
    return this.props.archive;
  }
  get goals(): readonly Goal[] {
    return this.props.goals;
  }
  get packages(): readonly ClientPackage[] {
    return this.props.packages;
  }

  snapshot(): Readonly<ClientProps> {
    return { ...this.props, goals: [...this.props.goals], packages: [...this.props.packages] };
  }

  get timezone() {
    return this.props.timezone;
  }

  update(
    patch: Partial<Pick<ClientProps, 'name' | 'contact' | 'mode' | 'timezone' | 'request' | 'priorHistory' | 'identity'>>,
  ): void {
    if (patch.name !== undefined) {
      const n = patch.name.trim();
      invariant(n.length > 0, 'Укажите имя клиента');
      this.props.name = n.slice(0, 200);
    }
    if (patch.contact !== undefined) this.props.contact = patch.contact.trim();
    if (patch.mode !== undefined) this.props.mode = patch.mode;
    if (patch.timezone !== undefined) this.props.timezone = Client.checkTz(patch.timezone);
    if (patch.request !== undefined) this.props.request = patch.request.trim();
    if (patch.priorHistory !== undefined) {
      const h = patch.priorHistory;
      invariant(h.count >= 0 && h.receivedMinor >= 0 && h.debtMinor >= 0, 'Значения не могут быть отрицательными');
      this.props.priorHistory = { ...h, last: [...h.last] };
    }
    if (patch.identity !== undefined) this.props.identity = Client.cleanIdentity(patch.identity);
  }

  /** Trimmed; an identity with nothing filled in is stored as none. */
  private static cleanIdentity(i: ClientIdentity | null): ClientIdentity | null {
    if (!i) return null;
    const v: ClientIdentity = {
      fullName: i.fullName.trim(),
      birthDate: i.birthDate || null,
      address: i.address.trim(),
      pesel: i.pesel.trim(),
      idDocument: i.idDocument.trim(),
      representatives: i.representatives.trim(),
    };
    return Object.values(v).some((x) => x) ? v : null;
  }

  /** The session format is remembered as the client's main one (legacy behaviour). */
  rememberMode(mode: SessionMode): void {
    this.props.mode = mode;
  }

  archiveOn(archive: Archive, now: Date): void {
    if (this.props.archive) throw DomainError.rule('Клиент уже в архиве');
    this.props.archive = { ...archive, summary: archive.summary.trim() };
    this.record(new ClientArchived(this.props.ownerId, this.id, archive.date, now));
  }

  unarchive(): void {
    this.props.archive = null;
  }

  assertBookable(): void {
    if (this.props.archive) throw DomainError.rule('Клиент в архиве — сначала верните его из архива');
  }

  addGoal(text: string): Goal {
    const t = text.trim();
    invariant(t.length > 0, 'Опишите цель');
    invariant(this.props.goals.length < 20, 'Слишком много целей');
    const goal = { id: newId(), text: t, sort: Math.max(0, ...this.props.goals.map((g) => g.sort + 1)) };
    this.props.goals.push(goal);
    return goal;
  }

  updateGoal(goalId: string, text: string): void {
    const g = this.props.goals.find((x) => x.id === goalId);
    if (!g) throw DomainError.notFound('Цель');
    const t = text.trim();
    invariant(t.length > 0, 'Опишите цель');
    g.text = t;
  }

  removeGoal(goalId: string): void {
    const before = this.props.goals.length;
    this.props.goals = this.props.goals.filter((g) => g.id !== goalId);
    if (this.props.goals.length === before) throw DomainError.notFound('Цель');
  }

  hasGoal(goalId: string): boolean {
    return this.props.goals.some((g) => g.id === goalId);
  }

  addPackage(input: { sessionsCount: number; priceMinor: number; purchasedOn: string; id?: string }): ClientPackage {
    invariant(input.sessionsCount > 0, 'В абонементе должна быть хотя бы одна встреча');
    invariant(input.priceMinor >= 0, 'Цена не может быть отрицательной');
    const pkg = { id: input.id ?? newId(), ...input };
    this.props.packages.push(pkg);
    return pkg;
  }

  removePackage(packageId: string): void {
    const before = this.props.packages.length;
    this.props.packages = this.props.packages.filter((p) => p.id !== packageId);
    if (this.props.packages.length === before) throw DomainError.notFound('Абонемент');
  }
}

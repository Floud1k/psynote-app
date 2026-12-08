import { DomainError, invariant } from '../../../shared-kernel/domain/domain-error.js';
import { newId, type OwnerId } from '../../../shared-kernel/domain/ids.js';
import { toMinutes, weekday } from '../../../shared-kernel/domain/local-date.js';
import { MONTHS_GEN } from '@psynote/contracts';

export interface Vacation {
  id: string;
  from: string;
  to: string;
}

export interface WorkScheduleProps {
  ownerId: OwnerId;
  workDays: number[];
  defaultDurationMin: number;
  slots: string[];
  vacations: Vacation[];
}

export const DEFAULT_SLOTS = ['10:00', '11:30', '14:00', '15:30', '17:00', '18:30'];

const dm = (d: string) => `${+d.slice(8, 10)} ${MONTHS_GEN[+d.slice(5, 7) - 1]}`;

export class WorkSchedule {
  private constructor(private props: WorkScheduleProps) {}

  static defaults(ownerId: OwnerId): WorkSchedule {
    return new WorkSchedule({
      ownerId,
      workDays: [0, 1, 2, 3, 4, 5, 6],
      defaultDurationMin: 50,
      slots: [...DEFAULT_SLOTS],
      vacations: [],
    });
  }

  static restore(props: WorkScheduleProps): WorkSchedule {
    return new WorkSchedule({ ...props, vacations: [...props.vacations] });
  }

  get defaultDurationMin() {
    return this.props.defaultDurationMin;
  }
  get slots(): readonly string[] {
    return this.props.slots;
  }
  get vacations(): readonly Vacation[] {
    return this.props.vacations;
  }

  snapshot(): Readonly<WorkScheduleProps> {
    return { ...this.props, vacations: [...this.props.vacations] };
  }

  update(input: { workDays: number[]; defaultDurationMin: number; slots: string[] }): void {
    invariant(input.defaultDurationMin >= 10 && input.defaultDurationMin <= 240, 'Длительность от 10 до 240 минут');
    invariant(input.workDays.every((d) => Number.isInteger(d) && d >= 0 && d <= 6), 'Неверный день недели');
    this.props.workDays = [...new Set(input.workDays)].sort();
    this.props.defaultDurationMin = input.defaultDurationMin;
    this.props.slots = [...new Set(input.slots)].sort((a, b) => toMinutes(a) - toMinutes(b));
  }

  addVacation(from: string, to: string, id = newId()): Vacation {
    invariant(from <= to, 'Начало отпуска позже конца');
    const v = { id, from, to };
    this.props.vacations.push(v);
    this.props.vacations.sort((a, b) => (a.from < b.from ? -1 : 1));
    return v;
  }

  removeVacation(id: string): void {
    const before = this.props.vacations.length;
    this.props.vacations = this.props.vacations.filter((v) => v.id !== id);
    if (before === this.props.vacations.length) throw DomainError.notFound('Отпуск');
  }

  vacationOn(date: string): Vacation | null {
    return this.props.vacations.find((v) => date >= v.from && date <= v.to) ?? null;
  }

  /** Why the day is off ("Отпуск до 5 января" / "Выходной день") or null for a working day. */
  dayOff(date: string): string | null {
    const v = this.vacationOn(date);
    if (v) return `Отпуск до ${dm(v.to)}`;
    if (!this.props.workDays.includes(weekday(date))) return 'Выходной день';
    return null;
  }
}

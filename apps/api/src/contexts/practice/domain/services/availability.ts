import { toMinutes } from '../../../../shared-kernel/domain/local-date.js';

export interface BusyInterval {
  id: string;
  time: string;
  durationMin: number;
}

/** True when [time, time+duration) intersects any busy interval (legacy `overlaps`). */
export function overlaps(time: string, durationMin: number, busy: readonly BusyInterval[]): boolean {
  const a = toMinutes(time);
  return busy.some((e) => {
    const s = toMinutes(e.time);
    return a < s + e.durationMin && s < a + durationMin;
  });
}

export interface SlotState {
  time: string;
  taken: boolean;
}

/** Default slots of a day with their availability; past times of today count as taken. */
export function slotStates(input: {
  date: string;
  slots: readonly string[];
  durationMin: number;
  busy: readonly BusyInterval[];
  today: string;
  nowMinutes: number;
  excludeId?: string;
}): SlotState[] {
  const busy = input.excludeId ? input.busy.filter((b) => b.id !== input.excludeId) : input.busy;
  return input.slots.map((time) => ({
    time,
    taken:
      overlaps(time, input.durationMin, busy) ||
      input.date < input.today ||
      (input.date === input.today && toMinutes(time) <= input.nowMinutes),
  }));
}

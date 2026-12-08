import { localNow, type Clock, type LocalNow } from '../../shared-kernel/application/clock.js';

export class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }
  nowIn(timeZone: string): LocalNow {
    return localNow(this.now(), timeZone);
  }
}

/** Test clock that can be moved. */
export class FixedClock implements Clock {
  constructor(private instant: Date) {}
  set(instant: Date | string): void {
    this.instant = new Date(instant);
  }
  advance(ms: number): void {
    this.instant = new Date(this.instant.getTime() + ms);
  }
  now(): Date {
    return new Date(this.instant);
  }
  nowIn(timeZone: string): LocalNow {
    return localNow(this.instant, timeZone);
  }
}

import type { AnalyticsEventInput, AnalyticsEventName, TrackBatch } from '@psynote/contracts';

type Props = Record<string, string | number | boolean | string[]>;

export interface TrackerEnv {
  now(): number;
  uuid(): string;
  storage: Storage;
  /** Sends one batch; must survive page unload (fetch keepalive). */
  send(batch: TrackBatch): void;
  device(): TrackBatch['device'];
  displayMode(): TrackBatch['displayMode'];
  lang(): string;
  appVersion: string;
  /** Initial page visibility. */
  visible: boolean;
}

const ANON_KEY = 'psynote.aid';
/** A visit ends after this long without any interaction. */
export const SESSION_IDLE_MS = 30 * 60_000;
/** Time counts as active only this long after the last input. */
export const ACTIVE_WINDOW_MS = 60_000;
const MAX_EVENTS = 50;
const FLUSH_AT = 20;

/**
 * Event queue of the browser tab: batches events, measures active time (tab visible and the
 * person interacting) and splits usage into visits. Transport and clocks are injected (tests).
 */
export class Tracker {
  readonly anonId: string;
  private sessionId: string;
  private queue: AnalyticsEventInput[] = [];
  private activeMs = 0;
  private lastInputAt: number;
  private lastTickAt: number;
  private lastActivityAt: number;
  private enabled = true;
  private visible: boolean;
  /** Fired when a visit starts (first one and after idling). */
  onVisitStart: (() => void) | null = null;

  constructor(private readonly env: TrackerEnv) {
    this.anonId = readAnonId(env);
    this.sessionId = env.uuid();
    const now = env.now();
    this.lastInputAt = now;
    this.lastTickAt = now;
    this.lastActivityAt = now;
    this.visible = env.visible;
  }

  get session(): string {
    return this.sessionId;
  }

  /** Off for admins and while an admin views the app as a user; the queue is dropped. */
  setEnabled(on: boolean): void {
    this.enabled = on;
    if (!on) {
      this.queue = [];
      this.activeMs = 0;
    }
  }

  get isEnabled(): boolean {
    return this.enabled;
  }

  track(name: AnalyticsEventName, screen: string, props: Props = {}): void {
    if (!this.enabled) return;
    this.rollVisit();
    this.queue.push({ name, at: new Date(this.env.now()).toISOString(), screen, props });
    if (this.queue.length >= FLUSH_AT) this.flush();
  }

  /** Any pointer, key or scroll input. */
  input(): void {
    this.tick();
    this.lastInputAt = this.env.now();
  }

  /** Adds the active time since the previous tick. */
  tick(): void {
    const now = this.env.now();
    // Every input ticks first, so since the last tick only the latest input matters.
    const activeUntil = Math.min(now, this.lastInputAt + ACTIVE_WINDOW_MS);
    if (this.enabled && this.visible && activeUntil > this.lastTickAt)
      this.activeMs += activeUntil - this.lastTickAt;
    this.lastTickAt = now;
  }

  /** The tab was shown or hidden: time up to now counts with the old state; hiding sends the batch. */
  setVisible(visible: boolean): void {
    this.tick();
    this.visible = visible;
    if (visible) this.lastInputAt = this.env.now();
    else this.flush();
  }

  /** Sends what has accumulated (events and active time). */
  flush(): void {
    this.tick();
    if (!this.enabled || (!this.queue.length && this.activeMs < 1000)) return;
    const events = this.queue.splice(0, MAX_EVENTS);
    const activeMs = Math.min(Math.round(this.activeMs), 30 * 60_000);
    this.activeMs = 0;
    this.env.send({
      anonId: this.anonId,
      sessionId: this.sessionId,
      activeMs,
      device: this.env.device(),
      displayMode: this.env.displayMode(),
      lang: this.env.lang(),
      appVersion: this.env.appVersion,
      events,
    });
    if (this.queue.length) this.flush();
  }

  /** After a long pause the next activity is a new visit. */
  private rollVisit(): void {
    const now = this.env.now();
    const idle = now - this.lastActivityAt > SESSION_IDLE_MS;
    this.lastActivityAt = now;
    if (!idle) return;
    this.flush();
    this.sessionId = this.env.uuid();
    this.onVisitStart?.();
  }
}

function readAnonId(env: TrackerEnv): string {
  try {
    const known = env.storage.getItem(ANON_KEY);
    if (known && /^[0-9a-f-]{36}$/i.test(known)) return known;
    const id = env.uuid();
    env.storage.setItem(ANON_KEY, id);
    return id;
  } catch {
    return env.uuid();
  }
}

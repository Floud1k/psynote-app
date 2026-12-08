export const ACTIVITY_TRACKER = Symbol('ActivityTracker');

/** Records "last seen" for the admin panel, throttled per user. */
export interface ActivityTracker {
  touch(userId: string): void;
}

export const ANALYTICS_STORE = Symbol('AnalyticsStore');

export interface StoredEvent {
  at: Date;
  name: string;
  screen: string;
  props: Record<string, unknown>;
}

export interface VisitBatch {
  userId: string | null;
  anonId: string;
  sessionId: string;
  activeMs: number;
  device: string;
  displayMode: string;
  lang: string;
  appVersion: string;
  /** Batch time: the visit is seen at least until then. */
  seenAt: Date;
  events: StoredEvent[];
}

export interface Acquisition {
  userId: string;
  anonId: string | null;
  firstSeenAt: Date | null;
  source: string | null;
  medium: string | null;
  campaign: string | null;
  content: string | null;
  term: string | null;
  referrerHost: string | null;
  landingPath: string | null;
}

export interface AnalyticsStore {
  /** Appends the events and updates the visit (one transaction). */
  append(batch: VisitBatch): Promise<void>;
  /** Records first-touch attribution once; returns false when it was already there. */
  saveAcquisition(a: Acquisition): Promise<boolean>;
  /** Gives the device's anonymous history (since `since`) to the account. */
  linkDevice(anonId: string, userId: string, since: Date): Promise<void>;
  /** A feature used through the API (recorded after the request succeeded). */
  recordFeature(f: { userId: string; anonId: string; sessionId: string; screen: string; feature: string; at: Date }): Promise<void>;
  /** When the account was created (null if it is gone). */
  accountCreatedAt(userId: string): Promise<Date | null>;
  /** Drops raw events older than the cutoff; returns how many. */
  purgeEvents(before: Date): Promise<number>;
}

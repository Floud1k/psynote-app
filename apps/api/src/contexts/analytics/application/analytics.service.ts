import { Inject, Injectable } from '@nestjs/common';
import type { AcquisitionRequest, TrackBatch } from '@psynote/contracts';
import { CLOCK, type Clock } from '../../../shared-kernel/application/clock.js';
import { clampEventTime, normalizeUtm } from '../domain/analytics.js';
import { ANALYTICS_STORE, type AnalyticsStore } from '../domain/ports.js';

/** The signed-in person as far as analytics cares. */
export interface Viewer {
  id: string;
  role: 'user' | 'admin';
  impersonatorId: string | null;
}

/** How long after registration the browser may still report where the account came from. */
const ATTRIBUTION_WINDOW_MS = 24 * 3600_000;
/** Anonymous history of the device that is joined to the new account. */
const LINK_LOOKBACK_MS = 30 * 864e5;

@Injectable()
export class AnalyticsService {
  constructor(
    @Inject(ANALYTICS_STORE) private readonly store: AnalyticsStore,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /**
   * Stores a batch from the browser. Admins and impersonated sessions are not product usage and
   * are dropped; anonymous visitors (public pages, sign-up) are kept by device id.
   */
  async track(batch: TrackBatch, user: Viewer | undefined): Promise<void> {
    if (user && (user.impersonatorId || user.role !== 'user')) return;
    const now = this.clock.now();
    await this.store.append({
      userId: user?.id ?? null,
      anonId: batch.anonId,
      sessionId: batch.sessionId,
      activeMs: batch.activeMs,
      device: batch.device,
      displayMode: batch.displayMode,
      lang: batch.lang,
      appVersion: batch.appVersion,
      seenAt: now,
      events: batch.events
        .map((e) => ({ at: clampEventTime(e.at, now), name: e.name, screen: e.screen, props: e.props }))
        .sort((a, b) => a.at.getTime() - b.at.getTime()),
    });
  }

  /** First-touch attribution of a fresh account; later or repeated reports are ignored. */
  async acquisition(user: Viewer, input: AcquisitionRequest): Promise<void> {
    if (user.impersonatorId) return;
    const now = this.clock.now();
    const createdAt = await this.store.accountCreatedAt(user.id);
    if (!createdAt || now.getTime() - createdAt.getTime() > ATTRIBUTION_WINDOW_MS) return;
    const saved = await this.store.saveAcquisition({
      userId: user.id,
      anonId: input.anonId ?? null,
      firstSeenAt: input.firstSeenAt ? clampFirstSeen(input.firstSeenAt, now) : null,
      source: normalizeUtm(input.source),
      medium: normalizeUtm(input.medium),
      campaign: normalizeUtm(input.campaign),
      content: normalizeUtm(input.content),
      term: normalizeUtm(input.term),
      referrerHost: input.referrerHost?.toLowerCase().replace(/^www\./, '') || null,
      landingPath: input.landingPath || null,
    });
    if (saved && input.anonId) await this.store.linkDevice(input.anonId, user.id, new Date(now.getTime() - LINK_LOOKBACK_MS));
  }
}

/** A first visit can be months old, but never in the future. */
function clampFirstSeen(at: string, now: Date): Date | null {
  const t = Date.parse(at);
  return Number.isNaN(t) || t > now.getTime() ? null : new Date(t);
}

import type { AnalyticsEventName, TrackBatch } from '@psynote/contracts';
import { currentLang } from '@/shared/i18n';
import { tokenStore } from '@/shared/auth/tokenStore';
import { currentTouch, firstTouch, rememberFirstTouch } from './acquisition';
import { clickTarget, INTERACTIVE, looksClickable, RageDetector } from './clicks';
import { screenOf, type RouteMatchLike } from './screen';
import { Tracker } from './tracker';

export { screenOf, pathPattern } from './screen';

type Props = Record<string, string | number | boolean | string[]>;

/** The parts of the data router the tracker listens to. */
export interface RouterLike {
  state: {
    location: { pathname: string; search: string };
    matches: RouteMatchLike[];
    navigation: { state: string };
  };
  subscribe(fn: (state: RouterLike['state']) => void): () => void;
}

const FLUSH_EVERY_MS = 15_000;
const ENDPOINT = '/api/analytics/events';

let tracker: Tracker | null = null;
let screen = '';
let screenSince = 0;
let enabledByUser = true;

function send(batch: TrackBatch): void {
  const token = tokenStore.get();
  void fetch(ENDPOINT, {
    method: 'POST',
    keepalive: true,
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(batch),
  }).catch(() => undefined);
}

/** Device, visit and screen for API requests: the server records feature use against them. */
export function analyticsHeaders(): Record<string, string> {
  if (!tracker?.isEnabled) return {};
  return {
    'X-Analytics-Anon': tracker.anonId,
    'X-Analytics-Session': tracker.session,
    'X-Analytics-Screen': screen,
  };
}

/** Records a product event on the current screen (no-op until initAnalytics). */
export function track(name: AnalyticsEventName, props: Props = {}): void {
  tracker?.track(name, screen, props);
}

/** A feature was used (successful mutation, explicit action). */
export function trackFeature(feature: string, props: Props = {}): void {
  track('feature.used', { feature, ...props });
}

/** Signed-in person changed: admins and impersonated sessions are not product usage. */
export function setAnalyticsUser(user: { role: string; impersonatedBy?: string | null } | null): void {
  enabledByUser = !user || (user.role === 'user' && !user.impersonatedBy);
  tracker?.setEnabled(enabledByUser && !tokenStore.isImpersonating());
}

/** Reports where the new account came from (right after registration). */
export async function reportAcquisition(): Promise<void> {
  const touch = firstTouch(localStorage);
  const token = tokenStore.get();
  if (!tracker || !token) return;
  await fetch('/api/analytics/acquisition', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ anonId: tracker.anonId, ...(touch ?? {}) }),
  }).catch(() => undefined);
}

function onNavigate(state: RouterLike['state']): void {
  if (state.navigation.state !== 'idle') return;
  const next = screenOf(state.matches, state.location.search);
  if (next === screen) return;
  const now = Date.now();
  const props: Props = screen ? { prev: screen, msOnPrev: now - screenSince } : {};
  screen = next;
  screenSince = now;
  track('screen.view', props);
}

function visitStart(): void {
  const t = currentTouch(window.location, document.referrer);
  const props: Props = {};
  if (t.source) props.source = t.source;
  if (t.medium) props.medium = t.medium;
  if (t.campaign) props.campaign = t.campaign;
  if (t.referrerHost) props.referrer = t.referrerHost;
  track('visit.start', props);
}

function installClicks(): void {
  const rage = new RageDetector();
  document.addEventListener(
    'click',
    (e) => {
      const el = e.target as Element | null;
      if (!el || !(el instanceof Element)) return;
      if (rage.add(e.timeStamp, e.clientX, e.clientY)) track('ui.rage_click', { target: clickTarget(el) });
      if (el.closest(INTERACTIVE)) track('ui.click', { target: clickTarget(el) });
      else if (looksClickable(el)) track('ui.dead_click', { target: clickTarget(el) });
    },
    { capture: true, passive: true },
  );
  // Disabled controls swallow click events; their pointerdown still tells someone tried.
  document.addEventListener(
    'pointerdown',
    (e) => {
      const el = (e.target as Element | null)?.closest?.('button:disabled, [aria-disabled="true"]');
      if (el) track('ui.dead_click', { target: `disabled:${clickTarget(el)}` });
    },
    { capture: true, passive: true },
  );
}

function installErrors(): void {
  window.addEventListener('error', () => track('ui.error', { code: 'JS_ERROR' }));
  window.addEventListener('unhandledrejection', () => track('ui.error', { code: 'UNHANDLED_REJECTION' }));
}

/** Starts tracking: page views from the router, clicks, active time and errors. */
export function initAnalytics(router: RouterLike): void {
  if (tracker || typeof window === 'undefined') return;
  const isStandalone = () =>
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as { standalone?: boolean }).standalone === true;
  tracker = new Tracker({
    now: () => Date.now(),
    uuid: () => crypto.randomUUID(),
    storage: localStorage,
    send,
    device: () => (window.matchMedia?.('(max-width: 767px)').matches ? 'mobile' : 'desktop'),
    displayMode: () => (isStandalone() ? 'standalone' : 'browser'),
    lang: () => currentLang().slice(0, 8),
    appVersion: typeof __APP_BUILD__ === 'string' ? __APP_BUILD__ : '',
    visible: document.visibilityState === 'visible',
  });
  rememberFirstTouch(localStorage, currentTouch(window.location, document.referrer), new Date());
  tracker.onVisitStart = visitStart;
  tokenStore.subscribe(() => tracker?.setEnabled(enabledByUser && !tokenStore.isImpersonating()));

  const input = () => tracker?.input();
  for (const type of ['pointerdown', 'keydown', 'scroll', 'touchstart', 'wheel'] as const)
    window.addEventListener(type, input, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () =>
    tracker?.setVisible(document.visibilityState === 'visible'),
  );
  window.addEventListener('pagehide', () => tracker?.flush());
  window.setInterval(() => tracker?.flush(), FLUSH_EVERY_MS);

  screen = screenOf(router.state.matches, router.state.location.search);
  screenSince = Date.now();
  visitStart();
  track('screen.view');
  installClicks();
  installErrors();
  router.subscribe(onNavigate);
}

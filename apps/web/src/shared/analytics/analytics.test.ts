import type { TrackBatch } from '@psynote/contracts';
import { describe, expect, it } from 'vitest';
import { currentTouch, firstTouch, rememberFirstTouch } from './acquisition';
import { clickTarget, RageDetector } from './clicks';
import { pathPattern, screenOf } from './screen';
import { SESSION_IDLE_MS, Tracker, type TrackerEnv } from './tracker';

function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
    clear: () => m.clear(),
    key: (i) => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    },
  };
}

function setup() {
  let now = 1_000_000;
  let seq = 0;
  const sent: TrackBatch[] = [];
  const env: TrackerEnv = {
    now: () => now,
    uuid: () => `00000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`,
    storage: memoryStorage(),
    send: (b) => sent.push(b),
    device: () => 'desktop',
    displayMode: () => 'browser',
    lang: () => 'ru',
    appVersion: 'test',
    visible: true,
  };
  return { env, sent, tracker: new Tracker(env), advance: (ms: number) => (now += ms) };
}

describe('Tracker', () => {
  it('batches events and sends them on flush, with a stable device id', () => {
    const { env, sent, tracker } = setup();
    tracker.track('screen.view', '/today');
    tracker.track('ui.click', '/today', { target: 'nav.bar.clients' });
    expect(sent).toHaveLength(0);
    tracker.flush();
    expect(sent).toHaveLength(1);
    expect(sent[0]!.events.map((e) => e.name)).toEqual(['screen.view', 'ui.click']);
    expect(sent[0]!.anonId).toBe(tracker.anonId);
    expect(new Tracker(env).anonId).toBe(tracker.anonId);
    tracker.flush();
    expect(sent).toHaveLength(1); // nothing new
  });

  it('flushes by itself once enough events pile up', () => {
    const { sent, tracker } = setup();
    for (let i = 0; i < 20; i++) tracker.track('ui.click', '/x', { target: 'b' });
    expect(sent).toHaveLength(1);
    expect(sent[0]!.events).toHaveLength(20);
  });

  it('counts active time only while visible and within a minute of the last input', () => {
    const { sent, tracker, advance } = setup();
    tracker.input();
    advance(30_000);
    tracker.input();
    advance(120_000); // idle: only the first minute after the input counts
    tracker.flush();
    expect(sent[0]!.activeMs).toBe(90_000);

    tracker.input();
    advance(10_000);
    tracker.setVisible(false); // hidden: sends what was counted
    expect(sent[1]!.activeMs).toBe(10_000);
    advance(50_000);
    tracker.setVisible(true);
    advance(5_000);
    tracker.flush();
    expect(sent[2]!.activeMs).toBe(5_000);
  });

  it('starts a new visit after 30 minutes without activity', () => {
    const { sent, tracker, advance } = setup();
    let starts = 0;
    tracker.onVisitStart = () => starts++;
    tracker.track('screen.view', '/today');
    const first = tracker.session;
    advance(SESSION_IDLE_MS + 1);
    tracker.track('screen.view', '/today');
    expect(tracker.session).not.toBe(first);
    expect(starts).toBe(1);
    expect(sent[0]!.sessionId).toBe(first); // the old visit was sent first
  });

  it('drops everything while disabled (admins, impersonation)', () => {
    const { sent, tracker } = setup();
    tracker.track('ui.click', '/x', { target: 'a' });
    tracker.setEnabled(false);
    tracker.track('ui.click', '/x', { target: 'b' });
    tracker.flush();
    expect(sent).toHaveLength(0);
  });
});

describe('screen ids', () => {
  const m = (path: string | undefined, params: Record<string, string> = {}) => ({
    route: path === undefined ? {} : { path },
    params,
  });

  it('are route patterns with tab names, never ids', () => {
    expect(screenOf([m(undefined), m('/clients/:id/*', { id: 'a1b2', '*': '' })], '?tab=notes&q=Иван')).toBe(
      '/clients/:id/*?tab=notes',
    );
    expect(screenOf([m('/settings/:tab', { tab: 'security' })], '')).toBe('/settings/security');
    expect(screenOf([m('/time/*', { '*': 'stats' })], '')).toBe('/time/stats');
    expect(screenOf([m('/time/*', { '*': '0190a8c2-1111-7000-8000-000000000000' })], '')).toBe('/time/*');
    expect(screenOf([m('/money/*', { '*': '' })], '?tab=Иван Петров')).toBe('/money/*');
    expect(screenOf([], '')).toBe('/');
  });

  it('link targets drop ids', () => {
    expect(pathPattern('/clients/0190a8c2-1111-7000-8000-000000000000/notes')).toBe('/clients/:id/notes');
    expect(pathPattern('/calendar/2026-12-08')).toBe('/calendar/:id');
    expect(pathPattern('/techniques/favorites')).toBe('/techniques/favorites');
  });
});

describe('clicks', () => {
  it('names a control by its data-track key, a link by its route, otherwise by its kind — never by its text', () => {
    document.body.innerHTML = `
      <nav data-track="nav.bar.clients"><span id="a">Клиенты</span></nav>
      <a id="b" href="/clients/0190a8c2-1111-7000-8000-000000000000">Иван Петров</a>
      <button id="c" type="submit">Сохранить Ивана</button>
      <div role="tab" id="d">Заметки</div>`;
    const el = (id: string) => document.getElementById(id)!;
    expect(clickTarget(el('a'))).toBe('nav.bar.clients');
    expect(clickTarget(el('b'))).toBe('link:/clients/:id');
    expect(clickTarget(el('c'))).toBe('submit');
    expect(clickTarget(el('d'))).toBe('tab');
  });

  it('detects rage clicks once per burst', () => {
    const r = new RageDetector();
    expect(r.add(0, 10, 10)).toBe(false);
    expect(r.add(200, 12, 11)).toBe(false);
    expect(r.add(400, 11, 10)).toBe(true);
    expect(r.add(600, 11, 10)).toBe(false); // same burst
    const far = new RageDetector();
    far.add(0, 0, 0);
    far.add(100, 200, 200);
    expect(far.add(200, 400, 400)).toBe(false);
  });
});

describe('first-touch attribution', () => {
  it('keeps UTM tags and the external referrer of the first visit only', () => {
    const s = memoryStorage();
    const loc = { search: '?utm_source=Google&utm_campaign=winter', pathname: '/register', host: 'app.test' };
    const t = currentTouch(loc, 'https://www.google.com/search?q=x');
    expect(t).toEqual({
      source: 'Google',
      campaign: 'winter',
      referrerHost: 'google.com',
      landingPath: '/register',
    });
    expect(currentTouch(loc, 'https://app.test/pricing').referrerHost).toBeUndefined();
    rememberFirstTouch(s, t, new Date('2026-12-08T09:00:00Z'));
    rememberFirstTouch(s, { source: 'later' }, new Date());
    expect(firstTouch(s)).toMatchObject({ source: 'Google', firstSeenAt: '2026-12-08T09:00:00.000Z' });
  });
});

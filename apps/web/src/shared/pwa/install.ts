import { track } from '@/shared/analytics';
import { useSyncExternalStore } from 'react';

/** Chromium's install event (not in the DOM typings). */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type InstallMode =
  /** Already running as an installed app. */
  | 'installed'
  /** One-tap install through the browser's own dialog (Chrome, Edge, Samsung Internet). */
  | 'prompt'
  /** iPhone/iPad: no API, the user adds it from the Share menu. */
  | 'ios'
  /** The browser can't install web apps (Firefox, desktop Safari) or hasn't offered it yet. */
  | 'unsupported';

let deferred: BeforeInstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.matchMedia?.('(display-mode: minimal-ui)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function isIos(ua = typeof navigator === 'undefined' ? '' : navigator.userAgent): boolean {
  // iPadOS reports itself as a Mac with touch.
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1);
}

/** Started from main.tsx: the event fires early, before any screen is mounted. */
export function initInstallPrompt(): void {
  if (typeof window === 'undefined') return;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // keep it for our button instead of the browser's mini-infobar
    deferred = e as BeforeInstallPromptEvent;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    track('pwa.install', { step: 'installed' });
    installed = true;
    deferred = null;
    emit();
  });
}

export function installMode(): InstallMode {
  if (installed || isStandalone()) return 'installed';
  if (deferred) return 'prompt';
  if (isIos()) return 'ios';
  return 'unsupported';
}

/** Shows the browser's install dialog. Resolves true when the user accepted. */
export async function promptInstall(): Promise<boolean> {
  const e = deferred;
  if (!e) return false;
  deferred = null; // a prompt event can be used once
  emit();
  track('pwa.install', { step: 'shown' });
  await e.prompt();
  const { outcome } = await e.userChoice;
  track('pwa.install', { step: outcome });
  if (outcome === 'accepted') installed = true;
  emit();
  return outcome === 'accepted';
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useInstallMode(): InstallMode {
  return useSyncExternalStore(subscribe, installMode, () => 'unsupported');
}

/* ───── nudging policy: the banner comes back after a pause, then stops ───── */

const KEY = 'psynote.install';
const SNOOZE_DAYS = 7;
const MAX_DISMISSALS = 3;

interface NudgeState {
  dismissals: number;
  until: number;
  /** The one-off "after your first booking" hint was shown. */
  hinted?: boolean;
}

function readState(): NudgeState {
  try {
    return { dismissals: 0, until: 0, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<NudgeState>) };
  } catch {
    return { dismissals: 0, until: 0 };
  }
}

function writeState(s: NudgeState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* private mode */
  }
  emit();
}

/** Whether the home-screen banner may show now. */
export function bannerAllowed(now = Date.now()): boolean {
  const s = readState();
  return s.dismissals < MAX_DISMISSALS && now >= s.until;
}

export function dismissBanner(now = Date.now()): void {
  track('pwa.install', { step: 'banner_dismissed' });
  const s = readState();
  writeState({ ...s, dismissals: s.dismissals + 1, until: now + SNOOZE_DAYS * 864e5 });
}

/** The contextual hint is shown once per device. Returns true if it should be shown now. */
export function takeHint(): boolean {
  const s = readState();
  if (s.hinted || installMode() === 'installed' || installMode() === 'unsupported') return false;
  writeState({ ...s, hinted: true });
  return true;
}

export function useBannerAllowed(): boolean {
  return useSyncExternalStore(subscribe, () => bannerAllowed(), () => false);
}

/** Opens the iOS instructions (InstallHelpHost listens). */
export const INSTALL_HELP_EVENT = 'psynote:install-help';

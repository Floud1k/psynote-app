import type { AuthResponse } from '@psynote/contracts';
import { configureHttp, http } from '../api/client';
import { ApiError } from '../api/errors';
import { tokenStore } from './tokenStore';

let inflight: Promise<AuthResponse | null> | null = null;
const dropListeners = new Set<() => void>();

/** The server could not be reached or failed (deploy, network): the session may well be valid. */
export class RefreshUnavailableError extends Error {
  constructor() {
    super('Session refresh is unavailable');
  }
}

/** Only an explicit 4xx answer means the session is gone; timeouts, 429 and 5xx are transient. */
function isDefinitive(e: unknown): boolean {
  // The HTTP layer has already turned the failure into an ApiError (status 0 = no response).
  const status = e instanceof ApiError ? e.status : 0;
  return status >= 400 && status < 500 && status !== 408 && status !== 429;
}

/** Pauses before each retry of a transient refresh failure (tests shorten them). */
export const refreshRetry = { delaysMs: [500, 1500] };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function requestRefresh(): Promise<AuthResponse | null> {
  for (let attempt = 0; ; attempt++) {
    try {
      const r = await http.post<AuthResponse>('/auth/refresh');
      tokenStore.set(r.data.accessToken);
      return r.data;
    } catch (e) {
      if (isDefinitive(e)) return null;
      const delay = refreshRetry.delaysMs[attempt];
      if (delay === undefined) throw new RefreshUnavailableError();
      await sleep(delay);
    }
  }
}

/**
 * Exchanges the refresh cookie for a new access token. Concurrent callers share one request
 * (single-flight): the server rotates refresh tokens, so parallel refreshes would trip reuse detection.
 * Resolves null when the server rejected the session; rejects with RefreshUnavailableError when it
 * could not be asked (then the user must not be signed out).
 */
export function refreshSession(): Promise<AuthResponse | null> {
  inflight ??= requestRefresh().finally(() => {
    inflight = null;
  });
  return inflight;
}

export function dropSession(): void {
  tokenStore.clear();
  dropListeners.forEach((l) => l());
}

export function onSessionDropped(listener: () => void): () => void {
  dropListeners.add(listener);
  return () => dropListeners.delete(listener);
}

configureHttp({
  refresh: async () => {
    // An expired impersonation token is not refreshable: fall back to the admin's own session.
    if (tokenStore.isImpersonating()) tokenStore.setImpersonation(null);
    try {
      return (await refreshSession()) !== null ? 'refreshed' : 'expired';
    } catch {
      return 'unavailable';
    }
  },
  onSessionExpired: dropSession,
});

import type { AuthResponse } from '@psynote/contracts';
import { configureHttp, http } from '../api/client';
import { tokenStore } from './tokenStore';

let inflight: Promise<AuthResponse | null> | null = null;
const dropListeners = new Set<() => void>();

/**
 * Exchanges the refresh cookie for a new access token. Concurrent callers share one request
 * (single-flight): the server rotates refresh tokens, so parallel refreshes would trip reuse detection.
 */
export function refreshSession(): Promise<AuthResponse | null> {
  inflight ??= http
    .post<AuthResponse>('/auth/refresh')
    .then((r) => {
      tokenStore.set(r.data.accessToken);
      return r.data;
    })
    .catch(() => null)
    .finally(() => {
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
    return (await refreshSession()) !== null;
  },
  onSessionExpired: dropSession,
});

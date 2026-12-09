import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { tokenStore } from '../auth/tokenStore';
import { analyticsHeaders } from '../analytics';
import { toApiError } from './errors';

type RetriableConfig = InternalAxiosRequestConfig & { _retried?: boolean };

/** refreshed: replay; expired: the server rejected the session; unavailable: try again later. */
export type RefreshOutcome = 'refreshed' | 'expired' | 'unavailable';

let refreshHandler: () => Promise<RefreshOutcome> = async () => 'expired';
let sessionExpiredHandler: () => void = () => undefined;

/** Wires the session module (refresh + expiry) into the HTTP layer without an import cycle. */
export function configureHttp(options: {
  refresh?: () => Promise<RefreshOutcome>;
  onSessionExpired?: () => void;
}): void {
  if (options.refresh) refreshHandler = options.refresh;
  if (options.onSessionExpired) sessionExpiredHandler = options.onSessionExpired;
}

export const http = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
  timeout: 60_000,
});

http.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.set('Authorization', `Bearer ${token}`);
  if (config.method && config.method !== 'get')
    for (const [k, v] of Object.entries(analyticsHeaders())) config.headers.set(k, v);
  return config;
});

http.interceptors.response.use(undefined, async (error: AxiosError) => {
  const original = error.config as RetriableConfig | undefined;
  const isAuthEndpoint =
    (original?.url ?? '').startsWith('/auth/') && !(original?.url ?? '').startsWith('/auth/me');
  // Expired access token: refresh once and replay.
  if (error.response?.status === 401 && original && !original._retried && !isAuthEndpoint) {
    original._retried = true;
    const outcome = await refreshHandler();
    if (outcome === 'refreshed') return http(original);
    // Only a rejected session signs the user out; a server hiccup just fails this request.
    if (outcome === 'expired') sessionExpiredHandler();
  }
  throw toApiError(error);
});

/** Typed helpers returning response bodies. */
export const api = {
  get: <T>(url: string, params?: object) => http.get<T>(url, { params }).then((r) => r.data),
  post: <T>(url: string, body?: unknown) => http.post<T>(url, body).then((r) => r.data),
  put: <T>(url: string, body?: unknown) => http.put<T>(url, body).then((r) => r.data),
  patch: <T>(url: string, body?: unknown) => http.patch<T>(url, body).then((r) => r.data),
  delete: <T>(url: string, body?: unknown) => http.delete<T>(url, { data: body }).then((r) => r.data),
};

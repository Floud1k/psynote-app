import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios';
import { http } from '../api/client';
import { ApiError } from '../api/errors';
import { onSessionDropped, refreshRetry, refreshSession, RefreshUnavailableError } from './session';

refreshRetry.delaysMs = [1, 1];
import { tokenStore } from './tokenStore';

const ok = (config: InternalAxiosRequestConfig, data: unknown, status = 200) =>
  Promise.resolve({ data, status, statusText: 'OK', headers: {}, config });
const fail = (config: InternalAxiosRequestConfig, status: number, body: unknown) =>
  Promise.reject(
    Object.assign(new Error('fail'), {
      isAxiosError: true,
      config,
      response: { status, data: body, headers: {}, config },
    }),
  );

const original = http.defaults.adapter;
afterEach(() => {
  vi.useRealTimers();
  http.defaults.adapter = original;
  tokenStore.clear();
});

const auth = (token: string) => ({
  accessToken: token,
  expiresIn: 900,
  user: { id: 'u', email: 'a@b.c', name: 'A', role: 'user', subscription: null, impersonatedBy: null },
});

describe('tokenStore', () => {
  it('prefers the impersonation token and notifies listeners', () => {
    const seen: (string | null)[] = [];
    const off = tokenStore.subscribe((t) => seen.push(t));
    tokenStore.set('own');
    tokenStore.setImpersonation('imp');
    expect(tokenStore.get()).toBe('imp');
    expect(tokenStore.isImpersonating()).toBe(true);
    tokenStore.setImpersonation(null);
    expect(tokenStore.get()).toBe('own');
    off();
    tokenStore.clear();
    expect(seen).toEqual(['own', 'imp', 'own']);
  });
});

describe('refresh', () => {
  it('shares one in-flight refresh between concurrent callers', async () => {
    const adapter = vi.fn<AxiosAdapter>(
      (config) => new Promise((r) => setTimeout(() => r(ok(config, auth('t1'))), 10)),
    );
    http.defaults.adapter = adapter;
    const [a, b, c] = await Promise.all([refreshSession(), refreshSession(), refreshSession()]);
    expect(adapter).toHaveBeenCalledTimes(1);
    expect(a?.accessToken).toBe('t1');
    expect(b).toBe(a);
    expect(c).toBe(a);
    expect(tokenStore.get()).toBe('t1');
  });

  it('returns null when the cookie is gone', async () => {
    http.defaults.adapter = (config) => fail(config, 401, { error: { code: 'UNAUTHORIZED', message: 'x' } });
    expect(await refreshSession()).toBeNull();
  });

  it('retries a transient failure and keeps the session when the server stays down', async () => {
    tokenStore.set('old');
    const dropped = vi.fn();
    const off = onSessionDropped(dropped);
    let calls = 0;
    http.defaults.adapter = (config) => {
      if (config.url === '/auth/refresh') calls++;
      return config.url === '/auth/refresh'
        ? fail(config, 502, 'Bad gateway')
        : fail(config, 401, { error: { code: 'UNAUTHORIZED', message: 'x' } });
    };
    const pending = http.get('/clients').catch((e: unknown) => e);
    const err = await pending;
    expect(err).toBeInstanceOf(ApiError);
    expect(calls).toBe(3); // first try + 2 retries
    expect(dropped).not.toHaveBeenCalled();
    expect(tokenStore.get()).toBe('old');
    await expect(refreshSession()).rejects.toBeInstanceOf(RefreshUnavailableError);
    off();
  });

  it('a retried refresh that succeeds restores the session', async () => {
    let calls = 0;
    http.defaults.adapter = (config) => (++calls === 1 ? fail(config, 503, '') : ok(config, auth('back')));
    const pending = refreshSession();
    expect((await pending)?.accessToken).toBe('back');
  });

  it('refreshes on 401 and replays the request with the new token', async () => {
    tokenStore.set('old');
    const seenAuth: (string | undefined)[] = [];
    http.defaults.adapter = (config) => {
      if (config.url === '/auth/refresh') return ok(config, auth('fresh'));
      const h = String(config.headers.get('Authorization') ?? '');
      seenAuth.push(h);
      return h === 'Bearer fresh'
        ? ok(config, { hello: 1 })
        : fail(config, 401, { error: { code: 'UNAUTHORIZED', message: 'x' } });
    };
    const res = await http.get('/clients');
    expect(res.data).toEqual({ hello: 1 });
    expect(seenAuth).toEqual(['Bearer old', 'Bearer fresh']);
  });

  it('drops the session when refresh fails, and maps errors', async () => {
    tokenStore.set('old');
    const dropped = vi.fn();
    const off = onSessionDropped(dropped);
    http.defaults.adapter = (config) =>
      fail(config, 401, { error: { code: 'UNAUTHORIZED', message: 'Требуется вход' } });
    const err = await http.get('/clients').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).code).toBe('UNAUTHORIZED');
    expect(dropped).toHaveBeenCalledOnce();
    expect(tokenStore.get()).toBeNull();
    off();
  });
});

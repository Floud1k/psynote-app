import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { AuthResponse, LoginRequest, MeResponse, RegisterRequest } from '@psynote/contracts';
import { api } from '../api/client';
import { reportAcquisition, setAnalyticsUser } from '../analytics';
import { AuthContext, type AuthStatus } from './AuthContext';
import { dropSession, onSessionDropped, refreshSession } from './session';
import { tokenStore } from './tokenStore';

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<MeResponse | null>(null);

  const setSession = useCallback((res: AuthResponse) => {
    tokenStore.set(res.accessToken);
    setUser(res.user);
    setStatus('authenticated');
  }, []);

  // Start: restore the session from the refresh cookie (the access token was lost on reload).
  // While the server is unreachable (deploy, offline) keep trying instead of signing out.
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const attempt = (delay: number) => {
      refreshSession().then(
        (res) => {
          if (cancelled) return;
          if (res) {
            setUser(res.user);
            setStatus('authenticated');
          } else setStatus('anonymous');
        },
        () => {
          if (!cancelled) timer = setTimeout(() => attempt(Math.min(delay * 2, 15_000)), delay);
        },
      );
    };
    attempt(2000);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  useEffect(
    () =>
      onSessionDropped(() => {
        setUser(null);
        setStatus('anonymous');
        queryClient.clear();
      }),
    [queryClient],
  );

  useEffect(() => setAnalyticsUser(user), [user]);

  const reloadUser = useCallback(async () => {
    setUser(await api.get<MeResponse>('/auth/me'));
  }, []);

  const login = useCallback(
    async (body: LoginRequest) => setSession(await api.post<AuthResponse>('/auth/login', body)),
    [setSession],
  );

  const register = useCallback(
    async (body: RegisterRequest) => {
      setSession(await api.post<AuthResponse>('/auth/register', body));
      void reportAcquisition();
    },
    [setSession],
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      dropSession();
    }
  }, []);

  const impersonate = useCallback(
    async (accessToken: string) => {
      tokenStore.setImpersonation(accessToken);
      queryClient.clear();
      await reloadUser();
    },
    [queryClient, reloadUser],
  );

  const stopImpersonation = useCallback(async () => {
    tokenStore.setImpersonation(null);
    queryClient.clear();
    await reloadUser();
  }, [queryClient, reloadUser]);

  const value = useMemo(
    () => ({ status, user, login, register, logout, setSession, reloadUser, impersonate, stopImpersonation }),
    [status, user, login, register, logout, setSession, reloadUser, impersonate, stopImpersonation],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

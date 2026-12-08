import { createContext, useContext } from 'react';
import type { AuthResponse, LoginRequest, MeResponse, RegisterRequest } from '@psynote/contracts';
import { tx } from '@/shared/i18n';

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

export interface AuthContextValue {
  status: AuthStatus;
  user: MeResponse | null;
  login: (body: LoginRequest) => Promise<void>;
  register: (body: RegisterRequest) => Promise<void>;
  logout: () => Promise<void>;
  /** Apply a fresh AuthResponse (e.g. after a password change). */
  setSession: (res: AuthResponse) => void;
  /** Re-read /auth/me (subscription, profile changes). */
  reloadUser: () => Promise<void>;
  impersonate: (accessToken: string) => Promise<void>;
  stopImpersonation: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error(tx('useAuth вне AuthProvider'));
  return value;
}

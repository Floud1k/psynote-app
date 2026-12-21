import { useQuery } from '@tanstack/react-query';
import type { AuthProvidersView } from '@psynote/contracts';
import { api } from '@/shared/api/client';

/** Which "Continue with …" buttons the server has set up (client ids); null = none. */
export const useAuthProviders = () =>
  useQuery({
    queryKey: ['auth', 'providers'],
    queryFn: () => api.get<AuthProvidersView>('/auth/providers'),
    staleTime: 60 * 60_000,
  });

const loading = new Map<string, Promise<void>>();

/** Loads a provider's script once; a failed load can be retried. */
export function loadScript(src: string): Promise<void> {
  const known = loading.get(src);
  if (known) return known;
  const p = new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      loading.delete(src);
      s.remove();
      reject(new Error('script'));
    };
    document.head.append(s);
  });
  loading.set(src, p);
  return p;
}

export const GOOGLE_SCRIPT = 'https://accounts.google.com/gsi/client';
export const APPLE_SCRIPT =
  'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js';

/** The parts of Google Identity Services this app uses. */
export interface GoogleId {
  initialize(o: {
    client_id: string;
    callback: (r: { credential?: string }) => void;
    ux_mode?: 'popup';
    auto_select?: boolean;
  }): void;
  renderButton(el: HTMLElement, o: Record<string, unknown>): void;
}
interface AppleAuth {
  init(o: { clientId: string; scope: string; redirectURI: string; usePopup: boolean }): void;
  signIn(): Promise<{
    authorization: { id_token: string };
    user?: { name?: { firstName?: string; lastName?: string } };
  }>;
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
    AppleID?: { auth: AppleAuth };
  }
}

/**
 * Sign in with Apple in a popup. Resolves with the ID token, and the name Apple tells only on the
 * very first sign-in; null when the person closed the popup.
 */
export async function signInWithApple(clientId: string): Promise<{ idToken: string; name?: string } | null> {
  await loadScript(APPLE_SCRIPT);
  const auth = window.AppleID!.auth;
  auth.init({ clientId, scope: 'name email', redirectURI: `${location.origin}/login`, usePopup: true });
  try {
    const r = await auth.signIn();
    const name = [r.user?.name?.firstName, r.user?.name?.lastName].filter(Boolean).join(' ').trim();
    return { idToken: r.authorization.id_token, ...(name ? { name } : {}) };
  } catch (e) {
    const code = (e as { error?: string } | null)?.error;
    if (code === 'popup_closed_by_user' || code === 'user_cancelled_authorize') return null;
    throw e;
  }
}

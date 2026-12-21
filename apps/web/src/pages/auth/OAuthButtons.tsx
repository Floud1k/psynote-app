import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { AuthResponse, OAuthLoginRequest } from '@psynote/contracts';
import { track, trackFeature } from '@/shared/analytics';
import { api } from '@/shared/api/client';
import { errorMessage, toApiError } from '@/shared/api/errors';
import { useAuth } from '@/shared/auth/AuthContext';
import { GOOGLE_SCRIPT, loadScript, signInWithApple, useAuthProviders } from '@/shared/auth/oauth';
import { currentLang, tx } from '@/shared/i18n';
import { isDark, useTheme } from '@/shared/theme/theme';
import { Button, Notice } from '@/shared/ui';

/**
 * "Continue with Google / Apple" above the email form. Shown only for the providers the server has
 * set up; the first sign-in makes an account, the terms are accepted on the screen after it.
 */
export function OAuthButtons({ form }: { form: 'login' | 'register' }): ReactNode {
  const { data } = useAuthProviders();
  const { setSession } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!data?.google && !data?.apple) return null;

  const signIn = async (body: OAuthLoginRequest) => {
    setError(null);
    setBusy(true);
    try {
      setSession(await api.post<AuthResponse>('/auth/oauth', body));
      trackFeature(`oauth.${body.provider}`, { form });
    } catch (e) {
      track('ui.error', { code: toApiError(e).code, kind: `oauth-${body.provider}` });
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {error ? (
        <Notice surface="well" tone="error">
          {error}
        </Notice>
      ) : null}
      {data.google ? (
        <GoogleButton
          clientId={data.google}
          onToken={(idToken) => void signIn({ provider: 'google', idToken })}
        />
      ) : null}
      {data.apple ? (
        <AppleButton
          clientId={data.apple}
          disabled={busy}
          onToken={(r) => void signIn({ provider: 'apple', ...r })}
          onError={() => setError(tx('Не удалось открыть вход через Apple. Попробуйте ещё раз.'))}
        />
      ) : null}
      <div className="text-meta text-muted-foreground flex items-center gap-3" aria-hidden>
        <span className="bg-line h-px flex-1" />
        {tx('или по email')}
        <span className="bg-line h-px flex-1" />
      </div>
    </div>
  );
}

/** Google's own button (their brand rules ask for it), drawn into our pill-shaped slot. */
function GoogleButton({
  clientId,
  onToken,
}: {
  clientId: string;
  onToken: (idToken: string) => void;
}): ReactNode {
  const slot = useRef<HTMLDivElement>(null);
  const { theme } = useTheme();
  const onTokenRef = useRef(onToken);
  useEffect(() => {
    onTokenRef.current = onToken;
  });
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    loadScript(GOOGLE_SCRIPT)
      .then(() => {
        const el = slot.current;
        const gid = window.google?.accounts.id;
        if (!live || !el || !gid) return;
        gid.initialize({
          client_id: clientId,
          ux_mode: 'popup',
          callback: (r) => r.credential && onTokenRef.current(r.credential),
        });
        el.replaceChildren();
        gid.renderButton(el, {
          type: 'standard',
          theme: isDark(theme) ? 'filled_black' : 'outline',
          size: 'large',
          shape: 'pill',
          text: 'continue_with',
          logo_alignment: 'center',
          locale: currentLang(),
          // Google draws at most 400px wide.
          width: Math.min(400, Math.round(el.getBoundingClientRect().width)),
        });
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [clientId, theme]);

  if (failed) return null;
  return (
    <div
      ref={slot}
      className="flex min-h-11 w-full justify-center [color-scheme:normal]"
      data-track="auth.google"
    />
  );
}

function AppleButton({
  clientId,
  disabled,
  onToken,
  onError,
}: {
  clientId: string;
  disabled: boolean;
  onToken: (r: { idToken: string; name?: string }) => void;
  onError: () => void;
}): ReactNode {
  const [opening, setOpening] = useState(false);
  const open = async () => {
    setOpening(true);
    try {
      const r = await signInWithApple(clientId);
      if (r) onToken(r);
    } catch {
      onError();
    } finally {
      setOpening(false);
    }
  };
  return (
    <Button
      type="button"
      size="lg"
      variant="secondary"
      className="w-full rounded-full bg-black text-white hover:bg-black/85 dark:bg-white dark:text-black dark:hover:bg-white/90"
      loading={opening || disabled}
      onClick={() => void open()}
      data-track="auth.apple"
    >
      <AppleLogo />
      {tx('Продолжить с Apple')}
    </Button>
  );
}

function AppleLogo(): ReactNode {
  return (
    <svg viewBox="0 0 384 512" className="size-4 -translate-y-px" fill="currentColor" aria-hidden>
      <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z" />
    </svg>
  );
}

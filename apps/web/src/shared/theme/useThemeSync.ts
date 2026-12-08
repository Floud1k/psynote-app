import { useEffect, useRef } from 'react';
import { useSettings, useUpdateSettings } from '@/entities/settings/api';
import { useTheme } from './theme';

/**
 * Keeps the theme in step with the account: the server value is applied once after sign-in
 * (so a new device looks the same), later choices are saved back.
 */
export function useThemeSync(): void {
  const { data } = useSettings();
  const { theme, setTheme } = useTheme();
  const update = useUpdateSettings();
  const adopted = useRef(false);

  useEffect(() => {
    if (!data || adopted.current) return;
    adopted.current = true;
    if (data.theme !== theme) setTheme(data.theme);
  }, [data, theme, setTheme]);

  useEffect(() => {
    if (!data || !adopted.current || data.theme === theme) return;
    update.mutate({ theme }, { onError: () => undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme]);
}

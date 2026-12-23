import { useEffect, useRef } from 'react';
import type { UiLanguage } from '@psynote/contracts';
import { useSettings, useUpdateSettings } from '@/entities/settings/api';
import { useAuth } from '@/shared/auth/AuthContext';
import { currentLang, forgetLanguageChoice, languageChosenHere, setLanguage, type Lang } from './index';

export type LanguageSync = 'adopt' | 'save' | 'none';

/**
 * What to do once the account's settings are known on this device:
 * - the account has no language yet → save this device's (the device a person signs up on, often
 *   opened from a link in their language, sets it for every later device);
 * - a language was chosen here (picker, or a link that names it) → it goes to the account;
 * - otherwise the account's language wins over what this browser guessed.
 */
export function decideLanguageSync(
  account: UiLanguage | null,
  current: Lang,
  chosenHere: boolean,
): LanguageSync {
  if (account === null) return 'save';
  if (account === current) return 'none';
  return chosenHere ? 'save' : 'adopt';
}

/** Keeps the interface language in the account, so a new browser or the installed app opens in it. */
export function useLanguageSync(): void {
  const { user } = useAuth();
  const { data } = useSettings();
  const update = useUpdateSettings();
  const synced = useRef<string | null>(null);

  useEffect(() => {
    // An admin signed in as a user must neither take that user's language nor give them theirs.
    if (!user || !data || user.impersonatedBy || synced.current === user.id) return;
    synced.current = user.id;
    const current = currentLang();
    const action = decideLanguageSync(data.language, current, languageChosenHere());
    if (action === 'adopt' && data.language) setLanguage(data.language, { fromAccount: true });
    else if (action === 'save')
      update.mutate({ language: current }, { onSuccess: forgetLanguageChoice, onError: () => undefined });
    else forgetLanguageChoice();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, data]);
}

/** Mount point inside the providers: the hook needs the session and the query client. */
export function LanguageSync(): null {
  useLanguageSync();
  return null;
}

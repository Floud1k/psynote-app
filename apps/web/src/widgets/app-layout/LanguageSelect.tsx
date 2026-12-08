import { useContext, type ReactNode } from 'react';
import { Globe, Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { QueryClientContext } from '@tanstack/react-query';
import type { UserSettings } from '@psynote/contracts';
import { settingsKey } from '@/entities/settings/api';
import { currentLang, deviceTimeZone, offeredLanguages, setLanguage, tx, type Lang } from '@/shared/i18n';
import { Select, cn } from '@/shared/ui';

/** UI language picker (reloads the app, or switches in place with `instant`). */
export function LanguageSelect({
  compact,
  instant,
  className,
}: {
  compact?: boolean;
  /** Switch without a reload (screens whose strings are computed while rendering). */
  instant?: boolean;
  className?: string;
}): ReactNode {
  useTranslation(); // re-render on language change
  // Region by time zone: the user's setting when signed in, the device's for guests.
  // (read from the query cache: the picker also lives on screens without a query client)
  const settings = useContext(QueryClientContext)?.getQueryData<UserSettings>(settingsKey);
  const languages = offeredLanguages(settings?.timezone ?? deviceTimeZone(), currentLang());
  return (
    <Select<Lang>
      title={tx('Язык')}
      value={currentLang()}
      onValueChange={(l) => setLanguage(l, { instant })}
      options={languages.map((l) => ({
        value: l.code,
        label: l.label,
        leading: <Globe className="size-4" />,
        ...(compact ? {} : { trailing: l.code.toUpperCase() }),
      }))}
      className={cn(compact && 'bg-paper shadow-paper h-9 w-auto rounded-full pl-3', className)}
      {...(compact ? { align: 'end' as const } : {})}
    />
  );
}

export { Languages as LanguageIcon };

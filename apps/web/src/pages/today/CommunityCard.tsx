import type { ReactNode } from 'react';
import { ArrowUpRight, Send } from 'lucide-react';
import { tx } from '@/shared/i18n';

export const COMMUNITY_URL = 'https://t.me/psynoteapp';

/** Quiet link to the Telegram community at the bottom of the home screen (legacy header button). */
export function CommunityCard(): ReactNode {
  return (
    <a
      href={COMMUNITY_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="bg-paper rounded-card shadow-paper group hover:bg-paper-sunk flex items-center gap-3 px-4 py-3 transition-colors sm:px-5"
    >
      <span className="bg-cta/12 text-cta flex size-9 shrink-0 items-center justify-center rounded-full">
        <Send className="size-4" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-item font-semibold">{tx('Сообщество PsyNote в Telegram')}</span>
        <span className="text-caption text-muted-foreground">
          {tx('Новости, советы и ответы на вопросы. Присоединяйтесь!')}
        </span>
      </span>
      <ArrowUpRight
        className="text-muted-foreground group-hover:text-cta size-4 shrink-0 transition-colors"
        aria-hidden
      />
    </a>
  );
}

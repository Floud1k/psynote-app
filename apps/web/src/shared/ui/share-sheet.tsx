import { Copy, Mail, MessageCircle, MessageSquareText, MoreHorizontal, Phone, Send } from 'lucide-react';
import { useState, type ReactElement, type ReactNode } from 'react';

import { cn } from './cn.js';
import { ResponsivePopover } from './responsive-popover.js';
import { toast } from './toaster.js';
import { tx } from '@/shared/i18n';

export interface ShareTarget {
  key: string;
  label: string;
  /** Tile colour. */
  color: string;
  icon: ReactNode;
  /** A link the OS hands to the app, or an action. */
  href?: string;
  action?: () => void | Promise<void>;
}

const enc = encodeURIComponent;

/** Deep links of the messengers people actually use with clients. */
export function shareLinks(text: string, subject = ''): Omit<ShareTarget, 'icon'>[] {
  return [
    {
      key: 'telegram',
      label: 'Telegram',
      color: '#229ED9',
      href: `https://t.me/share/url?url=${enc(' ')}&text=${enc(text)}`,
    },
    { key: 'whatsapp', label: 'WhatsApp', color: '#25D366', href: `https://wa.me/?text=${enc(text)}` },
    { key: 'viber', label: 'Viber', color: '#7360F2', href: `viber://forward?text=${enc(text)}` },
    { key: 'sms', label: 'SMS', color: '#34C759', href: `sms:?&body=${enc(text)}` },
    {
      key: 'mail',
      label: tx('Почта'),
      color: '#3B82F6',
      href: `mailto:?subject=${enc(subject)}&body=${enc(text)}`,
    },
  ];
}

const ICONS: Record<string, ReactNode> = {
  telegram: <Send className="size-5 -translate-x-px translate-y-px" />,
  whatsapp: <Phone className="size-5" />,
  viber: <MessageCircle className="size-5" />,
  sms: <MessageSquareText className="size-5" />,
  mail: <Mail className="size-5" />,
};

/** Clipboard that also works on plain-http origins (no navigator.clipboard there). */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through */
  }
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  let ok: boolean;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  area.remove();
  return ok;
}

/**
 * "Поделиться": a sheet of messengers, copy and — where the browser has it — the system
 * share menu ("Другие приложения"), like the share button in any phone app.
 */
export function ShareSheet({
  trigger,
  text,
  subject,
  title = tx('Поделиться'),
}: {
  trigger: ReactElement;
  text: string;
  subject?: string;
  title?: string;
}): ReactNode {
  const [open, setOpen] = useState(false);
  const canNative = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const targets: ShareTarget[] = [
    ...shareLinks(text, subject).map((t) => ({ ...t, icon: ICONS[t.key] })),
    {
      key: 'copy',
      label: tx('Скопировать'),
      color: '#64748B',
      icon: <Copy className="size-5" />,
      action: async () => {
        if (await copyText(text)) toast.success(tx('Текст скопирован — вставьте его в сообщение'));
        else toast.error(tx('Не получилось скопировать'));
      },
    },
    ...(canNative
      ? [
          {
            key: 'more',
            label: tx('Ещё…'),
            color: '#94A3B8',
            icon: <MoreHorizontal className="size-5" />,
            action: async () => {
              try {
                await navigator.share({ text, ...(subject ? { title: subject } : {}) });
              } catch {
                /* cancelled */
              }
            },
          },
        ]
      : []),
  ];

  return (
    <ResponsivePopover
      open={open}
      onOpenChange={setOpen}
      title={title}
      align="end"
      className="w-80 p-3"
      trigger={trigger}
    >
      <div className="flex flex-col gap-3">
        <p className="text-meta text-muted-foreground bg-paper-sunk rounded-well line-clamp-4 px-3 py-2.5 whitespace-pre-line">
          {text}
        </p>
        <ul className="grid grid-cols-4 gap-y-3">
          {targets.map((t) => {
            const tile = (
              <>
                <span
                  className="grid size-12 place-items-center rounded-full text-white shadow-sm transition-transform group-active:scale-90"
                  style={{ backgroundColor: t.color }}
                  aria-hidden
                >
                  {t.icon}
                </span>
                <span className="text-caption text-ink text-center leading-tight">{t.label}</span>
              </>
            );
            const cls = cn(
              'group hover:bg-glass-fill flex w-full flex-col items-center gap-1.5 rounded-well py-1.5',
            );
            return (
              <li key={t.key}>
                {t.href ? (
                  <a
                    href={t.href}
                    target="_blank"
                    rel="noreferrer noopener"
                    className={cls}
                    onClick={() => setOpen(false)}
                  >
                    {tile}
                  </a>
                ) : (
                  <button
                    type="button"
                    className={cls}
                    onClick={async () => {
                      setOpen(false);
                      await t.action?.();
                    }}
                  >
                    {tile}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </ResponsivePopover>
  );
}

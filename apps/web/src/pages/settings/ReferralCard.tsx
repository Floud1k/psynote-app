import type { ReactNode } from 'react';
import { Copy, Gift, Send } from 'lucide-react';
import { useReferral } from '@/entities/billing/referral';
import { tx } from '@/shared/i18n';
import { plural } from '@/shared/lib/plural';
import { Button, Input, Notice, ShareSheet, Skeleton, StatTile, copyText, toast } from '@/shared/ui';
import { Section } from '@/shared/ui-ext';

/** Settings → Subscription: the invite link; a colleague who pays brings both a free month. */
export function ReferralCard(): ReactNode {
  const { data } = useReferral();
  if (!data) return <Skeleton className="rounded-card h-40" />;
  const months = `${data.rewardMonths} ${plural(data.rewardMonths, ['месяц', 'месяца', 'месяцев'])}`;
  const message = tx(
    'Веду практику в PsyNote — клиенты, сессии, оплаты и техники в одном месте. Попробуй: {{v0}}',
    {
      v0: data.link,
    },
  );
  return (
    <Section
      title={
        <span className="flex items-center gap-2">
          <Gift className="text-cta size-5" aria-hidden /> {tx('Пригласите коллегу')}
        </span>
      }
    >
      <p className="text-body text-muted-foreground">
        {tx(
          'Когда коллега зарегистрируется по вашей ссылке и оплатит подписку, вы оба получите {{v0}} бесплатно — он вычтется из следующего счёта.',
          { v0: months },
        )}
      </p>
      {data.invitedBy ? (
        <Notice surface="well">
          {tx('Вы пришли по приглашению: после первой оплаты подписки вам тоже начислится {{v0}}.', {
            v0: months,
          })}
        </Notice>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Input
          readOnly
          value={data.link}
          aria-label={tx('Ваша ссылка-приглашение')}
          className="min-w-0 flex-1 basis-64"
          onFocus={(e) => e.currentTarget.select()}
        />
        <Button
          variant="secondary"
          onClick={async () => {
            if (await copyText(data.link)) toast.success(tx('Ссылка скопирована'));
          }}
        >
          <Copy className="size-4" /> {tx('Скопировать')}
        </Button>
        <ShareSheet
          text={message}
          title={tx('Пригласить коллегу')}
          trigger={
            <Button>
              <Send className="size-4" /> {tx('Отправить')}
            </Button>
          }
        />
      </div>
      <div className="grid grid-cols-2 gap-2 sm:max-w-md">
        <StatTile label={tx('Пришли по ссылке')} value={data.invited} />
        <StatTile label={tx('Оплатили — месяц ваш')} value={data.rewarded} />
      </div>
    </Section>
  );
}

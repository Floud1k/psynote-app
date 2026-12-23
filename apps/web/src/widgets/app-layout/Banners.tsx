import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Clock, Eye, Lock } from 'lucide-react';
import { useAuth } from '@/shared/auth/AuthContext';
import { plural } from '@/shared/lib/plural';
import { Button, cn } from '@/shared/ui';
import { tx } from '@/shared/i18n';

const bar = 'rounded-card shadow-paper text-meta flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5';

/** Admin is viewing someone else's account. */
export function ImpersonationBanner(): ReactNode {
  const { user, stopImpersonation } = useAuth();
  if (!user?.impersonatedBy) return null;
  return (
    <div role="status" className={cn(bar, 'bg-warn-wash text-warn')}>
      <Eye className="size-4 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">
        {tx('Вы просматриваете аккаунт')} <b className="font-semibold">{user.name}</b> ({user.email}
        {tx('). Изменения сохраняются от его имени.')}
      </span>
      <Button size="sm" variant="outline" onClick={() => void stopImpersonation()}>
        {tx('Выйти из просмотра')}
      </Button>
    </div>
  );
}

/** Read-only notice when the subscription expired; a reminder in its last days. */
export function SubscriptionBanner(): ReactNode {
  const { user } = useAuth();
  const sub = user?.subscription;
  if (!user || user.role === 'admin') return null;
  if (!sub)
    return (
      <div role="status" className={cn(bar, 'bg-info-wash text-info')}>
        <Lock className="size-4 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1">
          {tx('Подписка не оформлена — данные доступны только для чтения.')}
        </span>
        <Button size="sm" variant="outline" asChild>
          <Link to="/settings/subscription">{tx('Оформить подписку')}</Link>
        </Button>
      </div>
    );
  if (sub.state === 'expired')
    return (
      <div role="alert" className={cn(bar, 'bg-bad-wash text-bad')}>
        <Lock className="size-4 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1">
          {sub.kind === 'trial' ? tx('Пробный период закончился') : tx('Подписка закончилась')}
          {tx('. Данные доступны только для чтения.')}
        </span>
        <Button size="sm" variant="outline" asChild>
          <Link to="/settings/subscription">{sub.kind === 'trial' ? tx('Оформить подписку') : tx('Продлить')}</Link>
        </Button>
      </div>
    );
  if ((sub.state === 'trial' || sub.state === 'expiring') && sub.daysLeft <= 3)
    return (
      <div role="status" className={cn(bar, 'bg-info-wash text-info')}>
        <Clock className="size-4 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1">
          {sub.state === 'trial' ? tx('Пробный период') : tx('Подписка')} {tx('закончится через')}{' '}
          {sub.daysLeft} {plural(sub.daysLeft, ['день', 'дня', 'дней'])}.
        </span>
        <Button size="sm" variant={sub.state === 'trial' ? 'outline' : 'ghost'} asChild>
          <Link to="/settings/subscription">{sub.state === 'trial' ? tx('Оформить подписку') : tx('Подробнее')}</Link>
        </Button>
      </div>
    );
  return null;
}

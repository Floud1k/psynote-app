import type { ReactNode } from 'react';
import type { SubscriptionView } from '@psynote/contracts';
import { Badge, cn } from '@/shared/ui';
import { toneBadge, type Tone } from '@/shared/data-ui/tones';
import { subscriptionText, subscriptionTone } from '@/entities/admin/helpers';

export function ToneBadge({ tone, children, className }: { tone: Tone; children: ReactNode; className?: string }): ReactNode {
  const b = toneBadge[tone];
  return (
    <Badge variant={b.variant} className={cn(b.className, className)}>
      {children}
    </Badge>
  );
}

export function RoleBadge({ role }: { role: 'user' | 'admin' }): ReactNode {
  return <ToneBadge tone={role === 'admin' ? 'primary' : 'neutral'}>{role === 'admin' ? 'Админ' : 'Психолог'}</ToneBadge>;
}

export function StatusBadge({ status }: { status: 'active' | 'blocked' }): ReactNode {
  return <ToneBadge tone={status === 'active' ? 'success' : 'danger'}>{status === 'active' ? 'Активен' : 'Заблокирован'}</ToneBadge>;
}

export function SubscriptionBadge({ sub }: { sub: SubscriptionView | null | undefined }): ReactNode {
  return <ToneBadge tone={subscriptionTone(sub?.state)}>{subscriptionText(sub)}</ToneBadge>;
}

const TECH_STATUS: Record<string, { tone: Tone; label: string }> = {
  published: { tone: 'success', label: 'Опубликована' },
  draft: { tone: 'warning', label: 'Черновик' },
  archived: { tone: 'neutral', label: 'В архиве' },
};

export function TechniqueStatusBadge({ status }: { status: string }): ReactNode {
  const s = TECH_STATUS[status] ?? { tone: 'neutral' as Tone, label: status };
  return <ToneBadge tone={s.tone}>{s.label}</ToneBadge>;
}

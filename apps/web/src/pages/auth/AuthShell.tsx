import type { ReactNode } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui';
import { Logo } from '@/widgets/app-layout/Logo';

/** Frame of the signed-out screens: the mark and a card on the field. */
export function AuthShell({ title, description, children, footer }: { title: string; description?: string; children: ReactNode; footer?: ReactNode }): ReactNode {
  return (
    <div className="bg-field relative flex min-h-dvh flex-col items-center justify-center gap-6 overflow-hidden px-4 py-12">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 size-[36rem] -translate-x-1/2 rounded-full opacity-40 blur-3xl"
        style={{ background: 'radial-gradient(closest-side, var(--color-cta), transparent)' }}
      />
      <Logo size="large" className="relative" />
      <Card className="relative w-full max-w-sm">
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          {description ? <CardDescription>{description}</CardDescription> : null}
        </CardHeader>
        <CardContent className="space-y-4">{children}</CardContent>
      </Card>
      {footer ? <div className="text-meta text-muted-foreground relative">{footer}</div> : null}
    </div>
  );
}

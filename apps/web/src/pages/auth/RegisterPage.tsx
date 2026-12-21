import { useState, type ReactNode } from 'react';
import { track } from '@/shared/analytics';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router';
import { RegisterRequest, type PricingView } from '@psynote/contracts';
import { usePricing } from '@/entities/billing/api';
import { errorMessage, fieldError, toApiError } from '@/shared/api/errors';
import { useAuth } from '@/shared/auth/AuthContext';
import { Button, Checkbox, FormField, Input, Notice, cn } from '@/shared/ui';
import { AuthShell } from './AuthShell';
import { OAuthButtons } from './OAuthButtons';
import { passwordScore, PasswordInput } from './PasswordInput';
import { tx } from '@/shared/i18n';
import { plural } from '@/shared/lib/plural';
import { price } from '@/pages/legal/PricingPage';

type Values = { name: string; email: string; password: string; acceptLegal: boolean };

/**
 * What the trial costs, said honestly: with online payments it is paid and needs a card; without
 * them (admins extend subscriptions by hand) it is free.
 */
export function trialOffer(pricing: PricingView | undefined): string {
  const trial = pricing?.trial;
  if (!trial) return tx('Займёт минуту.');
  const days = `${trial.days} ${plural(trial.days, ['день', 'дня', 'дней'])}`;
  if (!pricing.paymentsEnabled || trial.priceMinor === 0)
    return tx('{{v0}} бесплатно, без карты. Займёт минуту.', { v0: days });
  const plan = pricing.plans.find((p) => p.months === 1) ?? pricing.plans[0];
  return plan
    ? tx('{{v0}} за {{v1}}, затем {{v2}} в месяц + НДС. Отменить можно в любой момент.', {
        v0: days,
        v1: price(trial.priceMinor, trial.currency),
        v2: price(plan.priceMinor, plan.currency),
      })
    : tx('{{v0}} за {{v1}} + НДС.', { v0: days, v1: price(trial.priceMinor, trial.currency) });
}

export function RegisterPage(): ReactNode {
  const { data: pricing } = usePricing();
  return (
    <AuthShell title={tx('Создайте блокнот')} description={trialOffer(pricing)} footer={<SignInLink />}>
      <OAuthButtons form="register" />
      <RegisterForm form="register" />
    </AuthShell>
  );
}

export function SignInLink(): ReactNode {
  return (
    <>
      {tx('Уже есть аккаунт?')}{' '}
      <Link to="/login" className="text-cta font-semibold hover:underline">
        {tx('Войти')}
      </Link>
    </>
  );
}

/**
 * Name, email, password and consent. `onRegistered` runs once the account exists (the pay-first
 * sign-up goes on to checkout from there); errors of the sign-up itself are shown in the form.
 */
export function RegisterForm({
  form,
  submitLabel,
  onRegistered,
}: {
  /** Analytics name of the form. */
  form: string;
  submitLabel?: string;
  onRegistered?: () => Promise<void>;
}): ReactNode {
  const { register: signUp } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState, control } = useForm<Values>({
    resolver: zodResolver(RegisterRequest) as never,
    defaultValues: { name: '', email: '', password: '', acceptLegal: false },
  });

  const password = useWatch({ control, name: 'password' });
  const onSubmit = handleSubmit(
    async (values) => {
      setError(null);
      try {
        await signUp({ ...values, acceptLegal: true });
      } catch (e) {
        track('ui.error', { code: toApiError(e).code, kind: 'register' });
        setError(errorMessage(e));
        return;
      }
      await onRegistered?.();
    },
    (errors) => track('form.invalid', { form, fields: Object.keys(errors) }),
  );

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {error ? (
        <Notice surface="well" tone="error">
          {error}
        </Notice>
      ) : null}
      <FormField label={tx('Имя')} error={fieldError(formState.errors.name?.message)}>
        {(p) => (
          <Input
            {...p}
            autoComplete="name"
            placeholder={tx('Как к вам обращаться')}
            autoFocus
            {...register('name')}
          />
        )}
      </FormField>
      <FormField label="Email" error={fieldError(formState.errors.email?.message)}>
        {(p) => (
          <Input
            {...p}
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="you@example.com"
            {...register('email')}
          />
        )}
      </FormField>
      <FormField label={tx('Пароль')} error={fieldError(formState.errors.password?.message)}>
        {(p) => (
          <PasswordInput
            {...p}
            autoComplete="new-password"
            placeholder={tx('Минимум 8 символов')}
            {...register('password')}
          />
        )}
      </FormField>
      <StrengthMeter score={passwordScore(password)} />
      <Controller
        control={control}
        name="acceptLegal"
        render={({ field }) => (
          <div className="flex flex-col gap-1">
            <Checkbox
              checked={field.value}
              onCheckedChange={field.onChange}
              aria-invalid={formState.errors.acceptLegal ? true : undefined}
              label={
                <span className="text-meta">
                  {tx('Принимаю')}{' '}
                  <Link to="/privacy" target="_blank" className="text-cta font-medium hover:underline">
                    {tx('политику конфиденциальности')}
                  </Link>{' '}
                  {tx('и')}{' '}
                  <Link to="/terms" target="_blank" className="text-cta font-medium hover:underline">
                    {tx('условия использования')}
                  </Link>
                  {tx(', даю согласие на обработку моих персональных данных')}
                </span>
              }
            />
            {formState.errors.acceptLegal ? (
              <span className="text-destructive text-xs">
                {fieldError(formState.errors.acceptLegal.message)}
              </span>
            ) : null}
          </div>
        )}
      />
      <Button
        type="submit"
        size="lg"
        className="w-full"
        loading={formState.isSubmitting}
        data-track={`${form}.submit`}
      >
        {submitLabel ?? tx('Создать аккаунт')}
      </Button>
    </form>
  );
}

/** Russian keys; translated where rendered (the language can change without a reload). */
const STRENGTH = ['Слишком короткий', 'Слабый', 'Нормальный', 'Хороший', 'Отличный'] as const;
const STRENGTH_TONE = ['bg-bad', 'bg-bad', 'bg-warn', 'bg-good', 'bg-good'] as const;

function StrengthMeter({ score }: { score: number }): ReactNode {
  return (
    <div className="-mt-2 flex items-center gap-3" aria-live="polite">
      <div className="flex flex-1 gap-1">
        {[1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className={cn(
              'h-1 flex-1 rounded-full transition-colors',
              i <= score ? STRENGTH_TONE[score] : 'bg-line',
            )}
          />
        ))}
      </div>
      <span className="text-caption text-muted-foreground w-28 text-right">{tx(STRENGTH[score] ?? '')}</span>
    </div>
  );
}

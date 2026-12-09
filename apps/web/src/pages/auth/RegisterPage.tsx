import { useState, type ReactNode } from 'react';
import { track } from '@/shared/analytics';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router';
import { RegisterRequest } from '@psynote/contracts';
import { errorMessage, fieldError, toApiError } from '@/shared/api/errors';
import { useAuth } from '@/shared/auth/AuthContext';
import { Button, Checkbox, FormField, Input, Notice, cn } from '@/shared/ui';
import { AuthShell } from './AuthShell';
import { passwordScore, PasswordInput } from './PasswordInput';
import { tx } from '@/shared/i18n';

type Values = { name: string; email: string; password: string; acceptLegal: boolean };

export function RegisterPage(): ReactNode {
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
      }
    },
    (errors) => track('form.invalid', { form: 'register', fields: Object.keys(errors) }),
  );

  return (
    <AuthShell
      title={tx('Создайте блокнот')}
      description={tx('7 дней бесплатно, без карты. Займёт минуту.')}
      footer={
        <>
          {tx('Уже есть аккаунт?')}{' '}
          <Link to="/login" className="text-cta font-semibold hover:underline">
            {tx('Войти')}
          </Link>
        </>
      }
    >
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
        <Button type="submit" size="lg" className="w-full" loading={formState.isSubmitting}>
          {tx('Создать аккаунт')}
        </Button>
      </form>
    </AuthShell>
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

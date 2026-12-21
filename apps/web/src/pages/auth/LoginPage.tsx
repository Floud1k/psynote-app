import { useState, type ReactNode } from 'react';
import { track } from '@/shared/analytics';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router';
import { LoginRequest } from '@psynote/contracts';
import { errorMessage, fieldError, toApiError } from '@/shared/api/errors';
import { useAuth } from '@/shared/auth/AuthContext';
import { Button, FormField, Input, Notice } from '@/shared/ui';
import { AuthShell } from './AuthShell';
import { OAuthButtons } from './OAuthButtons';
import { PasswordInput } from './PasswordInput';
import { tx } from '@/shared/i18n';

type Values = { email: string; password: string };

export function LoginPage(): ReactNode {
  const { login } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(LoginRequest) as never,
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(
    async (values) => {
      setError(null);
      try {
        await login(values);
      } catch (e) {
        track('ui.error', { code: toApiError(e).code, kind: 'login' });
        setError(errorMessage(e));
      }
    },
    (errors) => track('form.invalid', { form: 'login', fields: Object.keys(errors) }),
  );

  return (
    <AuthShell
      title={tx('С возвращением')}
      description={tx('Войдите, чтобы открыть свой блокнот')}
      footer={
        <>
          {tx('Нет аккаунта?')}{' '}
          <Link to="/register" className="text-cta font-semibold hover:underline">
            {tx('Зарегистрироваться')}
          </Link>
        </>
      }
    >
      <OAuthButtons form="login" />
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {error ? (
          <Notice surface="well" tone="error">
            {error}
          </Notice>
        ) : null}
        <FormField label="Email" error={fieldError(formState.errors.email?.message)}>
          {(p) => (
            <Input
              {...p}
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="you@example.com"
              autoFocus
              {...register('email')}
            />
          )}
        </FormField>
        <FormField label={tx('Пароль')} error={fieldError(formState.errors.password?.message)}>
          {(p) => (
            <PasswordInput
              {...p}
              autoComplete="current-password"
              placeholder="••••••••"
              {...register('password')}
            />
          )}
        </FormField>
        <Button type="submit" size="lg" className="w-full" loading={formState.isSubmitting}>
          {tx('Войти')}
        </Button>
      </form>
    </AuthShell>
  );
}

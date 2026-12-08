import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router';
import { LoginRequest } from '@psynote/contracts';
import { errorMessage } from '@/shared/api/errors';
import { useAuth } from '@/shared/auth/AuthContext';
import { Button, FormField, Input, Notice } from '@/shared/ui';
import { AuthShell } from './AuthShell';

type Values = { email: string; password: string };

export function LoginPage(): ReactNode {
  const { login } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(LoginRequest) as never,
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      await login(values);
    } catch (e) {
      setError(errorMessage(e));
    }
  });

  return (
    <AuthShell
      title="Вход"
      description="Блокнот психолога: клиенты, сессии, деньги и техники."
      footer={
        <>
          Нет аккаунта?{' '}
          <Link to="/register" className="text-cta font-semibold hover:underline">
            Зарегистрироваться
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {error ? (
          <Notice surface="well" tone="error">
            {error}
          </Notice>
        ) : null}
        <FormField label="Email" error={formState.errors.email?.message}>
          {(p) => <Input {...p} type="email" autoComplete="email" inputMode="email" {...register('email')} />}
        </FormField>
        <FormField label="Пароль" error={formState.errors.password?.message}>
          {(p) => <Input {...p} type="password" autoComplete="current-password" {...register('password')} />}
        </FormField>
        <Button type="submit" className="w-full" loading={formState.isSubmitting}>
          Войти
        </Button>
      </form>
    </AuthShell>
  );
}

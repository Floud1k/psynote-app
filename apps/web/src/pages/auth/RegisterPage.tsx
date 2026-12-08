import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router';
import { RegisterRequest } from '@psynote/contracts';
import { errorMessage } from '@/shared/api/errors';
import { useAuth } from '@/shared/auth/AuthContext';
import { Button, FormField, Input, Notice } from '@/shared/ui';
import { AuthShell } from './AuthShell';

type Values = { name: string; email: string; password: string };

export function RegisterPage(): ReactNode {
  const { register: signUp } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(RegisterRequest) as never,
    defaultValues: { name: '', email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      await signUp(values);
    } catch (e) {
      setError(errorMessage(e));
    }
  });

  return (
    <AuthShell
      title="Регистрация"
      description="7 дней бесплатно, без карты. Данные клиентов шифруются."
      footer={
        <>
          Уже есть аккаунт?{' '}
          <Link to="/login" className="text-cta font-semibold hover:underline">
            Войти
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
        <FormField label="Имя" error={formState.errors.name?.message}>
          {(p) => <Input {...p} autoComplete="name" {...register('name')} />}
        </FormField>
        <FormField label="Email" error={formState.errors.email?.message}>
          {(p) => <Input {...p} type="email" autoComplete="email" inputMode="email" {...register('email')} />}
        </FormField>
        <FormField label="Пароль" hint="Не короче 8 символов, буквы и цифры" error={formState.errors.password?.message}>
          {(p) => <Input {...p} type="password" autoComplete="new-password" {...register('password')} />}
        </FormField>
        <Button type="submit" className="w-full" loading={formState.isSubmitting}>
          Создать аккаунт
        </Button>
      </form>
    </AuthShell>
  );
}

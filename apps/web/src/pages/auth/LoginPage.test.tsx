import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '@/shared/auth/AuthContext';
import { ApiError } from '@/shared/api/errors';
import { LoginPage } from './LoginPage';
import { RegisterPage } from './RegisterPage';

function renderWith(ui: React.ReactNode, overrides: Partial<AuthContextValue> = {}) {
  const value: AuthContextValue = {
    status: 'anonymous',
    user: null,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    setSession: vi.fn(),
    reloadUser: vi.fn(),
    impersonate: vi.fn(),
    stopImpersonation: vi.fn(),
    ...overrides,
  };
  render(
    <AuthContext.Provider value={value}>
      <MemoryRouter>{ui}</MemoryRouter>
    </AuthContext.Provider>,
  );
  return value;
}

describe('LoginPage', () => {
  it('validates before calling the API', async () => {
    const auth = renderWith(<LoginPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Войти' }));
    expect(await screen.findByText('Неверный email')).toBeInTheDocument();
    expect(screen.getByText('Введите пароль')).toBeInTheDocument();
    expect(auth.login).not.toHaveBeenCalled();
  });

  it('submits and shows the server error', async () => {
    const login = vi
      .fn()
      .mockRejectedValue(new ApiError(401, 'INVALID_CREDENTIALS', 'Неверный email или пароль'));
    renderWith(<LoginPage />, { login });
    await userEvent.type(screen.getByLabelText('Email'), 'Anna@Example.com');
    await userEvent.type(screen.getByLabelText('Пароль'), 'secret');
    await userEvent.click(screen.getByRole('button', { name: 'Войти' }));
    await waitFor(() =>
      expect(login).toHaveBeenCalledWith({ email: 'anna@example.com', password: 'secret' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Неверный email или пароль');
  });
});

describe('RegisterPage', () => {
  it('enforces the password policy', async () => {
    const auth = renderWith(<RegisterPage />);
    await userEvent.type(screen.getByLabelText('Имя'), 'Анна');
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.co');
    await userEvent.type(screen.getByLabelText('Пароль'), 'short');
    await userEvent.click(screen.getByRole('button', { name: 'Создать аккаунт' }));
    expect(await screen.findByText('Минимум 8 символов')).toBeInTheDocument();
    expect(auth.register).not.toHaveBeenCalled();
  });
});

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '@/shared/auth/AuthContext';
import { ApiError } from '@/shared/api/errors';
import { LoginPage } from './LoginPage';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { PricingView } from '@psynote/contracts';
import { RegisterPage, trialOffer } from './RegisterPage';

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
  const queries = new QueryClient({ defaultOptions: { queries: { retry: false, enabled: false } } });
  render(
    <QueryClientProvider client={queries}>
      <AuthContext.Provider value={value}>
        <MemoryRouter>{ui}</MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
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

describe('trialOffer', () => {
  const pricing = (over: Partial<PricingView> = {}): PricingView => ({
    paymentsEnabled: true,
    trialDays: 14,
    intro: { months: 1, priceMinor: 100, currency: 'EUR' },
    plans: [{ key: 'month', title: '1 месяц', months: 1, priceMinor: 1500, currency: 'EUR' }],
    taxExclusive: true,
    publishableKey: null,
    ...over,
  });
  it('promises free days with no card and says what the subscription costs after them', () => {
    expect(trialOffer(pricing())).toMatch(
      /^14 дней бесплатно, без карты\. Затем первый месяц за 1\s€, дальше 15\s€ в месяц \+ НДС\.$/,
    );
  });
  it('without online payments only the free days', () => {
    expect(trialOffer(pricing({ paymentsEnabled: false }))).toBe('14 дней бесплатно, без карты. Займёт минуту.');
    expect(trialOffer(pricing({ intro: null }))).toBe('14 дней бесплатно, без карты. Займёт минуту.');
  });
  it('makes no promise when there is no trial or prices are not loaded', () => {
    expect(trialOffer(pricing({ trialDays: 0 }))).toBe('Займёт минуту.');
    expect(trialOffer(undefined)).toBe('Займёт минуту.');
  });
});

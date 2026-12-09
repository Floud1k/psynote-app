import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PricingView } from '@psynote/contracts';
import { AuthContext, type AuthContextValue } from '@/shared/auth/AuthContext';
import { StartPage } from './StartPage';

const billing = vi.hoisted(() => ({
  pricing: null as PricingView | null,
}));

vi.mock('@/entities/billing/api', () => ({
  usePricing: () => ({ data: billing.pricing, isLoading: false }),
}));

// The checkout itself (Stripe Elements) is covered by its own tests; here only what it is given.
vi.mock('@/widgets/billing/CheckoutView', () => ({
  CheckoutView: ({ plan, returnTo }: { plan: { key: string }; returnTo: string }) => (
    <p>
      checkout {plan.key} → {returnTo}
    </p>
  ),
}));

const PRICING: PricingView = {
  paymentsEnabled: true,
  trial: { days: 7, priceMinor: 250, currency: 'EUR' },
  plans: [
    { key: 'year', title: '1 год', months: 12, priceMinor: 18000, currency: 'EUR' },
    { key: 'month', title: '1 месяц', months: 1, priceMinor: 1500, currency: 'EUR' },
  ],
  taxExclusive: true,
  publishableKey: 'pk_test_x',
};

function renderStart(auth: Partial<AuthContextValue> = {}) {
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
    ...auth,
  };
  render(
    <AuthContext.Provider value={value}>
      <MemoryRouter initialEntries={['/start?utm_source=telegram&lang=uk']}>
        <Routes>
          <Route path="/start" element={<StartPage />} />
          <Route path="/register" element={<p>ordinary sign-up</p>} />
          <Route path="/today" element={<p>app</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
  return value;
}

describe('StartPage (pay-first sign-up)', () => {
  beforeEach(() => {
    billing.pricing = PRICING;
  });

  it('creates the account; the checkout for the monthly plan follows once signed in', async () => {
    const auth = renderStart();
    expect(screen.getByText(/7 дней за 2,50\s€, затем 15\s€ в месяц/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Имя'), 'Анна');
    await userEvent.type(screen.getByLabelText('Email'), 'anna@example.com');
    await userEvent.type(screen.getByLabelText('Пароль'), 'long-enough-1');
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: 'Продолжить к оплате' }));
    await waitFor(() => expect(auth.register).toHaveBeenCalled());
    expect(auth.register).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'anna@example.com', acceptLegal: true }),
    );
  });

  it('stays on the sign-up when it fails', async () => {
    renderStart({ register: vi.fn().mockRejectedValue(new Error('taken')) });
    await userEvent.type(screen.getByLabelText('Имя'), 'Анна');
    await userEvent.type(screen.getByLabelText('Email'), 'anna@example.com');
    await userEvent.type(screen.getByLabelText('Пароль'), 'long-enough-1');
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: 'Продолжить к оплате' }));
    await waitFor(() => expect(screen.getByText(/taken|ошибк/i)).toBeInTheDocument());
    expect(screen.queryByText(/checkout/)).not.toBeInTheDocument();
  });

  it('shows the checkout of the monthly plan to a signed-in user without access, back to the onboarding', () => {
    renderStart({ status: 'authenticated', user: { role: 'user', subscription: null } as never });
    expect(screen.getByText('checkout month → welcome')).toBeInTheDocument();
  });

  it('sends a user who already has access to the app', () => {
    renderStart({
      status: 'authenticated',
      user: { role: 'user', subscription: { kind: 'trial' } } as never,
    });
    expect(screen.getByText('app')).toBeInTheDocument();
  });

  it('is the ordinary sign-up when online payments are off', () => {
    billing.pricing = { ...PRICING, paymentsEnabled: false };
    renderStart();
    expect(screen.getByText('ordinary sign-up')).toBeInTheDocument();
  });
});

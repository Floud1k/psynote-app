import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { OfferPlan } from '@psynote/contracts';
import { PaymentForm } from './PaymentForm';
import { stripeFonts, withAlpha } from './stripe';

const amount = (minor: number) => ({
  minorUnitsAmount: minor,
  amount: `${(minor / 100).toFixed(2).replace('.', ',')} €`,
});

const stripe = vi.hoisted(() => ({ state: null as unknown }));
vi.mock('@stripe/react-stripe-js/checkout', () => ({
  useCheckoutElements: () => stripe.state,
  PaymentElement: () => <div>card fields</div>,
  TaxIdElement: () => <div>vat fields</div>,
}));

const PLAN: OfferPlan = { key: 'month', title: '1 месяц', months: 1, priceMinor: 1500, currency: 'EUR' };

function session(over: Record<string, unknown> = {}) {
  return {
    canConfirm: true,
    tax: { status: 'ready' },
    total: {
      subtotal: amount(250),
      discount: amount(0),
      taxExclusive: amount(53),
      total: amount(303),
    },
    recurring: {
      dueNext: { total: amount(1815) },
      trial: { trialEnd: Date.UTC(2026, 11, 15) / 1000, trialPeriodDays: 7 },
    },
    discountAmounts: null,
    lastPaymentError: null,
    confirm: vi.fn().mockResolvedValue({ type: 'success' }),
    applyPromotionCode: vi.fn(),
    removePromotionCode: vi.fn(),
    ...over,
  };
}

const renderForm = () =>
  render(
    <MemoryRouter>
      <PaymentForm plan={PLAN} />
    </MemoryRouter>,
  );

describe('PaymentForm', () => {
  beforeEach(() => {
    stripe.state = { type: 'success', checkout: session() };
  });

  it('shows what is paid today with VAT, and what follows after the trial', () => {
    renderForm();
    expect(screen.getByText('7 дней полного доступа')).toBeInTheDocument();
    expect(screen.getByText('2,50 €')).toBeInTheDocument();
    expect(screen.getByText('0,53 €')).toBeInTheDocument();
    expect(screen.getByText('3,03 €')).toBeInTheDocument();
    expect(screen.getByText(/С 15 декабря — 18,15 € в месяц, если не отмените/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Начать пробный период — 3,03 €/ })).toBeEnabled();
    expect(screen.getByText('card fields')).toBeInTheDocument();
  });

  it('without a trial it is a plain payment; VAT waits for the country', () => {
    stripe.state = {
      type: 'success',
      checkout: session({
        tax: { status: 'requires_billing_address' },
        total: { subtotal: amount(1500), discount: amount(0), taxExclusive: amount(0), total: amount(1500) },
        recurring: { dueNext: { total: amount(1500) }, trial: null },
        canConfirm: false,
      }),
    };
    renderForm();
    expect(screen.getByText('после ввода страны')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Оплатить 15,00 €/ })).toBeDisabled();
  });

  it('confirms the payment and shows the card error if it fails', async () => {
    const checkout = session({
      confirm: vi
        .fn()
        .mockResolvedValue({ type: 'error', error: { message: 'Карта отклонена', code: 'card_declined' } }),
    });
    stripe.state = { type: 'success', checkout };
    renderForm();
    await userEvent.click(screen.getByRole('button', { name: /Начать пробный период/ }));
    expect(checkout.confirm).toHaveBeenCalled();
    expect(await screen.findByText('Карта отклонена')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Начать пробный период/ })).toBeEnabled();
  });

  it('applies a promotion code and explains a wrong one', async () => {
    const checkout = session({
      applyPromotionCode: vi
        .fn()
        .mockResolvedValue({ type: 'error', error: { message: 'Такого промокода нет' } }),
    });
    stripe.state = { type: 'success', checkout };
    renderForm();
    await userEvent.click(screen.getByRole('button', { name: 'Есть промокод?' }));
    await userEvent.type(screen.getByLabelText('Промокод'), 'winter');
    await userEvent.click(screen.getByRole('button', { name: 'Применить' }));
    expect(checkout.applyPromotionCode).toHaveBeenCalledWith('WINTER');
    expect(await screen.findByText('Такого промокода нет')).toBeInTheDocument();
  });

  it('shows an applied code with the discount and lets remove it', async () => {
    const checkout = session({
      discountAmounts: [{ promotionCode: 'WINTER', ...amount(100), displayName: 'Зима' }],
      total: { subtotal: amount(250), discount: amount(100), taxExclusive: amount(32), total: amount(182) },
    });
    stripe.state = { type: 'success', checkout };
    renderForm();
    expect(screen.getByText('Промокод WINTER применён')).toBeInTheDocument();
    expect(screen.getByText('−1,00 €')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Убрать промокод' }));
    await waitFor(() => expect(checkout.removePromotionCode).toHaveBeenCalled());
  });

  it('asks for a VAT id only from those who buy as a company', async () => {
    renderForm();
    expect(screen.queryByText('vat fields')).not.toBeInTheDocument();
    await userEvent.click(screen.getByText('Покупаю как компания — указать VAT ID'));
    expect(screen.getByText('vat fields')).toBeInTheDocument();
  });

  it('shows Stripe loading and errors', () => {
    stripe.state = { type: 'error', error: { message: 'Stripe недоступен' } };
    renderForm();
    expect(screen.getByText('Stripe недоступен')).toBeInTheDocument();
  });
});

describe('Stripe look', () => {
  it('turns theme colours into rgba with alpha', () => {
    expect(withAlpha('#3b5bdb', 0.2)).toBe('rgba(59, 91, 219, 0.2)');
    expect(withAlpha('rgb(1, 2, 3)', 0.5)).toBe('rgba(1, 2, 3, 0.5)');
  });

  it('serves our Geist font to Stripe frames from the app origin', () => {
    const fonts = stripeFonts('https://app.test');
    expect(fonts).toHaveLength(4);
    expect(fonts[0]).toMatchObject({
      family: 'Geist',
      src: 'url(https://app.test/fonts/geist-latin-wght-normal.woff2)',
    });
  });
});

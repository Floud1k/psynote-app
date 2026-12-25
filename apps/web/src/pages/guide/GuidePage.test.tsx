import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '@/shared/auth/AuthContext';
import { setLanguage } from '@/shared/i18n';
import { GuidePage } from './GuidePage';

const guest: AuthContextValue = {
  status: 'anonymous',
  user: null,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  setSession: vi.fn(),
  reloadUser: vi.fn(),
  impersonate: vi.fn(),
  stopImpersonation: vi.fn(),
};

function renderGuide() {
  render(
    <AuthContext.Provider value={guest}>
      <MemoryRouter>
        <GuidePage />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('GuidePage', () => {
  afterEach(async () => {
    await act(() => setLanguage('ru', { instant: true }));
  });

  it('shows the Polish guide with the law, the CTA tagged for attribution and the source', async () => {
    await act(() => setLanguage('pl', { instant: true }));
    renderGuide();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Dokumentacja psychologiczna');
    expect(screen.getByRole('heading', { name: 'Co musi zawierać dokumentacja' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Załóż konto/ })).toHaveAttribute(
      'href',
      '/register?lang=pl&utm_source=guide&utm_medium=organic&utm_campaign=dokumentacja_pl',
    );
    expect(screen.getByRole('link', { name: /Dziennik Ustaw/ })).toHaveAttribute(
      'href',
      'https://dziennikustaw.gov.pl/D2026000018701.pdf',
    );
    expect(document.documentElement.lang).toBe('pl');
  });

  it('has a Ukrainian version that speaks of diploma recognition', async () => {
    await act(() => setLanguage('uk', { instant: true }));
    renderGuide();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Документація психолога');
    expect(screen.getByText(/нострифікації/)).toBeInTheDocument();
  });
});

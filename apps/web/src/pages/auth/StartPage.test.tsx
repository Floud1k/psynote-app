import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';
import { StartPage } from './StartPage';

function Register() {
  const { search } = useLocation();
  return <p>ordinary sign-up {search}</p>;
}

describe('StartPage (old invitation links)', () => {
  it('is the ordinary sign-up and keeps the UTM tags and the language of the link', () => {
    render(
      <MemoryRouter initialEntries={['/start?utm_source=telegram&lang=uk']}>
        <Routes>
          <Route path="/start" element={<StartPage />} />
          <Route path="/register" element={<Register />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('ordinary sign-up ?utm_source=telegram&lang=uk')).toBeInTheDocument();
  });
});

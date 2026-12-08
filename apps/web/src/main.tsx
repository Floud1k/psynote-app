// i18n first: modules below translate strings while they load.
import '@/shared/i18n';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@/shared/auth/session';
import { initTheme } from '@/shared/theme/theme';
import { App } from '@/app/App';
import './styles.css';

initTheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

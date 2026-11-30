import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppProviders } from '../app/AppProviders';
import '../styles/global.css';
import { EmbedApp } from './EmbedApp';

/**
 * Entry of the embeddable widget (embed.html?code=JT-1004&lang=vi), loaded in an iframe by
 * public/widget.js. A separate Vite entry, so it ships only what the card needs: no map, no
 * forms, no router.
 */
// The widget lives inside a client's page, so it does not guess: light unless the host asks
// for data-theme="dark" or "auto" (follow the visitor's system setting).
const requestedTheme = new URLSearchParams(window.location.search).get('theme');
const systemDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
document.documentElement.dataset.theme =
  requestedTheme === 'dark' || (requestedTheme === 'auto' && systemDark) ? 'dark' : 'light';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProviders>
      <EmbedApp search={window.location.search} />
    </AppProviders>
  </StrictMode>,
);

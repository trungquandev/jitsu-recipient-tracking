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
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProviders>
      <EmbedApp search={window.location.search} />
    </AppProviders>
  </StrictMode>,
);

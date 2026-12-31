import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { registerSW } from 'virtual:pwa-register';
import './i18n';
import './index.css';
import App from './App';
import { SettingsProvider } from './state/settings';
import { checkLocalUpdate, configureLocalUpdater, markLocalUpdateAvailable, observeLocalController } from './lib/localUpdate';

const localReview = document.querySelector('meta[name="blood-gas-local"], meta[name="emergency-local-review"]');
if (!localReview) {
  if (import.meta.env.VITE_INDIVIDUAL_INSTALLATION === '1') {
    if ('serviceWorker' in navigator) observeLocalController(navigator.serviceWorker);
    const update = registerSW({
      immediate: true,
      onNeedRefresh: markLocalUpdateAvailable,
      // Suppress the plugin's automatic reload. The native event below the plugin
      // layer also covers tabs that had no controller on first load.
      onNeedReload: () => { /* handled by observeLocalController */ },
      onRegisteredSW(_url, registration) {
        if (!registration) return;
        configureLocalUpdater(update, registration);
        const check = () => { void checkLocalUpdate(registration); };
        window.addEventListener('online', check);
        window.addEventListener('focus', check);
        window.setInterval(check, 30_000);
      },
    });
  } else registerSW({ immediate: true });
}

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <BrowserRouter>
      <SettingsProvider>
        <App />
      </SettingsProvider>
    </BrowserRouter>
  </StrictMode>,
);

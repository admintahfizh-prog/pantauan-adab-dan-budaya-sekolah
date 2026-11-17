import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { F4PrintStandaloneView } from './components/F4PrintStandaloneView';
import './index.css';

// Suppress benign cross-origin "Script error.", ResizeObserver loop, and environment WebSocket errors
if (typeof window !== 'undefined') {
  const isBenignError = (err: any, msg?: string) => {
    const str = ((err && (err.message || err.stack)) || msg || String(err || '')).toLowerCase();
    return (
      str === 'script error.' ||
      str === 'script error' ||
      str.includes('resizeobserver loop') ||
      str.includes('websocket') ||
      str.includes('@vite/client') ||
      str.includes('closed without opened') ||
      str.includes('vite:ws')
    );
  };

  window.addEventListener(
    'error',
    (event: ErrorEvent) => {
      if (isBenignError(event.error, event.message)) {
        event.stopImmediatePropagation();
        event.preventDefault();
      }
    },
    true
  );

  window.addEventListener(
    'unhandledrejection',
    (event: PromiseRejectionEvent) => {
      if (isBenignError(event.reason)) {
        event.stopImmediatePropagation();
        event.preventDefault();
      }
    },
    true
  );

  // In development, ensure all service workers are unregistered so they never intercept Vite dev modules or trigger reload loops
  if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
    if (import.meta.env.DEV) {
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => {
          for (const registration of registrations) {
            registration.unregister().catch(() => {});
          }
        })
        .catch(() => {});
    }
  }
}

// In production only: register PWA Service Worker gracefully without aggressive polling
if (import.meta.env.PROD && typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  try {
    import('virtual:pwa-register').then(({ registerSW }) => {
      registerSW({
        immediate: false,
        onNeedRefresh() {
          // Handled gently by AutoUpdateManager banner
        },
      });
    }).catch(() => {});
  } catch {}
}

import { ErrorBoundary } from './components/ErrorBoundary';

const isStandaloneF4PrintMode =
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).has('f4print');

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    {isStandaloneF4PrintMode ? <F4PrintStandaloneView /> : <App />}
  </ErrorBoundary>
);

import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);

// Register Service Worker in production with relative scope so it stays scoped to
// /SightLine/ on GitHub Pages and refreshes automatically when new versions deploy.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let refreshing = false;

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || refreshing) return;
      refreshing = true;
      window.location.reload();
    });

    navigator.serviceWorker
      .register('./sw.js', { scope: './' })
      .then((registration) => {
        const promptUpdateCheck = () => {
          if (navigator.onLine) {
            registration.update().catch(() => {
              // Ignore transient network errors while offline
            });
          }
        };

        // Check for updated versions whenever the app returns to foreground or reconnects
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') promptUpdateCheck();
        });
        window.addEventListener('online', promptUpdateCheck);
      })
      .catch(() => {
        // Safe fallback if browser blocks Service Workers (e.g., private iframe preview)
      });
  });
}

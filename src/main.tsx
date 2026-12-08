import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register offline-first Workbox service worker silently
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  try {
    registerSW({ immediate: true });
  } catch {
    // Graceful no-op in restricted iframe/non-SW contexts
  }
}

createRoot(document.getElementById('root')!).render(<App />);

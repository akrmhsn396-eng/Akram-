import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { isNativeApp } from './services/apiClient';

createRoot(document.getElementById('root')!).render(<App />);

if (typeof window !== 'undefined' && 'serviceWorker' in navigator && !isNativeApp()) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then(reg => {
        reg.update().catch(() => undefined);
      })
      .catch(() => {
        // Service worker registration skipped if unsupported in current preview sandbox
      });
  });
}

import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register PWA service worker for offline app shell & asset caching
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onRegisterError() {
      // Fail gracefully in restricted iframe contexts
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);

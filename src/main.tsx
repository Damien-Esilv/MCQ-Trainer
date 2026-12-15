import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'katex/dist/katex.min.css';
import './styles/tokens.css';
import './styles/themes.css';
import './styles/global.css';
import './styles/components.css';
import './styles/questions-and-rich.css';
import './styles/config-and-insights.css';
import { App } from './App';

// Mécanisme de heartbeat léger pour arrêter le micro-serveur local à la fermeture du dernier onglet
if (import.meta.env.PROD && typeof window !== 'undefined') {
  try {
    const source = new EventSource('/__qcm_events');
    const notifyClose = () => {
      source.close();
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/__qcm_bye');
      }
    };
    window.addEventListener('beforeunload', notifyClose);
    window.addEventListener('pagehide', notifyClose);
  } catch {
    // Ignore si hébergé hors du micro-serveur local
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

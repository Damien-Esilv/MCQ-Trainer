import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'katex/dist/katex.min.css';
import './styles/tokens.css';
import './styles/themes.css';
import './styles/global.css';
import './styles/components.css';
import './styles/questions-and-rich.css';
import './styles/config-and-insights.css';
import './styles/enhancements.css';
import { App } from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

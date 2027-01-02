import { initTheme } from '@hopeui/tokens';
import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.js';
import './styles.css';

initTheme({ defaultTheme: 'dark', defaultAccent: 'crimson' });

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}

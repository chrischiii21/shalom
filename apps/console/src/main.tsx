import { createRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';
import { Output } from './Output';
import { applyConsoleTheme, ConsoleThemeProvider, getInitialConsoleTheme } from './theme';

const isOutput = location.hash === '#output';
if (!isOutput) {
  applyConsoleTheme(getInitialConsoleTheme());
}

createRoot(document.getElementById('root')!).render(
  isOutput ? (
    <Output />
  ) : (
    <ConsoleThemeProvider>
      <App />
    </ConsoleThemeProvider>
  ),
);

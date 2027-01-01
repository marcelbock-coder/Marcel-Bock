import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow/latin-ext-400.css';
import '@fontsource/oswald/latin-500.css';
import '@fontsource/oswald/latin-600.css';
import '@fontsource/oswald/latin-ext-500.css';
import './styles.css';

declare const zwError: (message: string) => void;

createRoot(document.getElementById('root')!, { onUncaughtError: (error) => zwError(String(error)) }).render(<App />);

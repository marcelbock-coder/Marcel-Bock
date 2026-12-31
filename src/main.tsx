import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import './styles.css';

declare const zwError: (message: string) => void;

createRoot(document.getElementById('root')!, { onUncaughtError: (error) => zwError(String(error)) }).render(<App />);

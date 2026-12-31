import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Alles in einer HTML-Datei: zum Spielen reicht ein Doppelklick.
export default defineConfig({ plugins: [react(), viteSingleFile()] });

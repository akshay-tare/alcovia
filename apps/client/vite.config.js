/**
 * Vite Config — Vite application configuration.
 *
 * Build and development-server behavior is defined here so local, container, and deployed frontend routing stay aligned.
 */

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:3000' } },
});

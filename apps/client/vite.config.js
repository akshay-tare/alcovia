import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const routePages = [
  'progress',
  'mentors',
  'account',
  'parent-onboarding',
  'student-onboarding',
  'study-log',
];
const input = Object.fromEntries([
  ['home', fileURLToPath(new URL('./index.html', import.meta.url))],
  ...routePages.map((route) => [
    route,
    fileURLToPath(new URL(`./${route}/index.html`, import.meta.url)),
  ]),
]);

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:3000' } },
  build: { rollupOptions: { input } },
});

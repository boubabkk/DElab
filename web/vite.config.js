import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base must match the GitHub Pages path: https://boubabkk.github.io/DElab/
export default defineConfig({
  base: process.env.BASE_PATH || '/DElab/',
  plugins: [react()],
  optimizeDeps: { exclude: ['@electric-sql/pglite'] },
  worker: { format: 'es' },
  build: { chunkSizeWarningLimit: 4000 }
});

import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: { outDir: 'dist', chunkSizeWarningLimit: 1200 },
  server: { proxy: { '/ws': { target: 'ws://localhost:8080', ws: true } } },
});

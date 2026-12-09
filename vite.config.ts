import { defineConfig } from 'vite';

// Front em /web (Vite). Em dev, as chamadas /api vao para o servidor Elysia.
export default defineConfig({
  root: 'web',
  build: { outDir: '../dist', emptyOutDir: true },
  server: { port: 5173, proxy: { '/api': `http://127.0.0.1:${process.env.PORT || 3000}` } },
});

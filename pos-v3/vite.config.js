import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 5175,
    strictPort: true,
    proxy: { '/api': 'http://localhost:3001' },
  },
  preview: { port: 4175, strictPort: true },
});

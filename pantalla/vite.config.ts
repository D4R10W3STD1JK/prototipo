import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [preact()],
  // La API del prototipo corre en el puerto 3001 (npm run servidor).
  server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:3001' } },
});

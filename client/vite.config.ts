import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development the client calls /api/... and Vite forwards it to the Express server,
// so the login cookie works without CORS trouble.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://localhost:5000', changeOrigin: true },
      '/uploads': { target: 'http://localhost:5000', changeOrigin: true },
    },
  },
});

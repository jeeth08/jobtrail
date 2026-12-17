import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // During development, the browser calls /api/... on the Vite server (port 5173),
    // and Vite forwards those requests to the Express API (port 5050).
    // Same origin for the browser, so no CORS setup is needed.
    proxy: {
      '/api': 'http://localhost:5050',
    },
  },
  test: {
    environment: 'jsdom', // a simulated browser DOM for component tests
    setupFiles: './src/test/setup.js',
  },
});

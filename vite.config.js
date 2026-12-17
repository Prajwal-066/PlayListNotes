import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      // Allow clean "@/" imports for shadcn-style components and utilities
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    proxy: {
      // Forward "/api" requests to the Spring Boot backend during development so the browser avoids CORS errors
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
});

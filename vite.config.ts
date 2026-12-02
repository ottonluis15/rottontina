import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Configuração do Vite com base relativa para funcionar tanto no Electron quanto no Capacitor e PWA
export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});

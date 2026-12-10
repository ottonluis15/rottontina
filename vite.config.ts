import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';

// Lê a versão diretamente do package.json para manter toda a aplicação sincronizada
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8'));

export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'rottontina-precache',
      apply: 'build',
      generateBundle(_, bundle) {
        // Inclui também as telas abertas pela primeira vez por um resultado offline.
        const assets = Object.keys(bundle).filter(file => /\.(js|css)$/.test(file));
        this.emitFile({ type: 'asset', fileName: 'precache-assets.js',
          source: 'self.rottontinaAssets = ' + JSON.stringify(assets) + ';' });
      },
    },
  ],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  server: {
    port: 5173,
    strictPort: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom'],
          'vendor-icons': ['lucide-react'],
          'vendor-storage': ['idb', 'fflate'],
        },
      },
    },
  },
});

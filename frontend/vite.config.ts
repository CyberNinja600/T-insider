import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';

// The launcher config is the single place the app version is defined
const launcherConfig = readFileSync(new URL('../splash/launcher.config.properties', import.meta.url), 'utf8');
const appVersion = launcherConfig.match(/^version=(.+)$/m)?.[1].trim() ?? '';

export default defineConfig({
  plugins: [react()],
  define: { __APP_VERSION__: JSON.stringify(appVersion) },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8765',
        changeOrigin: true,
      },
      '/ws': {
        target: 'ws://localhost:8765',
        ws: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});

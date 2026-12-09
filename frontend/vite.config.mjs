import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const frontendRoot = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  const backendEnv = loadEnv(mode, path.resolve(frontendRoot, '..', 'backend'), '');
  const apiPort = backendEnv.PORT || '3001';

  return {
    root: frontendRoot,
    plugins: [react(), tailwindcss()],
    base: '/',
    build: {
      outDir: path.resolve(frontendRoot, 'dist'),
      emptyOutDir: true
    },
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': {
          target: `http://localhost:${apiPort}`,
          changeOrigin: true
        }
      }
    }
  };
});

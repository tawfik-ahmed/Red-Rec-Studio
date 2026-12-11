import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const frontendRoot = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  const backendEnv = loadEnv(mode, path.resolve(frontendRoot, '..', 'backend'), '');
  const apiPort = backendEnv.PORT || '3001';

  return {
    root: frontendRoot,
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: 'auto',
        manifest: {
          name: 'RedRec Studios — Agency OS',
          short_name: 'RedRec',
          description: 'RedRec Studios agency workspace',
          start_url: '/dashboard',
          scope: '/',
          display: 'standalone',
          orientation: 'portrait-primary',
          background_color: '#000000',
          theme_color: '#EF0606',
          icons: [
            {
              src: '/assets/icon-192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any maskable'
            },
            {
              src: '/assets/icon.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any maskable'
            }
          ]
        },
        workbox: {
          importScripts: ['/push.js'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//],
          globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}']
        },
        devOptions: {
          enabled: true,
          type: 'classic'
        }
      })
    ],
    base: '/',
    build: {
      outDir: path.resolve(frontendRoot, 'dist'),
      emptyOutDir: true
    },
    server: {
      host: '0.0.0.0',
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': {
          target: `http://localhost:${apiPort}`,
          changeOrigin: false
        },
        '/socket.io': {
          target: `http://localhost:${apiPort}`,
          changeOrigin: false,
          ws: true
        }
      }
    }
  };
});

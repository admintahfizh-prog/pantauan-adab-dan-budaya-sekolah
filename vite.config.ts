import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'serve-dist-zip',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            const urlPath = req.url?.split('?')[0];
            if (urlPath === '/dist.zip' || urlPath === '/api/download-dist') {
              const zipPath = path.resolve(process.cwd(), 'public/dist.zip');
              if (fs.existsSync(zipPath)) {
                const stat = fs.statSync(zipPath);
                res.writeHead(200, {
                  'Content-Type': 'application/zip',
                  'Content-Disposition': 'attachment; filename="dist.zip"',
                  'Content-Length': stat.size,
                  'Access-Control-Allow-Origin': '*',
                  'Cache-Control': 'no-cache',
                });
                if (req.method === 'HEAD') {
                  res.end();
                  return;
                }
                fs.createReadStream(zipPath).pipe(res);
                return;
              }
            }
            if (urlPath === '/dist.tar.gz' || urlPath === '/api/download-tar') {
              const tarPath = path.resolve(process.cwd(), 'public/dist.tar.gz');
              if (fs.existsSync(tarPath)) {
                const stat = fs.statSync(tarPath);
                res.writeHead(200, {
                  'Content-Type': 'application/gzip',
                  'Content-Disposition': 'attachment; filename="dist.tar.gz"',
                  'Content-Length': stat.size,
                  'Access-Control-Allow-Origin': '*',
                  'Cache-Control': 'no-cache',
                });
                if (req.method === 'HEAD') {
                  res.end();
                  return;
                }
                fs.createReadStream(tarPath).pipe(res);
                return;
              }
            }
            if (urlPath === '/version.json') {
              const versionFilePath = path.resolve(process.cwd(), 'public/version.json');
              if (fs.existsSync(versionFilePath)) {
                const versionData = fs.readFileSync(versionFilePath, 'utf-8');
                res.writeHead(200, {
                  'Content-Type': 'application/json',
                  'Cache-Control': 'no-cache, no-store, must-revalidate',
                  'Pragma': 'no-cache',
                  'Expires': '0',
                });
                res.end(versionData);
                return;
              }
              res.writeHead(200, {
                'Content-Type': 'application/json',
              });
              res.end(JSON.stringify({ version: '2.5.1', buildTime: '2026-10-31T15:00:00Z' }));
              return;
            }
            if (urlPath === '/api.php') {
              res.writeHead(200, {
                'Content-Type': 'application/json; charset=UTF-8',
                'Cache-Control': 'no-cache, no-store, must-revalidate',
              });
              res.end(
                JSON.stringify({
                  success: false,
                  phpNotActive: true,
                  runtime: 'vite-node-preview',
                  error:
                    'Server preview ini menggunakan Node.js (PHP MySQL aktif otomatis setelah diunggah ke Hostinger bersama api.php).',
                })
              );
              return;
            }
            next();
          });
        },
      },
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png'],
        manifest: {
          id: '/',
          name: 'Pantau Adab & Ibadah Al Azhar 21',
          short_name: 'AdabAlAzhar',
          description: 'Aplikasi pantauan adab, checklist ibadah harian real-time, ujian praktik sholat & dzikir, dan raport adab SMP Islam Al Azhar 21 Sukoharjo.',
          theme_color: '#059669',
          background_color: '#f8fafc',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,jpg,woff,woff2}'],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
          type: 'module',
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname || '.', '.'),
      },
      dedupe: ['react', 'react-dom', 'react-is'],
    },
    build: {
      chunkSizeWarningLimit: 4000,
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

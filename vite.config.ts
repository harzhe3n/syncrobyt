import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import express from 'express';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {AppUpdateStore} from './server/appUpdates.ts';
import {createApiRouter} from './server/app.ts';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'syncrobyt-auth-api-middleware',
        apply: 'serve',
        configureServer(server) {
          const apiApp = express();
          const sharedUpdates = new AppUpdateStore();
          apiApp.get('/updates/latest.json', (_req, res) => {
            res.setHeader('Cache-Control', 'no-store');
            res.status(200).json(sharedUpdates.toManifestJson());
          });
          apiApp.use('/api', createApiRouter({appUpdates: sharedUpdates}));
          server.middlewares.use((req, res, next) => {
            if (req.url?.startsWith('/api') || req.url?.startsWith('/updates/latest.json')) {
              apiApp(req as Parameters<typeof apiApp>[0], res as Parameters<typeof apiApp>[1], next);
              return;
            }
            next();
          });
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
      dedupe: ['react', 'react-dom'],
    },
    optimizeDeps: {
      include: ['react', 'react-dom', 'motion/react'],
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

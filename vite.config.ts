import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function devRootRedirect(): Plugin {
  return {
    name: 'dev-root-redirect',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if ((req as { url?: string }).url === '/' || (req as { url?: string }).url === '') {
          (res as { statusCode: number; setHeader: (k: string, v: string) => void; end: () => void }).statusCode = 302;
          (res as { statusCode: number; setHeader: (k: string, v: string) => void; end: () => void }).setHeader('Location', '/dashboard.html');
          (res as { statusCode: number; setHeader: (k: string, v: string) => void; end: () => void }).end();
          return;
        }
        next();
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        if ((req as { url?: string }).url === '/' || (req as { url?: string }).url === '') {
          (res as { statusCode: number; setHeader: (k: string, v: string) => void; end: () => void }).statusCode = 302;
          (res as { statusCode: number; setHeader: (k: string, v: string) => void; end: () => void }).setHeader('Location', '/dashboard.html');
          (res as { statusCode: number; setHeader: (k: string, v: string) => void; end: () => void }).end();
          return;
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), devRootRedirect()],
  base: './',
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    rollupOptions: {
      input: {
        dashboard: path.resolve(__dirname, 'dashboard.html'),
        popup: path.resolve(__dirname, 'popup.html'),
        sandbox: path.resolve(__dirname, 'sandbox.html'),
        background: path.resolve(__dirname, 'src/background/index.ts'),
      },
      output: {
        entryFileNames: (chunkInfo) => {
          if (chunkInfo.name === 'background') return 'background.js';
          return 'assets/[name]-[hash].js';
        },
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash].[ext]',
      },
    },
  },
});

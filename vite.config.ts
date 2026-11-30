/// <reference types="vitest/config" />
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The mock API runs as a separate Node process (see mock-server/). In development the
// frontend talks to it through this proxy, so the browser only ever sees the configured
// VITE_API_BASE_URL ("/api" by default). Pointing at the real backend is a config change.
const MOCK_API_TARGET = process.env.MOCK_API_TARGET ?? 'http://localhost:8787';

// Run every test in a non-UTC zone so code that accidentally depends on the machine's
// local time zone fails loudly instead of passing by luck on a UTC CI runner.
process.env.TZ = 'America/Los_Angeles';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: MOCK_API_TARGET,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
  preview: {
    port: 4173,
    strictPort: true,
    proxy: {
      '/api': {
        target: MOCK_API_TARGET,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
  build: {
    target: 'es2022',
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        embed: resolve(import.meta.dirname, 'embed.html'),
      },
    },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'app',
          environment: 'jsdom',
          include: ['src/**/*.test.{ts,tsx}'],
          setupFiles: ['./src/test/setup.ts'],
          // CSS is stubbed out by default; global.css is read (?raw) to check its token defaults.
          css: { include: [/styles\/global\.css/] },
        },
      },
      {
        extends: true,
        test: {
          name: 'mock-server',
          environment: 'node',
          include: ['mock-server/**/*.test.ts'],
        },
      },
    ],
  },
});

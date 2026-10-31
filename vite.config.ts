/// <reference types="vitest/config" />
import { cpSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/**
 * Copies the data files pdf.js fetches at runtime (CMaps, standard fonts, WASM decoders, ICC
 * profiles) into public/ so they are served from our own origin instead of a CDN.
 */
function pdfjsAssets(): Plugin {
  const from = fileURLToPath(new URL('./node_modules/pdfjs-dist/', import.meta.url));
  const to = fileURLToPath(new URL('./public/pdfjs/', import.meta.url));
  return {
    name: 'pdfjs-assets',
    buildStart() {
      for (const dir of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) {
        cpSync(`${from}${dir}`, `${to}${dir}`, {
          recursive: true,
          // QuickJS only powers PDF scripting, which this app never enables.
          filter: (source) => !source.includes('quickjs'),
        });
      }
    },
  };
}

export default defineConfig({
  plugins: [pdfjsAssets(), react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['./src/test/setup.ts'],
    passWithNoTests: true,
    restoreMocks: true,
  },
});

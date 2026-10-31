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

/**
 * Production Content Security Policy (PRD §7). `connect-src 'self'` is the privacy backstop: even
 * a bug cannot send document data to another origin. `frame-ancestors` only works as an HTTP
 * header, so the host has to set it.
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self'",
  // data: lets converted Word pages be drawn from an SVG; it never touches the network.
  "img-src 'self' blob: data:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

/** Build only: the dev server relies on inline scripts for hot reload. */
function contentSecurityPolicy(): Plugin {
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY },
        injectTo: 'head-prepend',
      },
    ],
  };
}

export default defineConfig({
  plugins: [pdfjsAssets(), contentSecurityPolicy(), react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    // The large chunks are pdf.js and the pdf-lib export worker, both loaded only when needed.
    // The initial bundle budget (300 KB gzip, PRD §7) is checked separately.
    chunkSizeWarningLimit: 700,
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['./src/test/setup.ts'],
    passWithNoTests: true,
    restoreMocks: true,
  },
});

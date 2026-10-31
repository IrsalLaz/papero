import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const PERFORMANCE = /performance\.spec\.ts/;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] }, testIgnore: PERFORMANCE },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testIgnore: PERFORMANCE },
    // Timings run last and alone, so other tests do not compete for the CPU.
    {
      name: 'performance',
      use: { ...devices['Desktop Chrome'] },
      testMatch: PERFORMANCE,
      dependencies: ['desktop', 'mobile'],
      fullyParallel: false,
    },
  ],
  // Test the production build: it is what users get, including its Content Security Policy.
  webServer: {
    command: `vite build && vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});

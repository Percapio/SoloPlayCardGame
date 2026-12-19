import { defineConfig, devices } from '@playwright/test';

const ORIGIN = 'http://localhost:4173';
const BOARD = { width: 1440, height: 810 };

export default defineConfig({
  testDir: 'browser-tests',
  testMatch: '*.pw.ts',
  fullyParallel: true,
  forbidOnly: true,
  retries: 0,
  reporter: 'list',
  webServer: {
    command: 'npx vite preview --port 4173 --strictPort',
    url: ORIGIN,
    reuseExistingServer: false,
  },
  use: { baseURL: ORIGIN, viewport: BOARD },
  projects: [
    { name: 'edge', use: { channel: 'msedge' } },
    { name: 'chrome', use: { channel: 'chrome' } },
    { name: 'firefox', use: { browserName: 'firefox' } },
    { name: 'webkit', use: { ...devices['Desktop Safari'], viewport: BOARD, deviceScaleFactor: 1 } },
  ],
});

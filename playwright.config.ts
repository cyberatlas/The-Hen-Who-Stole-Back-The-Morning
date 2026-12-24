import { defineConfig } from '@playwright/test';

const PORT = 4173;

export default defineConfig({
  testDir: 'tests/browser',
  // Some test machines draw less than one frame a second.
  timeout: 150_000,
  // Every test opens its own page, so GitHub can deal them out one by one, not file by file.
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    viewport: { width: 1180, height: 820 }, // iPad, landscape
    launchOptions: {
      executablePath: process.env.CHROME_PATH,
      // Test machines have no graphics card, so Chrome draws in software.
      args: ['--enable-unsafe-swiftshader'],
    },
  },
  webServer: {
    command: `npm run preview -- --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: false,
  },
});

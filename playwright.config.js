const { defineConfig, devices } = require('@playwright/test');

// Added to the browser's name so the site's bot protection can allow this tester.
const TAG = ' ModularClosetsSiteTester/1.0';
const desktop = devices['Desktop Chrome'];
const mobile = devices['Pixel 7'];
const launchOptions = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {};

module.exports = defineConfig({
  testDir: './tests',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  workers: 1, // one visit at a time, to go easy on the site
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }], ['./summary-reporter.js']],
  use: {
    baseURL: process.env.SITE_URL || 'https://www.modularclosets.com',
    locale: 'en-US',
    timezoneId: 'America/New_York',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    navigationTimeout: 45_000,
    actionTimeout: 15_000,
    launchOptions,
  },
  projects: [
    { name: 'desktop', use: { ...desktop, userAgent: desktop.userAgent + TAG } },
    // Mobile runs only the page-load tests.
    { name: 'mobile', grep: /@mobile/, use: { ...mobile, userAgent: mobile.userAgent + TAG } },
  ],
});

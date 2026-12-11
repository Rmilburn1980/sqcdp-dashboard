// Browser tests for the static pages. Run with: npm test
// In CI the tests run in Chromium, Firefox and WebKit. Locally they run in Chromium only, unless
// BROWSERS lists others, such as BROWSERS=chromium,firefox (each needs `npx playwright install`).
const { defineConfig } = require('@playwright/test');

const browsers = (process.env.BROWSERS || (process.env.CI ? 'chromium,firefox,webkit' : 'chromium')).split(',').map((b) => b.trim()).filter(Boolean);

module.exports = defineConfig({
  testDir: 'tests',
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: { trace: 'off' },
  projects: browsers.map((name) => ({ name, use: { browserName: name } })),
});

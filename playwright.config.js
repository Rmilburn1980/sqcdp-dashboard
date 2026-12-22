// Browser tests for the static pages. Run with: npm test
// In CI the tests run in Chromium, Firefox and WebKit, each in its own job. Locally they run in Chromium only, unless
// BROWSERS lists others, such as BROWSERS=chromium,firefox (each needs `npx playwright install`).
const { defineConfig } = require('@playwright/test');

const browsers = (process.env.BROWSERS || (process.env.CI ? 'chromium,firefox,webkit' : 'chromium')).split(',').map((b) => b.trim()).filter(Boolean);

module.exports = defineConfig({
  testDir: 'tests',
  // Tests do not depend on each other, so they are shared out one by one. The CI machine runs nothing else, so it uses every core.
  fullyParallel: true,
  workers: process.env.CI ? '100%' : undefined,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: { trace: 'off' },
  projects: browsers.map((name) => ({ name, use: { browserName: name } })),
});

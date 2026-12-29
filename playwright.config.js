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
  // GitHub's machines vary: the same test has taken 9 seconds on one and 32 on another. The longest tests need more than
  // the usual 30 seconds there. This is only the limit for a whole test: each check inside one still has 5 seconds.
  timeout: process.env.CI ? 90000 : 30000,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: { trace: 'off' },
  projects: browsers.map((name) => ({ name, use: { browserName: name } })),
});

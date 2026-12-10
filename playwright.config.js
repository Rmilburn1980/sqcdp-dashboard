// Browser tests for the static pages. Run with: npm test
const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: 'tests',
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: { browserName: 'chromium', trace: 'off' },
});

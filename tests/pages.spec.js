// Smoke tests for every page: loads cleanly, fits a phone screen, rejects bad
// imports, keeps its links working, and still shows the example's headline
// figures. Pages are opened from disk and outside requests (the portfolio
// theme and fonts) are blocked, so the tests do not depend on the network.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const TOOLS = ['fmea', 'fta', 'red-x', 'bowtie', 'dmaic'];
const EDITABLE = ['board', ...TOOLS];
const PAGES = ['index', ...EDITABLE];
// The example data is dated around late 2026; freeze the clock there so
// "overdue" and "days safe" figures do not drift as real time passes.
const NOW = new Date('2026-12-01T09:00:00Z');

const url = (name) => pathToFileURL(path.join(ROOT, `${name}.html`)).href;

async function open(page, name) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.setFixedTime(NOW);
  await page.route('**/*', (r) => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await page.goto(url(name));
  await page.waitForLoadState('load');
  await page.waitForTimeout(name === 'index' ? 1000 : 200);
  return errors;
}

for (const name of PAGES) {
  test.describe(`${name}.html`, () => {
    for (const width of [1280, 390]) {
      test(`loads without errors and fits ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        const errors = await open(page, name);
        expect(errors).toEqual([]);
        await expect(page.locator('h1')).toHaveCount(1);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow).toBeLessThanOrEqual(0);
      });
    }

    test('local links point at pages and anchors that exist', async ({ page }) => {
      await open(page, name);
      const hrefs = await page.$$eval('a[href]', (as) => as.map((a) => a.getAttribute('href')));
      const local = [...new Set(hrefs.filter((h) => !/^(https?:|mailto:|javascript:)/.test(h) && h !== '#'))];
      for (const href of local) {
        const [file, hash] = href.split('#');
        const target = file || `${name}.html`;
        expect(fs.existsSync(path.join(ROOT, target)), `${href} on ${name}.html`).toBe(true);
        if (hash && target.endsWith('.html')) {
          const html = fs.readFileSync(path.join(ROOT, target), 'utf8');
          // Ids can also be set by script, so accept either the markup or the live page.
          const inMarkup = html.includes(`id="${hash}"`) || html.includes(`id: "${hash}"`);
          expect(inMarkup, `#${hash} in ${target} (linked from ${name}.html)`).toBe(true);
        }
      }
    });
  });
}

for (const name of EDITABLE) {
  test.describe(`${name}.html data`, () => {
    for (const [label, body] of [
      ['not JSON', 'not json'],
      ['JSON of the wrong shape', '{"foo": 1}'],
    ]) {
      test(`rejects an import that is ${label}`, async ({ page }) => {
        const errors = await open(page, name);
        const before = await page.evaluate(() => JSON.stringify(Object.entries(localStorage)));
        await page.locator('input[type=file]').first().setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from(body) });
        await expect(page.getByText(/nothing was changed/)).toBeVisible();
        const after = await page.evaluate(() => JSON.stringify(Object.entries(localStorage)));
        expect(after).toBe(before);
        expect(errors).toEqual([]);
      });
    }

    test('still loads when the browser blocks storage', async ({ page }) => {
      await page.addInitScript(() => {
        Object.defineProperty(window, 'localStorage', { get() { throw new Error('storage blocked'); } });
      });
      const errors = await open(page, name);
      expect(errors).toEqual([]);
      await expect(page.locator('h1')).toHaveCount(1);
    });

    test('dialog Cancel and Close skip form validation', async ({ page }) => {
      await open(page, name);
      // The first primary button opens an edit dialog; its Cancel button is added then.
      await page.locator('button.btn.primary').first().click();
      await expect(page.locator('dialog[open]')).toHaveCount(1);
      await expect(page.locator('dialog[open] button', { hasText: /^Cancel$/ })).toHaveCount(1);
      const missing = await page.$$eval('dialog button', (bs) =>
        bs.filter((b) => /^(Cancel|Close)$/.test(b.textContent.trim()) && !b.hasAttribute('formnovalidate')).map((b) => b.outerHTML));
      expect(missing).toEqual([]);
    });
  });
}

test.describe('Related tools', () => {
  for (const name of ['board', ...TOOLS]) {
    test(`${name}.html links to every other tool page`, async ({ page }) => {
      await open(page, name);
      const hrefs = await page.$$eval('nav.related a[href]', (as) => as.map((a) => a.getAttribute('href').split('#')[0]));
      const expected = [...TOOLS, ...(name === 'board' ? [] : ['board'])].filter((t) => t !== name).map((t) => `${t}.html`);
      for (const h of expected) expect(hrefs, `${name}.html should link to ${h}`).toContain(h);
    });
  }

  test('index.html links to the board and every tool page', async ({ page }) => {
    await open(page, 'index');
    const hrefs = await page.$$eval('a[href]', (as) => as.map((a) => a.getAttribute('href')));
    for (const t of ['board', ...TOOLS]) expect(hrefs).toContain(`${t}.html`);
  });
});

// The example data's headline figures. A change here means a calculation or
// the example data changed: check it was meant, then update the expectation.
const HEADLINES = {
  fmea: ['Highest RPN', '315', '315 → 72', '77% lower'],
  fta: ['2.7 × 10⁻⁴', 'about 1 in 3,694', 'B3 + B5 + B6, 54% of the total'],
  'red-x': ['Part to part', '79% of the total average range', 'End count 12, 99% confidence'],
  bowtie: ['3 of 4 threats', '2 of 3 consequences'],
  dmaic: ['4.70% → 1.43%', '70% lower than the baseline mean', 'p < 0.001'],
};

for (const [name, texts] of Object.entries(HEADLINES)) {
  test(`${name}.html shows the example's headline figures`, async ({ page }) => {
    await open(page, name);
    const summary = page.locator('.summary').first();
    for (const t of texts) await expect(summary).toContainText(t, { ignoreCase: true });
  });
}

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

test.describe('fmea.html Action Priority', () => {
  test('matches the AIAG and VDA PFMEA table at its corners and edges', async ({ page }) => {
    await open(page, 'fmea');
    const cases = [
      [10, 10, 10, 'H'], [9, 4, 1, 'M'], [9, 2, 7, 'H'], [9, 2, 6, 'M'], [9, 3, 4, 'L'], [10, 1, 10, 'L'],
      [8, 6, 1, 'M'], [7, 4, 7, 'H'], [7, 4, 6, 'M'], [8, 3, 7, 'M'], [8, 2, 4, 'L'],
      [6, 8, 5, 'H'], [6, 8, 4, 'M'], [5, 6, 7, 'M'], [4, 6, 1, 'L'], [6, 4, 7, 'M'], [6, 5, 6, 'L'],
      [3, 8, 5, 'M'], [2, 9, 4, 'L'], [3, 7, 10, 'L'], [1, 10, 10, 'L'],
    ];
    // ap() lives inside the page's closure, so check it through the editor's live text.
    await page.locator('#btnAdd').click();
    const dlg = page.locator('dialog[open]');
    for (const [s, o, d, want] of cases) {
      // The first three selects are severity, occurrence and detection now.
      const sel = dlg.locator('select');
      await sel.nth(0).selectOption(String(s));
      await sel.nth(1).selectOption(String(o));
      await sel.nth(2).selectOption(String(d));
      const name = { H: 'High', M: 'Medium', L: 'Low' }[want];
      await expect(dlg.locator('[role=status]'), `S${s} O${o} D${d}`).toContainText(`Action Priority ${name}`);
    }
  });

  test('switching to Action Priority flags only High rows', async ({ page }) => {
    await open(page, 'fmea');
    await page.locator('#btnMeta').click();
    await page.locator('dialog[open]').getByLabel('Flag rows for action by').selectOption('ap');
    await page.locator('dialog[open] button.primary').click();
    const summary = page.locator('.summary').first();
    await expect(summary).toContainText('Action Priority High');
    await expect(summary).toContainText('2 · 2 · 3');
    await page.getByLabel('Only rows that need action').check();
    await expect(page.locator('#tFmea tbody tr')).toHaveCount(2);
  });
});

test.describe('dmaic.html capability', () => {
  test('works out Cp, Cpk, Pp, Ppk and parts out of specification for the example', async ({ page }) => {
    await open(page, 'dmaic');
    const rows = await page.$$eval('#tCap tbody tr', (trs) => Object.fromEntries(trs.map((tr) => [tr.querySelector('th').textContent, [...tr.querySelectorAll('td')].map((td) => td.textContent)])));
    // Checked against an independent calculation (average range / d2 for subgroups of 5).
    expect(rows['Cp (potential, within)']).toEqual(['1.05', '1.66']);
    expect(rows['Cpk (within)']).toEqual(['1.00', '1.53']);
    expect(rows['Pp (potential, overall)']).toEqual(['1.03', '1.45']);
    expect(rows['Ppk (overall)']).toEqual(['0.98', '1.33']);
    expect(rows['Expected out of specification']).toEqual(['2,241 ppm', '34 ppm']);
    await expect(page.locator('#capVerdict')).toContainText('Capable: Cpk meets the 1.33 target');
    await expect(page.locator('#grr')).toContainText('Acceptable');
  });

  test('applies the gauge R&R guidelines and rejects limits the wrong way round', async ({ page }) => {
    await open(page, 'dmaic');
    const dlg = page.locator('dialog[open]');
    for (const [pct, ndc, want] of [['35', '7', 'Not acceptable'], ['20', '7', 'May be acceptable'], ['8', '3', 'fewer than 5 distinct categories']]) {
      await page.locator('#btnCap').click();
      await dlg.getByLabel('%GRR (% of tolerance)').fill(pct);
      await dlg.getByLabel('Number of distinct categories').fill(ndc);
      await dlg.locator('button.primary').click();
      await expect(page.locator('#grr')).toContainText(want);
    }
    await page.locator('#btnCap').click();
    await dlg.getByLabel('Lower specification limit (LSL)').fill('12.2');
    await dlg.locator('button.primary').click();
    await expect(dlg).toHaveCount(1);
  });
});

test.describe('red-x.html Isoplot', () => {
  test('works out the parts-to-measurement ratio for the example', async ({ page }) => {
    await open(page, 'red-x');
    const rows = await page.$$eval('#tIso tbody tr', (trs) => trs.map((tr) => tr.lastElementChild.textContent));
    // Checked by hand: rotate each pair 45 degrees, range along the line / range across it.
    expect(rows).toEqual(['30', '0.148 mm', '0.013 mm', '11.0']);
    await expect(page.locator('#isoVerdict')).toContainText('The measurement can be trusted for the search');
  });

  test('flags a noisy gauge and refuses a line without two numbers', async ({ page }) => {
    await open(page, 'red-x');
    const dlg = page.locator('dialog[open]');
    await page.locator('#btnIso').click();
    const box = dlg.locator('textarea');
    await box.fill('10.0, 10.3\n10.1, 9.8\n10.2, 10.5\n10.3, 10.0');
    await dlg.locator('button.primary').click();
    await expect(page.locator('#isoVerdict')).toContainText('The measurement spread is too large');
    await page.locator('#btnIso').click();
    await box.fill('10.0, 10.1\n10.2');
    await dlg.locator('button.primary').click();
    await expect(dlg).toHaveCount(1);
  });
});

test.describe('bowtie.html risk matrix', () => {
  test('rates each consequence before barriers and today', async ({ page }) => {
    await open(page, 'bowtie');
    const rows = await page.$$eval('#tRisk tbody tr', (trs) => trs.map((tr) => [...tr.querySelectorAll('.band')].map((b) => b.textContent)));
    expect(rows).toEqual([['High 16', 'Medium 6'], ['Medium 8', 'Medium 6'], ['Medium 8', 'Low 4']]);
    // Each rated pair is placed in the matrix: dashed before barriers, filled today.
    await expect(page.locator('table.rmx .rk.was')).toHaveCount(3);
    await expect(page.locator('table.rmx .rk.now')).toHaveCount(3);
    await expect(page.locator('#tRisk tbody tr').nth(1)).toContainText('not fully effective');
  });

  test('uses the band edges and flags a high residual risk', async ({ page }) => {
    await open(page, 'bowtie');
    const dlg = page.locator('dialog[open]');
    for (const [sev, lik, want] of [['1', '4', 'Low 4'], ['5', '1', 'Medium 5'], ['3', '3', 'Medium 9'], ['5', '2', 'High 10'], ['4', '4', 'High 16'], ['4', '5', 'Very high 20']]) {
      await page.locator('.bt .cons').first().click();
      await page.locator('#inspect').getByRole('button', { name: 'Edit', exact: true }).click();
      await dlg.getByLabel('Severity today').selectOption(sev);
      await dlg.getByLabel('Likelihood today').selectOption(lik);
      await dlg.locator('button.primary').click();
      await expect(page.locator('#tRisk tbody tr').first().locator('.band').nth(1)).toHaveText(want);
    }
    await expect(page.locator('#tRisk tbody tr').first()).toContainText('Reduce the risk further');
  });

  test('keeps older saved data that has no ratings', async ({ page }) => {
    await open(page, 'bowtie');
    // Saved before the ratings existed: a consequence with no sev, lik, rsev or rlik.
    await page.evaluate(() => localStorage.setItem('sqcdp_bowtie_v1', JSON.stringify({
      version: 1, meta: { title: 'Bowtie', topEvent: 'Loss of control' },
      threats: [{ id: 't1', text: 'A threat', barriers: [] }],
      cons: [{ id: 'c1', text: 'A consequence', barriers: [{ id: 'm1', name: 'A barrier', status: 'effective' }] }],
    })));
    await page.reload();
    await expect(page.locator('#tRisk tbody tr').first()).toContainText('Rate the risk today');
    await expect(page.locator('table.rmx .rk')).toHaveCount(0);
  });
});

// Smoke tests for every page: loads cleanly, fits a phone screen, rejects bad
// imports, keeps its links working, and still shows the example's headline
// figures. Pages are served from this folder on a spare port and outside
// requests (the portfolio theme and fonts) are blocked, so the tests do not
// depend on the network.
const { test: base, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const http = require('http');

const ROOT = path.resolve(__dirname, '..');
const TOOLS = ['fmea', 'fta', 'red-x', 'bowtie', 'dmaic', 'moc', '5s', 'iso9001'];
const EDITABLE = ['board', ...TOOLS];
const PAGES = ['index', ...EDITABLE, 'tool-guide', 'tool-demo', 'work-with-me', 'line', 'watermelon', 'handover', 'demand', 'strategy'];
// The example data is dated around late 2026; freeze the clock there so
// "overdue" and "days safe" figures do not drift as real time passes.
const NOW = new Date('2026-12-01T09:00:00Z');

// Served like the live site, not opened as files: between file pages Chromium sometimes gives the
// next page an old copy of storage, however long the write is given to land, so tests failed at random.
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp4': 'video/mp4' };
let site;
const sent = []; // every file the server has sent
const test = base.extend({
  // One small server for each worker, started before its first test.
  website: [async ({}, use) => {
    const server = http.createServer((q, r) => {
      const file = path.join(ROOT, path.normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/\/$/, '/index.html'));
      if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { r.statusCode = 404; r.end(); return; }
      r.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream');
      sent.push(path.basename(file));
      r.end(fs.readFileSync(file));
    });
    await new Promise((done) => server.listen(0, '127.0.0.1', done));
    site = `http://127.0.0.1:${server.address().port}/`;
    await use(site);
    server.closeAllConnections();
    await new Promise((done) => server.close(done));
  }, { scope: 'worker', auto: true }],
});
const url = (name) => `${site}${name}.html`;
const onlySite = (r) => (/^(blob|data):/.test(r.request().url()) || r.request().url().startsWith(site) ? r.continue() : r.abort());

async function open(page, name) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.setFixedTime(NOW);
  await page.route('**/*', onlySite);
  await page.goto(url(name));
  await page.waitForLoadState('load');
  await page.waitForTimeout(name === 'index' ? 1000 : 200);
  return errors;
}

// Puts a value in the page's storage before its script runs, once per tab. Writing it from the
// test and then reloading can lose the write, as the reload may read storage before it lands.
async function seed(page, key, value) {
  await page.addInitScript(([k, v]) => {
    // The mark is kept in storage too: WebKit clears window.name between file pages.
    const mark = '__test_seeded:' + k;
    if (localStorage.getItem(mark)) return;
    localStorage.setItem(k, v);
    localStorage.setItem(mark, '1');
  }, [key, value]);
}

// Waits until a write the page made to storage can be seen from another tab, before moving to the next page.
async function settle(page, key) {
  const want = await page.evaluate((k) => localStorage.getItem(k), key);
  const probe = await page.context().newPage();
  await probe.route('**/*', onlySite);
  await probe.goto(url('fta'));
  await expect.poll(() => probe.evaluate((k) => localStorage.getItem(k), key)).toBe(want);
  await probe.close();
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
        // On failure, name what causes it: the deepest elements whose hiding removes the most width.
        const wide = overflow > 0 ? await page.evaluate(() => {
          const sw = () => document.documentElement.scrollWidth, base = sw();
          const name = (e) => `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).join('.') : ''}`;
          const all = [...document.querySelectorAll('body *')].map((e) => { const d = e.style.display; e.style.display = 'none'; const w = sw(); e.style.display = d; return { e, w }; }).filter((x) => x.w < base);
          const best = Math.min(...all.map((x) => x.w)), top = all.filter((x) => x.w === best).map((x) => x.e);
          return top.filter((e) => !top.some((o) => o !== e && e.contains(o))).slice(0, 6).map(name);
        }) : [];
        expect(overflow, wide.join(', ')).toBeLessThanOrEqual(0);
      });
    }

    test('local links point at pages and anchors that exist', async ({ page }) => {
      await open(page, name);
      const hrefs = await page.$$eval('a[href]', (as) => as.map((a) => a.getAttribute('href')));
      const local = [...new Set(hrefs.filter((h) => !/^(https?:|mailto:|tel:|javascript:)/.test(h) && h !== '#'))];
      for (const href of local) {
        const [file, hash] = href.replace(/\?[^#]*/, '').split('#');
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

test.describe('moc.html', () => {
  test('fills in missing parts of an older backup instead of refusing it', async ({ page }) => {
    const errors = await open(page, 'moc');
    const old = { version: 1, meta: {}, changes: [{ id: 'MOC-001', title: 'Old change', kind: 'permanent' }] };
    await page.locator('#fileImport').setInputFiles({ name: 'old.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(old)) });
    await expect(page.locator('#reg')).toContainText('Old change');
    await expect(page.locator('#reg')).toContainText('Assess the impact and risk');
    expect(errors).toEqual([]);
  });

  test('works out each change\'s stage and what is next', async ({ page }) => {
    await open(page, 'moc');
    const row = (id) => page.locator('#regTable tr', { hasText: id });
    await expect(row('MOC-001')).toContainText('Rejected by Quality on 2 Oct');
    await expect(row('MOC-002')).toContainText('Closed 20 Oct: worked');
    await expect(row('MOC-003')).toContainText('Choose who must approve');
    await expect(row('MOC-004')).toContainText('Approve after the fact by 4 Dec');
    await expect(row('MOC-005')).toContainText('Awaiting approval');
    await expect(row('MOC-006')).toContainText('Train operators on all 3 shifts, overdue since 25 Nov');
    await expect(row('MOC-006').locator('.status.bad')).toHaveCount(1);
    await expect(row('MOC-007')).toContainText('Past its end date (28 Nov)');
    await expect(row('MOC-008')).toContainText('Assess the impact and risk');
    await expect(row('MOC-005').locator('.status.bad')).toHaveCount(0);   // High risk is not red
  });

  test('a change with impacts and risk but no approvals or actions is Assessed, never Approved', async ({ page }) => {
    await open(page, 'moc');
    const impacts = {};
    for (const k of ['safety', 'quality', 'delivery', 'cost', 'people', 'environment', 'customer', 'compliance']) impacts[k] = { a: 'no', note: '' };
    const data = { version: 1, meta: {}, changes: [{ id: 'MOC-001', title: 'Bare change', kind: 'permanent', impacts, risk: 'L', approvals: [], actions: [] }] };
    await page.locator('#fileImport').setInputFiles({ name: 'bare.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
    const row = page.locator('#regTable tr', { hasText: 'Bare change' });
    await expect(row).toContainText('Assessed');
    await expect(row).toContainText('Choose who must approve');
    await expect(row).not.toContainText('Approved');
  });

  test('summary tiles count the example and filter the register', async ({ page }) => {
    await open(page, 'moc');
    const tile = (n) => page.locator('.summary .tile', { hasText: n });
    await expect(tile('Open changes').locator('.val')).toHaveText('6');
    await expect(tile('Awaiting approval').locator('.val')).toHaveText('2');
    await expect(tile('Overdue').locator('.val')).toHaveText('2');
    await expect(tile('Temporary ending soon').locator('.val')).toHaveText('0');   // MOC-007 is past its end, so it is Overdue instead
    await expect(tile('Closed in 90 days').locator('.val')).toHaveText('1');
    await tile('Overdue').click();
    await expect(page.locator('#regTable tbody tr')).toHaveCount(2);
    await page.getByRole('button', { name: 'Show all' }).click();
    await expect(page.locator('#regTable tbody tr')).toHaveCount(8);
  });

  test('group by stage lists changes under each stage', async ({ page }) => {
    await open(page, 'moc');
    await page.getByRole('button', { name: 'Group by stage' }).click();
    await expect(page.locator('.moc-grp h3')).toHaveText([/Raised/, /Assessed/, /Awaiting approval/, /Approved/, /Live/, /Closed/, /Rejected/]);
  });

  test('withdrawing a live emergency change takes it off Awaiting approval', async ({ page }) => {
    await open(page, 'moc');
    const tile = page.locator('.summary .tile', { hasText: 'Awaiting approval' });
    await expect(tile.locator('.val')).toHaveText('2');
    await page.getByRole('button', { name: /^Open MOC-004/ }).click();
    const dlg = page.locator('dialog[open]');
    await dlg.getByRole('button', { name: 'Withdraw' }).click();
    await page.locator('dialog[open] textarea').fill('The supplier patch was replaced by a hardware fix');
    await page.locator('dialog[open]').getByLabel('Reversed on').fill('2026-11-30');
    await page.locator('dialog[open]').getByRole('button', { name: 'Withdraw the change' }).click();
    await page.locator('dialog[open]').getByRole('button', { name: 'Close' }).first().click();
    await expect(tile.locator('.val')).toHaveText('1');
    const row = page.locator('#regTable tr', { hasText: 'MOC-004' });
    await expect(row).toContainText('Withdrawn');
    await expect(row).not.toContainText('Approve after the fact');
    await expect(page.locator('#undoNote')).toContainText('Withdrew');
    await page.locator('#undoNote').getByRole('button', { name: 'Undo' }).click();
    await expect(tile.locator('.val')).toHaveText('2');
  });

  test('an action with no due date is never overdue', async ({ page }) => {
    const errors = await open(page, 'moc');
    await page.getByRole('button', { name: /^Open MOC-006/ }).click();
    let dlg = page.locator('dialog[open]');
    await dlg.getByRole('button', { name: 'Edit actions' }).click();
    dlg = page.locator('dialog[open]');
    await dlg.getByLabel('Due date, action 1').fill('');
    await dlg.getByRole('button', { name: 'Save' }).click();
    dlg = page.locator('dialog[open]');
    await expect(dlg).toContainText('Train operators on all 3 shifts (no date)');
    await dlg.getByRole('button', { name: 'Close' }).first().click();
    const row = page.locator('#regTable tr', { hasText: 'MOC-006' });
    await expect(row).not.toContainText('overdue');
    await expect(row.locator('.status.bad')).toHaveCount(0);
    await expect(row).toContainText('2 pre-start actions open');
    await expect(page.locator('body')).not.toContainText('undefined');
    expect(errors).toEqual([]);
  });

  test('a change cannot go live until approvals and pre-start actions are done', async ({ page }) => {
    await open(page, 'moc');
    await page.getByRole('button', { name: /^Open MOC-006/ }).click();
    let dlg = page.locator('dialog[open]');
    await expect(dlg).toContainText('Next step:');
    await expect(dlg).toContainText("Can't go live yet");
    await expect(dlg).toContainText('Train operators on all 3 shifts (overdue since 25 Nov)');
    await expect(dlg.getByRole('button', { name: 'Mark Live' })).toBeDisabled();
    await dlg.getByRole('button', { name: 'Edit actions' }).click();
    dlg = page.locator('dialog[open]');
    await dlg.getByLabel('Done, action 1').check();
    await dlg.getByLabel('Done, action 2').check();
    await dlg.getByRole('button', { name: 'Save' }).click();
    dlg = page.locator('dialog[open]');
    await expect(dlg.getByRole('button', { name: 'Mark Live' })).toBeEnabled();
    await dlg.getByRole('button', { name: 'Mark Live' }).click();   // Checked by is required
    await expect(dlg).toContainText('Give the name of who checked');
    await dlg.getByLabel('Checked by').fill('S. Whitfield');
    await dlg.getByRole('button', { name: 'Mark Live' }).click();
    await page.locator('dialog[open]').getByRole('button', { name: 'Close' }).first().click();
    await expect(page.locator('#regTable tr', { hasText: 'MOC-006' })).toContainText('Live');
    await expect(page.locator('#undoNote')).toContainText('Marked MOC-006 Live');
  });

  test('a change with no approvals cannot be marked Live', async ({ page }) => {
    await open(page, 'moc');
    await page.getByRole('button', { name: /^Open MOC-003/ }).click();
    const dlg = page.locator('dialog[open]');
    await expect(dlg).toContainText("Can't go live yet");
    await expect(dlg.getByRole('button', { name: 'Mark Live' })).toBeDisabled();
  });

  test('raising a temporary change needs its end date; Undo removes the new change', async ({ page }) => {
    await open(page, 'moc');
    await page.locator('#btnAdd').click();
    const dlg = page.locator('dialog[open]');
    await dlg.getByLabel('Title').fill('Run line 3 on a temporary jig');
    await dlg.getByLabel('Type').selectOption('Equipment');
    await dlg.getByLabel('Reason for the change').fill('The fixture is at the toolroom');
    await dlg.getByLabel('Owner').fill('A. Brennan');
    await dlg.getByLabel('Wanted live by').fill('2026-12-10');
    await dlg.getByLabel('Kind of change').selectOption('temporary');
    await dlg.getByRole('button', { name: 'Save' }).click();
    expect(await dlg.getByLabel('End date (temporary changes)').evaluate((i) => i.validationMessage)).toBe('Give the end date of the temporary change.');
    await expect(dlg).toBeVisible();
    await dlg.getByLabel('End date (temporary changes)').fill('2026-12-20');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('#regTable tbody tr')).toHaveCount(9);
    const row = page.locator('#regTable tr', { hasText: 'MOC-009' });
    await expect(row).toContainText('Assess the impact and risk');
    await expect(page.locator('#undoNote')).toContainText('Raised MOC-009');
    await page.locator('#btnUndo').click();
    await expect(page.locator('#regTable tbody tr')).toHaveCount(8);
  });

  test('a whitespace-only title is not accepted when raising a change', async ({ page }) => {
    await open(page, 'moc');
    await page.locator('#btnAdd').click();
    const dlg = page.locator('dialog[open]');
    await dlg.getByLabel('Title').fill('   ');
    await dlg.getByLabel('Type').selectOption('Process');
    await dlg.getByLabel('Reason for the change').fill('A reason');
    await dlg.getByLabel('Owner').fill('A. Brennan');
    await dlg.getByLabel('Wanted live by').fill('2026-12-10');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await expect(dlg).toBeVisible();
    await dlg.getByLabel('Title').fill('A real title');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('#regTable tbody tr')).toHaveCount(9);
  });

  test('a blank review or approval date says "no date" instead of leaving a gap', async ({ page }) => {
    await open(page, 'moc');
    const impacts = {};
    for (const k of ['safety', 'quality', 'delivery', 'cost', 'people', 'environment', 'customer', 'compliance']) impacts[k] = { a: 'no', note: '' };
    const data = { version: 1, meta: {}, changes: [
      { id: 'MOC-001', title: 'Closed no date', kind: 'permanent', impacts, risk: 'L', live: '2026-10-01', approvals: [{ role: 'Quality', decision: 'approved', date: '2026-09-30' }], review: { worked: 'yes', date: '' } },
      { id: 'MOC-002', title: 'Rejected no date', kind: 'permanent', impacts, risk: 'L', approvals: [{ role: 'Quality', decision: 'rejected', date: '' }] },
      { id: 'MOC-003', title: 'Withdrawn no date', kind: 'permanent', withdrawn: '' }] };
    await page.locator('#fileImport').setInputFiles({ name: 'd.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
    await expect(page.locator('#regTable tr', { hasText: 'Closed no date' })).toContainText('Closed, no date: worked');
    await expect(page.locator('#regTable tr', { hasText: 'Rejected no date' })).toContainText('Rejected by Quality, no date');
    await expect(page.locator('#regTable')).not.toContainText(/on\s*$|Closed :/m);
  });

  test('a temporary change can be made permanent, linking a new change', async ({ page }) => {
    await open(page, 'moc');
    await page.getByRole('button', { name: /^Open MOC-007/ }).click();
    await page.locator('dialog[open]').getByRole('button', { name: 'Make permanent' }).click();
    const dlg = page.locator('dialog[open]');
    await expect(dlg).toContainText('MOC-009:');
    await expect(dlg).toContainText('Follows MOC-007');
    await dlg.getByRole('button', { name: 'Close' }).first().click();
    await expect(page.locator('#regTable tbody tr').filter({ has: page.locator('td:first-child', { hasText: 'MOC-009' }) })).toContainText('Permanent');
    await page.getByRole('button', { name: /^Open MOC-007/ }).click();
    await expect(page.locator('dialog[open]')).toContainText('Made permanent as MOC-009');
  });

  test('deleting a change asks first and Undo brings it back', async ({ page }) => {
    await open(page, 'moc');
    page.once('dialog', (d) => d.dismiss());
    await page.getByRole('button', { name: /^Open MOC-008/ }).click();
    await page.locator('dialog[open]').getByRole('button', { name: 'Delete' }).click();
    await expect(page.locator('#regTable tbody tr')).toHaveCount(8);
    page.once('dialog', (d) => d.accept());
    await page.locator('dialog[open]').getByRole('button', { name: 'Delete' }).click();
    await expect(page.locator('#regTable tbody tr')).toHaveCount(7);
    await expect(page.locator('#undoNote')).toContainText('Deleted the change');
    await page.locator('#undoNote').getByRole('button', { name: 'Undo' }).click();
    await expect(page.locator('#regTable tbody tr')).toHaveCount(8);
  });

  test('the change dialog fits a phone screen', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await open(page, 'moc');
    await page.getByRole('button', { name: /^Open MOC-006/ }).click();
    const w = await page.locator('dialog[open] .d-body').evaluate((n) => [n.scrollWidth, n.clientWidth]);
    expect(w[0]).toBeLessThanOrEqual(w[1]);
    await page.locator('dialog[open]').getByRole('button', { name: 'Edit actions' }).click();
    const w2 = await page.locator('dialog[open] .d-body').evaluate((n) => [n.scrollWidth, n.clientWidth]);
    expect(w2[0]).toBeLessThanOrEqual(w2[1]);
  });

  test('editing the register details keeps at least one approver', async ({ page }) => {
    await open(page, 'moc');
    await page.locator('#btnMeta').click();
    const dlg = page.locator('dialog[open]');
    await dlg.getByLabel('Who must approve (one per line)').fill('Plant manager\n\nQuality');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await page.locator('#btnMeta').click();
    await expect(page.locator('dialog[open]').getByLabel('Who must approve (one per line)')).toHaveValue('Plant manager\nQuality');
  });

  test('the page only re-renders when the phone breakpoint is crossed', async ({ page }) => {
    await open(page, 'moc');
    await page.setViewportSize({ width: 1200, height: 800 });
    await page.evaluate(() => { document.querySelector('#reg').dataset.mark = '1'; });
    await page.locator('#reg .filters').evaluate((n) => { n.dataset.mark = '1'; });
    await page.setViewportSize({ width: 1100, height: 800 });
    await page.waitForTimeout(300);
    await expect(page.locator('#reg .filters')).toHaveAttribute('data-mark', '1');
    await page.setViewportSize({ width: 390, height: 800 });
    await page.waitForTimeout(300);
    await expect(page.locator('#reg .moc-cards')).toHaveCount(1);
  });

  test('Print this change fills the print area with the whole record', async ({ page }) => {
    await open(page, 'moc');
    await page.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed++; window.__html = document.getElementById('printArea').innerText; window.__cls = document.body.className; }; });
    await page.getByRole('button', { name: /^Open MOC-005/ }).click();
    await page.locator('dialog[open]').getByRole('button', { name: 'Print this change' }).click();
    expect(await page.evaluate(() => window.__printed)).toBe(1);
    const txt = await page.evaluate(() => window.__html);
    expect(await page.evaluate(() => window.__cls)).toContain('print-one');
    for (const w of ['MOC-005', 'Press 2 die change to the new tool design', 'Printed 1 Dec 2026', 'Impact', 'Approvals', 'Engineering/Maintenance', 'Actions', 'Prove the press depth', 'Pre-start check', 'Close-out']) expect(txt).toContain(w);
    await expect(page.locator('dialog[open]')).toHaveCount(1);
  });

  test('the blank change request prints every Raise field', async ({ page }) => {
    await open(page, 'moc');
    await page.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed++; window.__html = document.getElementById('printArea').innerText; }; });
    await page.locator('#fileMenu summary').click();
    await page.locator('#btnBlank').click();
    expect(await page.evaluate(() => window.__printed)).toBe(1);
    const txt = await page.evaluate(() => window.__html);
    for (const w of ['Change request', 'Title', 'What is changing', 'Reason for the change', 'Process', 'Facility', 'Permanent', 'Temporary', 'Emergency', 'End date', 'Raised by', 'Date', 'Owner', 'Wanted live by', 'Received by the MOC keeper on']) expect(txt).toContain(w);
  });

  test('Enter in a text field does not close the dialog or lose the edit', async ({ page }) => {
    await open(page, 'moc');
    await page.getByRole('button', { name: /^Open MOC-005/ }).click();
    const dlg = page.locator('dialog[open]');
    await dlg.getByRole('button', { name: 'Edit raise' }).click();
    const t = dlg.getByLabel('Title', { exact: true });
    await t.fill('Typed title');
    await t.press('Enter');
    await expect(dlg).toHaveCount(1);
    await expect(t).toHaveValue('Typed title');
    await expect(dlg.getByText('Emergency: goes live first; approvals are recorded after the fact, within 7 days.')).toBeVisible();
    await dlg.getByRole('button', { name: 'Cancel' }).click();
    await page.locator('dialog[open]').getByRole('button', { name: 'Edit actions' }).click();
    const a = page.locator('dialog[open]').getByLabel(/^Action, action 1/);
    await a.fill('Typed action'); await a.press('Enter');
    await expect(page.locator('dialog[open]')).toHaveCount(1);
    await expect(a).toHaveValue('Typed action');
  });
});

test.describe('moc.html final review fixes', () => {
  const KEYS = ['safety', 'quality', 'delivery', 'cost', 'people', 'environment', 'customer', 'compliance'];
  const impacts = () => { const o = {}; for (const k of KEYS) o[k] = { a: 'no', note: '' }; return o; };
  const ap = (role, decision) => ({ role, name: '', decision, conditions: '', date: '' });
  async function load(page, changes) {
    const data = { version: 1, meta: {}, changes };
    await page.locator('#fileImport').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  }
  const openBtn = (page, id) => page.getByRole('button', { name: new RegExp('^Open ' + id) });
  const live = (o) => Object.assign({ kind: 'permanent', impacts: impacts(), risk: 'L', live: '2026-11-20', approvals: [ap('Production', 'approved'), ap('Quality', '')] }, o);

  test('a live change with approvals not given says so and counts as awaiting approval', async ({ page }) => {
    await open(page, 'moc');
    await load(page, [live({ id: 'MOC-001', title: 'Live without approval' })]);
    const row = page.locator('#regTable tr', { hasText: 'MOC-001' });
    await expect(row).toContainText('Approvals missing since going live: waiting on Quality');
    await expect(row.locator('.status.bad')).toHaveCount(1);
    await expect(page.locator('.summary .tile', { hasText: 'Awaiting approval' }).locator('.val')).toHaveText('1');
  });

  test('the kind of a live change cannot be changed, so Permanent cannot hide a missing approval', async ({ page }) => {
    await open(page, 'moc');
    await openBtn(page, 'MOC-004').click();
    await page.locator('dialog[open]').getByRole('button', { name: 'Edit raise' }).click();
    const dlg = page.locator('dialog[open]');
    await expect(dlg).toContainText('Went live as Emergency');
    await expect(dlg.getByLabel('Kind of change')).toHaveCount(0);
    await dlg.getByRole('button', { name: 'Save' }).click();
    await page.locator('dialog[open]').getByRole('button', { name: 'Close' }).first().click();
    await expect(page.locator('#regTable tr', { hasText: 'MOC-004' })).toContainText('Approve after the fact by 4 Dec');
    await expect(page.locator('.summary .tile', { hasText: 'Awaiting approval' }).locator('.val')).toHaveText('2');
  });

  test('a change cannot be closed while an approval is missing', async ({ page }) => {
    await open(page, 'moc');
    await openBtn(page, 'MOC-004').click();
    await page.locator('dialog[open]').getByRole('button', { name: 'Edit close-out' }).click();
    let dlg = page.locator('dialog[open]');
    await dlg.getByLabel('Did it work?').selectOption('yes');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await expect(dlg).toBeVisible();
    await expect(dlg).toContainText('Record these before closing: Health and safety approval');
    await dlg.getByRole('button', { name: 'Cancel' }).click();
    await page.locator('dialog[open]').getByRole('button', { name: 'Close' }).first().click();
    await expect(page.locator('#regTable tr', { hasText: 'MOC-004' })).not.toContainText('Closed');
  });

  test('a closed change with an approval added later is flagged, not quietly closed', async ({ page }) => {
    await open(page, 'moc');
    await openBtn(page, 'MOC-002').click();
    await page.locator('dialog[open]').getByRole('button', { name: 'Edit approve' }).click();
    const dlg = page.locator('dialog[open]');
    await dlg.getByRole('button', { name: 'Add an approver' }).click();
    const n = await dlg.locator('input[aria-label^="Role, row"]').count();
    await dlg.getByLabel(`Role, row ${n}`).fill('Customer');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await page.locator('dialog[open]').getByRole('button', { name: 'Close' }).first().click();
    const row = page.locator('#regTable tr', { hasText: 'MOC-002' });
    await expect(row).toContainText('Closed with missing records: Customer approval');
    await expect(row.locator('.status.bad')).toHaveCount(1);
    await expect(page.locator('.summary .tile', { hasText: 'Awaiting approval' }).locator('.val')).toHaveText('3');
  });

  test('a temporary change cannot be made permanent while an approval is missing', async ({ page }) => {
    await open(page, 'moc');
    await openBtn(page, 'MOC-007').click();
    await page.locator('dialog[open]').getByRole('button', { name: 'Edit approve' }).click();
    let dlg = page.locator('dialog[open]');
    await dlg.getByRole('button', { name: 'Add an approver' }).click();
    const n = await dlg.locator('input[aria-label^="Role, row"]').count();
    await dlg.getByLabel(`Role, row ${n}`).fill('Customer');
    await dlg.getByRole('button', { name: 'Save' }).click();
    dlg = page.locator('dialog[open]');
    await dlg.getByRole('button', { name: 'Make permanent' }).click();
    await expect(page.locator('dialog[open]')).toContainText('Record these before making it permanent: Customer approval');
    await expect(page.locator('#regTable tbody tr')).toHaveCount(8);
  });

  test('an imported closed change with an approval missing is flagged', async ({ page }) => {
    await open(page, 'moc');
    const data = { version: 1, meta: { approvers: ['Quality'] }, changes: [{ id: 'MOC-001', title: 'Imported closed change', kind: 'permanent', live: '2026-10-01',
      risk: 'L', approvals: [{ role: 'Quality', decision: '' }], review: { worked: 'yes', date: '2026-11-01' } }] };
    await page.locator('#fileImport').setInputFiles({ name: 'closed.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
    const row = page.locator('#regTable tr', { hasText: 'MOC-001' });
    await expect(row).toContainText('Closed with missing records: Quality approval');
    await expect(page.locator('.summary .tile', { hasText: 'Awaiting approval' }).locator('.val')).toHaveText('1');
  });

  test('adding an undecided approver to a live change shows in What\'s next', async ({ page }) => {
    await open(page, 'moc');
    await openBtn(page, 'MOC-007').click();
    await page.locator('dialog[open]').getByRole('button', { name: 'Edit approve' }).click();
    let dlg = page.locator('dialog[open]');
    await dlg.getByRole('button', { name: 'Add an approver' }).click();
    await dlg.getByLabel('Role, row 5').fill('Customer');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await page.locator('dialog[open]').getByRole('button', { name: 'Close' }).first().click();
    await expect(page.locator('#regTable tr', { hasText: 'MOC-007' })).toContainText('Approvals missing since going live: waiting on Customer');
    await expect(page.locator('.summary .tile', { hasText: 'Awaiting approval' }).locator('.val')).toHaveText('3');
  });

  test('the register can be filtered by stage and sorted by risk or ID', async ({ page }) => {
    await open(page, 'moc');
    const ids = () => page.locator('#regTable tbody tr td:first-child').allTextContents();
    await page.locator('#fStage').selectOption({ label: 'Awaiting approval' });
    expect(await ids()).toEqual(['MOC-005']);
    await page.locator('#fStage').selectOption('');
    await page.getByLabel('Sort by').selectOption({ label: 'ID' });
    expect(await ids()).toEqual(['MOC-001', 'MOC-002', 'MOC-003', 'MOC-004', 'MOC-005', 'MOC-006', 'MOC-007', 'MOC-008']);
    await page.getByLabel('Sort by').selectOption({ label: 'Risk' });
    const order = await ids();
    expect(order.slice(0, 3).sort()).toEqual(['MOC-004', 'MOC-005', 'MOC-006']);
    expect(order[7]).toBe('MOC-008');
    expect(order.indexOf('MOC-002')).toBe(6);
  });

  test('"Only overdue or blocked" includes a blocked approved change and a live change missing an approval', async ({ page }) => {
    await open(page, 'moc');
    await page.getByLabel('Only overdue or blocked').check();
    const ids = await page.locator('#regTable tbody tr td:first-child').allTextContents();
    expect(ids.sort()).toEqual(['MOC-004', 'MOC-006', 'MOC-007']);
    await page.getByLabel('Sort by').selectOption({ label: 'ID' });
    await page.locator('.summary .tile', { hasText: 'Overdue' }).click();
    await page.getByRole('button', { name: 'Show all' }).click();
    await expect(page.locator('#regTable tbody tr')).toHaveCount(8);
    await expect(page.getByLabel('Only overdue or blocked')).not.toBeChecked();
    await expect(page.getByLabel('Sort by')).toHaveValue('due');
  });

  test('the tool guide lists the MOC hand-offs from DMAIC and 8D', async ({ page }) => {
    await open(page, 'tool-guide');
    const t = await page.locator('#h-pairs ~ .card').innerText();
    expect(t).toContain('DMAIC Control');
    expect(t).toContain('8D step D5');
    expect(t).toContain('Management of Change');
    expect(t).toContain('a high-risk change is sent to the FMEA to be rated');
    expect(t).not.toContain('before it goes live');
  });

  test('sending to the FMEA reports inside the dialog, and sending again replaces the queued row', async ({ page }) => {
    await open(page, 'moc');
    await openBtn(page, 'MOC-005').click();
    await page.locator('dialog[open]').getByRole('button', { name: 'Send to the FMEA' }).click();
    let dlg = page.locator('dialog[open]');
    await expect(dlg.locator('.moc-fmea-slot')).toContainText('Open the FMEA');
    await expect(dlg.locator('.moc-fmea-slot a')).toHaveAttribute('href', 'fmea.html');
    await dlg.getByRole('button', { name: 'Send again' }).click();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('sqcdp_handoff_v1')).length)).toBe(1);
    await page.evaluate(() => { const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'sqcdp_handoff_v1') throw new Error('blocked'); return o.call(this, k, v); }; });
    dlg = page.locator('dialog[open]');
    await dlg.getByRole('button', { name: 'Send again' }).click();
    await expect(page.locator('dialog[open] .moc-fmea-slot')).toContainText('This browser blocked storage, so the row could not be sent');
  });

  test('marking live and making permanent confirm inside the reopened view', async ({ page }) => {
    await open(page, 'moc');
    await openBtn(page, 'MOC-007').click();
    await page.locator('dialog[open]').getByRole('button', { name: 'Make permanent' }).click();
    const dlg = page.locator('dialog[open]');
    await expect(dlg.locator('.moc-note')).toContainText('Made MOC-007 permanent as MOC-009');
    await dlg.locator('.moc-note').getByRole('button', { name: 'Undo' }).click();
    await expect(page.locator('#regTable tbody tr')).toHaveCount(8);
    await openBtn(page, 'MOC-006').click();
    await page.locator('dialog[open]').getByRole('button', { name: 'Edit actions' }).click();
    let d = page.locator('dialog[open]');
    await d.getByLabel('Done, action 1').check();
    await d.getByLabel('Done, action 2').check();
    await d.getByRole('button', { name: 'Save' }).click();
    d = page.locator('dialog[open]');
    await d.getByLabel('Checked by').fill('S. Whitfield');
    await d.getByRole('button', { name: 'Mark Live' }).click();
    await expect(page.locator('dialog[open] .moc-note')).toContainText('Marked MOC-006 Live');
  });

  test('printing the register says which filters are on, and leaves out the Open column', async ({ page }) => {
    await open(page, 'moc');
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.moc-printfilter')).toBeHidden();
    await page.emulateMedia({ media: 'screen' });
    await page.locator('#fType').selectOption('Equipment');
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.moc-printfilter')).toContainText('Printed with filters: Type: Equipment');
    await expect(page.locator('#regTable th.moc-opencol')).toBeHidden();
    await expect(page.locator('#regTable td.moc-opencol').first()).toBeHidden();
  });

  test('duplicate or odd IDs on import are renumbered or safe, so every change opens', async ({ page }) => {
    const errors = await open(page, 'moc');
    await load(page, [{ id: 'MOC-001', title: 'First' }, { id: 'MOC-001', title: 'Second' }, { id: 'A"B', title: 'Quoted' }, { id: '', title: 'Blank' }]);
    const ids = await page.locator('#regTable tbody tr td:first-child').allTextContents();
    expect(new Set(ids).size).toBe(4);
    expect(ids).toContain('MOC-001');
    for (const t of ['First', 'Second', 'Quoted', 'Blank']) {
      await page.locator('#regTable tr', { hasText: t }).getByRole('button', { name: /^Open/ }).click();
      await expect(page.locator('dialog[open]')).toContainText(t);
      await page.locator('dialog[open]').getByRole('button', { name: 'Close' }).first().click();
    }
    expect(errors).toEqual([]);
  });

  test('a temporary change that was reviewed but not reversed still needs reversing or making permanent', async ({ page }) => {
    await open(page, 'moc');
    const t = (id, end) => live({ id, title: 'Temp ' + id, kind: 'temporary', end, approvals: [ap('Production', 'approved')], review: { worked: 'yes', date: '2026-11-25' } });
    await load(page, [t('MOC-001', '2026-12-20'), t('MOC-002', '2026-11-28')]);
    const a = page.locator('#regTable tr', { hasText: 'MOC-001' });
    await expect(a).toContainText('Reverse it or make it permanent by 20 Dec');
    await expect(a.locator('.status.bad')).toHaveCount(0);
    const b = page.locator('#regTable tr', { hasText: 'MOC-002' });
    await expect(b).toContainText('Reverse it or make it permanent by 28 Nov');
    await expect(b.locator('.status.bad')).toHaveCount(1);
  });

  test('Temporary ending soon counts only changes ending from today to 14 days ahead', async ({ page }) => {
    await open(page, 'moc');
    const t = (id, end) => live({ id, title: 'Temp ' + id, kind: 'temporary', end, approvals: [ap('Production', 'approved')] });
    await load(page, [t('MOC-001', '2026-12-01'), t('MOC-002', '2026-12-15'), t('MOC-003', '2026-12-16'), t('MOC-004', '2026-11-30')]);
    const tile = page.locator('.summary .tile', { hasText: 'Temporary ending soon' });
    await expect(tile.locator('.val')).toHaveText('2');
    await expect(tile).toContainText('ending in the next 14 days');
  });

  test('each approver row has its own labels, and a row with a name but no role is refused', async ({ page }) => {
    await open(page, 'moc');
    await openBtn(page, 'MOC-005').click();
    await page.locator('dialog[open]').getByRole('button', { name: 'Edit approve' }).click();
    const dlg = page.locator('dialog[open]');
    await expect(dlg.getByLabel('Role, row 2')).toHaveValue('Quality');
    await expect(dlg.getByLabel('Decision, row 4')).toBeVisible();
    await dlg.getByRole('button', { name: 'Add an approver' }).click();
    await dlg.getByLabel('Name, row 5').fill('J. Smith');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await expect(dlg).toBeVisible();
    await expect(dlg).toContainText('Give the role for each approver');
    await dlg.getByLabel('Role, row 5').fill('Customer');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('dialog[open]')).toContainText('Customer: Not yet, J. Smith');
  });
});

test.describe('Related tools', () => {
  for (const name of ['board', ...TOOLS]) {
    test(`${name}.html links to every other tool page`, async ({ page }) => {
      await open(page, name);
      const hrefs = await page.$$eval('nav.related a[href]', (as) => as.map((a) => a.getAttribute('href').split('#')[0]));
      const expected = [...TOOLS, ...(name === 'board' ? [] : ['board'])].filter((t) => t !== name).map((t) => `${t}.html`);
      for (const h of expected) expect(hrefs, `${name}.html should link to ${h}`).toContain(h);
      expect(hrefs, `${name}.html should link to the tool guide`).toContain('tool-guide.html');
    });
  }

  test('index.html links to the board, every tool page and the tool guide', async ({ page }) => {
    await open(page, 'index');
    const hrefs = await page.$$eval('a[href]', (as) => as.map((a) => a.getAttribute('href')));
    for (const t of ['board', ...TOOLS, 'tool-guide']) expect(hrefs).toContain(`${t}.html`);
  });
});

// The example data's headline figures. A change here means a calculation or
// the example data changed: check it was meant, then update the expectation.
const HEADLINES = {
  fmea: ['Highest RPN', '315', '315 → 72', '77% lower'],
  fta: ['1.8 × 10⁻⁴', 'about 1 in 5,517', 'B3 + B5 + B6, 80% of the total'],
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

  test('checks the measurements for normality and warns when they are not normal', async ({ page }) => {
    await open(page, 'dmaic');
    const rows = await page.$$eval('#tCap tbody tr', (trs) => Object.fromEntries(trs.map((tr) => [tr.querySelector('th').textContent, [...tr.querySelectorAll('td')].map((td) => td.textContent)])));
    // Checked against statsmodels' normal_ad, which uses the same corrected statistic and p-value.
    expect(rows['Normality: Anderson-Darling p (below 0.05 is not normal)']).toEqual(['0.64', '0.086']);
    await expect(page.locator('#capVerdict')).not.toContainText('do not look normal');
    // Two streams mixed: most parts near 11.98 mm, one subgroup near 12.06 mm.
    await page.locator('#btnCap').click();
    const dlg = page.locator('dialog[open]');
    await dlg.getByLabel('Measurements after the change').fill(['11.98, 11.981, 11.979, 11.982, 11.98', '11.978, 11.981, 11.98, 11.979, 11.983', '11.98, 11.982, 11.977, 11.981, 11.98', '11.979, 11.98, 11.982, 11.978, 11.981', '12.06, 12.061, 12.059, 12.062, 12.06'].join('\n'));
    await dlg.locator('button.primary').click();
    await expect(page.locator('#tCap')).toContainText('< 0.005, not normal');
    await expect(page.locator('#capVerdict')).toContainText('The measurements after the change do not look normal (Anderson-Darling p below 0.005)');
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
    // Saved before the ratings existed: a consequence with no sev, lik, rsev or rlik.
    await seed(page, 'sqcdp_bowtie_v1', JSON.stringify({
      version: 1, meta: { title: 'Bowtie', topEvent: 'Loss of control' },
      threats: [{ id: 't1', text: 'A threat', barriers: [] }],
      cons: [{ id: 'c1', text: 'A consequence', barriers: [{ id: 'm1', name: 'A barrier', status: 'effective' }] }],
    }));
    await open(page, 'bowtie');
    await expect(page.locator('#tRisk tbody tr').first()).toContainText('Rate the risk today');
    await expect(page.locator('table.rmx .rk')).toHaveCount(0);
  });
});

test.describe('fta.html voting gate and common cause', () => {
  async function editFromList(page, name) {
    await page.locator('#viewList').click();
    await page.locator('#outline').getByRole('button', { name }).click();
  }

  test('expands the 2-out-of-3 gate and the shared common-cause event', async ({ page }) => {
    await open(page, 'fta');
    // Checked by brute force over all 2^11 states of the 11 basic events: 1.81 × 10^-4.
    await expect(page.locator('#summary')).toContainText('about 1 in 5,517');
    await expect(page.locator('#outline')).toContainText('Two of three pressure transducers fail to trip 2-out-of-3 voting gate · P = 1.2 × 10⁻³');
    const rows = page.locator('#tCut tbody tr');
    await expect(rows).toHaveCount(12);
    await expect(page.locator('#tCut')).toContainText('B8 Transducer PT1 fails to trip AND B9 Transducer PT2 fails to trip');
    await expect(page.locator('#tImp')).toContainText('Beta factor 0.10 × 0.01, the highest member probability');
  });

  test('changes k, refuses more than the inputs, and drops a group with one member', async ({ page }) => {
    await open(page, 'fta');
    const dlg = page.locator('dialog[open]');
    await editFromList(page, /^Two of three pressure transducers/);
    await dlg.getByLabel('k: inputs needed').fill('4');
    await dlg.locator('button.primary').click();
    await expect(dlg).toHaveCount(1);
    await dlg.getByLabel('k: inputs needed').fill('3');
    await dlg.locator('button.primary').click();
    // 3 of 3: (0.009)^3 independent, or the 0.001 common cause.
    await expect(page.locator('#outline')).toContainText('3-out-of-3 voting gate · P = 1 × 10⁻³');
    for (const name of [/^B9 · Transducer PT2/, /^B10 · Transducer PT3/]) {
      await editFromList(page, name);
      await dlg.getByLabel('Common-cause group').fill('');
      await dlg.locator('button.primary').click();
    }
    await expect(page.locator('#warn')).toContainText('Common-cause group PT has only one member');
    await expect(page.locator('#tImp')).not.toContainText('PT-CCF');
  });

  test('loads a tree saved before voting gates and groups existed', async ({ page }) => {
    await seed(page, 'sqcdp_fta_v1', JSON.stringify({
      version: 1, meta: { title: 'Fault tree analysis', unit: 'per demand' },
      nodes: [{ id: 'top', parent: null, kind: 'event', gate: 'or', label: 'Top' },
        { id: 'a', parent: 'top', kind: 'basic', code: 'B1', label: 'A', p: 0.1 },
        { id: 'b', parent: 'top', kind: 'basic', code: 'B2', label: 'B', p: 0.2 }],
    }));
    await open(page, 'fta');
    await expect(page.locator('#summary')).toContainText('0.28');
  });
});

test.describe('sending rows to the FMEA', () => {
  test('the 8D and the Red X search queue rows that the FMEA adds', async ({ page }) => {
    const dlg = page.locator('dialog[open]');
    await open(page, 'red-x');
    await page.locator('#btnFmea').click();
    await expect(dlg.getByLabel('Cause', { exact: true })).toHaveValue(/^Housing bore diameter .*end count 12/);
    await expect(dlg.getByLabel('Failure mode', { exact: true })).toHaveValue('Bearing press depth: depth below 11.94 mm');
    await dlg.locator('button.primary').click();
    await expect(page.locator('#sentNote')).toContainText('Sent to the process FMEA');
    await settle(page, 'sqcdp_handoff_v1');

    await open(page, 'board');
    await page.getByRole('button', { name: 'Send to the FMEA' }).click();
    await expect(dlg.getByLabel('Cause', { exact: true })).toHaveValue('Tool calibration due dates are not in a tracked system with reminders.');
    await dlg.locator('button.primary').click();
    await expect(dlg).toHaveCount(1); // a failure mode is required
    await dlg.getByLabel('Failure mode', { exact: true }).fill('Joint under-torqued: driver clutch drift');
    await dlg.locator('button.primary').click();
    await expect(page.locator('#d8')).toContainText('Sent to the process FMEA on');
    await settle(page, 'sqcdp_handoff_v1');

    await open(page, 'fmea');
    await expect(page.locator('#handoff')).toContainText('2 rows were sent to this FMEA');
    const rows = await page.evaluate(() => JSON.parse(localStorage.getItem('sqcdp_fmea_v1') || 'null'));
    expect(rows).toBeNull(); // nothing is added until asked
    await page.getByRole('button', { name: 'Add to the worksheet' }).click();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('sqcdp_fmea_v1')).rows.slice(-2).map((r) => [r.mode, r.s, r.act]));
    expect(saved).toEqual([['Bearing press depth: depth below 11.94 mm', '', 'open'], ['Joint under-torqued: driver clutch drift', '', 'open']]);
    await expect(page.locator('main')).toContainText('Joint under-torqued: driver clutch drift');
    await expect(page.locator('main')).toContainText('From 8D: Customer return');
    expect(await page.evaluate(() => localStorage.getItem('sqcdp_handoff_v1'))).toBeNull();
    await settle(page, 'sqcdp_handoff_v1');
    await page.reload();
    await expect(page.locator('#handoff')).toHaveCount(0);
  });

  test('a change request goes from the MOC register to the FMEA worksheet', async ({ page }) => {
    await open(page, 'moc');
    await page.getByRole('button', { name: /^Open MOC-005/ }).click();
    const dlg = page.locator('dialog[open]');
    await dlg.getByRole('button', { name: 'Send to the FMEA' }).click();
    await expect(page.locator('dialog[open] .moc-fmea-slot')).toContainText('Open the FMEA');
    await expect(dlg).toContainText('Sent 1 Dec 2026');
    await settle(page, 'sqcdp_handoff_v1');
    const q = await page.evaluate(() => JSON.parse(localStorage.getItem('sqcdp_handoff_v1')));
    expect(q[0].from).toBe('moc');
    expect(q[0].source).toBe('MOC: MOC-005 Press 2 die change to the new tool design');
    expect(q[0].row.step).toBe('Press line');
    expect(q[0].row.cause).toContain('wears and jams the strip');
    expect(q[0].row.mode).toBe('Change: Press 2 die change to the new tool design');
    expect(q[0].row.effect).toContain('New guard fitted around the die; ');
    await settle(page, 'sqcdp_moc_v1');
    await open(page, 'fmea');
    await expect(page.locator('#handoff')).toContainText('from a change request');
    await page.getByRole('button', { name: 'Add to the worksheet' }).click();
    await expect(page.locator('main')).toContainText('Change: Press 2 die change to the new tool design');
  });

  test('the FMEA can leave or discard rows sent to it', async ({ page }) => {
    await seed(page, 'sqcdp_handoff_v1', JSON.stringify([{ id: 'x', from: 'red-x', row: { mode: 'M', cause: 'C' } }]));
    await open(page, 'fmea');
    await page.getByRole('button', { name: 'Not now' }).click();
    await page.reload();
    // Discard asks in the banner first; Keep leaves the row waiting.
    await page.getByRole('button', { name: 'Discard' }).click();
    await page.getByRole('button', { name: 'Keep' }).click();
    expect(await page.evaluate(() => localStorage.getItem('sqcdp_handoff_v1'))).not.toBeNull();
    await page.getByRole('button', { name: 'Discard' }).click();
    await page.getByRole('button', { name: 'Discard it' }).click();
    expect(await page.evaluate(() => localStorage.getItem('sqcdp_handoff_v1'))).toBeNull();
  });

  test('the FMEA ignores a broken queue', async ({ page }) => {
    await seed(page, 'sqcdp_handoff_v1', '{not json');
    const errors = await open(page, 'fmea');
    expect(errors).toEqual([]);
    await expect(page.locator('#handoff')).toHaveCount(0);
  });
});

test.describe('sending to the fault tree and DMAIC', () => {
  test('an FMEA cause becomes a basic event in the fault tree, and other pages leave it alone', async ({ page }) => {
    await open(page, 'fmea');
    await page.getByRole('button', { name: 'Edit 20 Press bearing: Bearing under-pressed' }).click();
    await page.getByRole('button', { name: 'Send to the fault tree' }).click();
    await expect(page.locator('#sentNote')).toContainText('Sent to the fault tree: “Press stops mid-stroke when the worn strip guide jams”');
    // The FMEA does not offer its own row back to itself, and the 8D and Red X rows still reach it.
    await settle(page, 'sqcdp_handoff_v1');
    await page.reload();
    await expect(page.locator('#handoff')).toHaveCount(0);
    await page.goto(url('fta'));
    await expect(page.locator('#handoff')).toContainText('A cause was sent to this fault tree from the FMEA');
    await page.getByRole('button', { name: 'Add to the tree' }).click();
    const dlg = page.locator('dialog[open]');
    await dlg.getByLabel('Add under').selectOption({ label: 'Press stops mid-stroke' });
    await dlg.locator('button.primary').click();
    await expect(page.locator('#warn')).toContainText('B11 “Press stops mid-stroke when the worn strip guide jams” has no probability between 0 and 1');
    const node = await page.evaluate(() => JSON.parse(localStorage.getItem('sqcdp_fta_v1')).nodes.find((n) => n.code === 'B11'));
    expect(node).toMatchObject({ kind: 'basic', parent: 'g3', src: 'FMEA: Bearing under-pressed, occurrence rated 4' });
    expect(node.p).toBeUndefined();
    expect(await page.evaluate(() => localStorage.getItem('sqcdp_handoff_v1'))).toBeNull();
  });

  test('an AI initiative raises a change, and the two records link to each other', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 }); // the table; narrower screens show the same as cards
    const errors = await open(page, 'board');
    const row = page.locator('#tAi tbody tr', { hasText: 'Automatic reorder' });
    await row.getByRole('button', { name: 'Raise a change' }).click();
    const dlg = page.locator('#dlg');
    await expect(dlg.getByLabel('What is changing')).toHaveValue(/acts end to end, no approval.*ERP stock levels.*no one named yet/);
    await dlg.getByLabel('Title').fill('');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await expect(dlg).toBeVisible();
    await dlg.getByLabel('Title').fill('AI reorder of gloves <b>& wipes</b>');
    await dlg.getByLabel('Wanted live by').fill('2027-02-01');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('#sentNote')).toContainText('Open Management of Change in this browser');
    await expect(row.getByRole('link', { name: 'Change waiting' })).toBeVisible();
    await expect(row.getByRole('button', { name: 'Raise a change' })).toHaveCount(0);
    await settle(page, 'sqcdp_handoff_v1');
    await page.goto(url('fmea'));
    await expect(page.locator('#handoff')).toHaveCount(0);
    await page.goto(url('moc'));
    await expect(page.locator('#handoff')).toContainText('AI reorder of gloves <b>& wipes</b>');
    await page.getByRole('button', { name: 'Add to the register' }).click();
    const c = await page.evaluate(() => JSON.parse(localStorage.getItem('sqcdp_moc_v1')).changes.slice(-1)[0]);
    expect(c).toMatchObject({ id: 'MOC-009', title: 'AI reorder of gloves <b>& wipes</b>', type: 'Software/controls', area: 'Line 1 – Assembly', reason: 'Material shortage downtime: from 9 min a week to 0 min a week', owner: 'Materials planner', wanted: '2027-02-01', risk: '', approvals: [], live: '', sourceRef: 'ai-reorder' });
    await expect(page.locator('#dlg')).toContainText('Raised from the board. AI initiative: Automatic reorder of line consumables');
    expect(await page.evaluate(() => localStorage.getItem('sqcdp_handoff_v1'))).toBeNull();
    await settle(page, 'sqcdp_moc_v1');
    await page.goto(url('board'));
    await row.getByRole('link', { name: 'Open MOC-009' }).click();
    await expect(page.locator('#dlg')).toContainText('AI reorder of gloves');
    await page.reload();
    await expect(page.locator('#dlg')).toContainText('AI reorder of gloves');
    expect(errors).toEqual([]);
  });

  test('an 8D raises a change at step D5, and the two records link to each other', async ({ page }) => {
    const errors = await open(page, 'board');
    /* A board saved before 8Ds had an id. */
    await page.click('#d8Edit');
    await page.locator('#dlg').getByRole('button', { name: 'Save' }).click();
    await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('sqcdp_board_v1')); d.d8.items.forEach((x) => { delete x.id; }); localStorage.setItem('sqcdp_board_v1', JSON.stringify(d)); });
    await page.reload();
    const step = page.locator('#d8Body .step', { hasText: 'D5' });
    expect((await step.getByRole('button', { name: 'Raise a change' }).boundingBox()).height).toBeGreaterThanOrEqual(43.9);   // Firefox can give 43.9999 off a whole pixel
    await step.getByRole('button', { name: 'Raise a change' }).click();
    const dlg = page.locator('#dlg');
    await expect(dlg.getByLabel('What is changing')).toHaveValue(/Recalibrate drivers/);
    await expect(dlg.getByLabel('Reason')).toHaveValue(/loose fasteners.*Root cause: /);
    await expect(dlg.getByLabel('Wanted live by')).toHaveValue('2026-12-05');
    await dlg.getByLabel('Type of change').selectOption('Equipment');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await expect(step.getByRole('link', { name: 'Change waiting' })).toBeFocused();
    await settle(page, 'sqcdp_handoff_v1');
    /* The 8D's id, which the change is found by, is saved with the board just after the request. */
    await settle(page, 'sqcdp_board_v1');
    await page.goto(url('moc'));
    await page.getByRole('button', { name: 'Add to the register' }).click();
    const c = await page.evaluate(() => JSON.parse(localStorage.getItem('sqcdp_moc_v1')).changes.slice(-1)[0]);
    expect(c).toMatchObject({ id: 'MOC-009', type: 'Equipment', owner: 'Quality engineer', risk: '', approvals: [], live: '' });
    await expect(page.locator('#dlg')).toContainText('Raised from the board. 8D: Customer return');
    await expect(page.locator('#dlg').getByRole('link', { name: 'Open the board' })).toHaveAttribute('href', 'board.html#d8');
    await settle(page, 'sqcdp_moc_v1');
    await page.goto(url('board'));
    await expect(step.getByRole('link', { name: 'Open MOC-009' })).toBeVisible();
    await expect(page.locator('#tAi').getByRole('link', { name: /MOC/ })).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('another change can be raised only once the first is finished', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 }); // the table; narrower screens show the same as cards
    const reg = (c) => JSON.stringify({ version: 1, meta: { nextId: 21 }, changes: [Object.assign({ id: 'MOC-020', title: 'Reorder', sourceRef: 'ai-reorder' }, c)] });
    const no = { approvals: [{ role: 'Quality', decision: 'rejected' }] };
    await open(page, 'board');
    for (const [change, again] of [[{}, 0], [{ live: '2026-10-01' }, 0], [{ live: '2026-10-01', ...no }, 0], [{ live: '2026-10-01', reversed: '2026-10-05', ...no }, 1], [no, 1], [{ withdrawn: '2026-10-02' }, 1], [{ live: '2026-10-01', review: { worked: 'yes' } }, 1]]) {
      await page.evaluate((v) => localStorage.setItem('sqcdp_moc_v1', v), reg(change));
      await page.reload();
      const row = page.locator('#tAi tbody tr', { hasText: 'Automatic reorder' });
      await expect(row.getByRole('link', { name: 'Open MOC-020' })).toBeVisible();
      await expect(row.getByRole('button', { name: 'Raise another change' }), JSON.stringify(change)).toHaveCount(again);
    }
    await page.evaluate(() => localStorage.setItem('sqcdp_moc_v1', '{bad'));
    await page.reload();
    await expect(page.locator('#tAi').getByRole('button', { name: 'Raise a change' })).toHaveCount(5);
  });

  test('requests from the board can be left, discarded or added together, beside rows for other pages', async ({ page }) => {
    const item = (id, to, title) => ({ id, to, from: 'board', source: 'AI initiative: ' + title, sent: '2026-11-30', row: { title, mode: 'M', cause: 'C', sourceRef: id } });
    await open(page, 'moc');
    const put = (q) => page.evaluate((v) => localStorage.setItem('sqcdp_handoff_v1', v), JSON.stringify(q));
    const left = () => page.evaluate(() => (JSON.parse(localStorage.getItem('sqcdp_handoff_v1')) || []).map((x) => x.id));
    await put([item('a', 'moc', 'One'), item('b', 'fmea', 'Row'), item('c', 'moc', 'Two')]);
    await page.reload();
    await page.locator('#handoff').getByRole('button', { name: 'Not now' }).click();
    expect(await left()).toEqual(['a', 'b', 'c']);
    await page.reload();
    await page.locator('#handoff').getByRole('button', { name: 'Add to the register' }).click();
    await expect(page.locator('#undoNote')).toContainText('Added MOC-009 and MOC-010 from the board');
    expect(await left()).toEqual(['b']);
    await put([item('d', 'moc', 'Three')]);
    await page.reload();
    await page.locator('#handoff').getByRole('button', { name: 'Discard' }).click();
    await page.locator('#handoff').getByRole('button', { name: 'Discard' }).click();
    expect(await left()).toEqual([]);
    await expect(page.locator('#handoff')).toHaveCount(0);
  });

  test('the Red X and its B vs C result go to the DMAIC checklists', async ({ page }) => {
    await open(page, 'red-x');
    await page.click('#btnDmaic');
    await expect(page.locator('#sentNote')).toContainText('Sent to DMAIC: 2 checklist items, for Analyse and Improve');
    await settle(page, 'sqcdp_handoff_v1');
    await page.goto(url('dmaic'));
    await expect(page.locator('#handoff')).toContainText('Findings were sent from the Red X search');
    await page.getByRole('button', { name: 'Add to the checklists' }).click();
    const added = await page.evaluate(() => JSON.parse(localStorage.getItem('sqcdp_dmaic_v1')).phases.map((ph) => ph.items.slice(-1)[0]));
    expect(added[2]).toMatchObject({ text: 'Red X candidate: Housing bore diameter (bad parts lower) explains bearing press depth, end count 12, 99% confidence', done: false, tool: 'redx' });
    expect(added[3].text).toBe('B vs C: Housings with the bore at the new 35.008–35.018 mm tolerance better than housings at the current tolerance, 95% confidence');
    expect(await page.evaluate(() => localStorage.getItem('sqcdp_handoff_v1'))).toBeNull();
  });
});

test.describe('work sent between the tools', () => {
  const queue = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('sqcdp_handoff_v1') || '[]'));
  const saved = (page, key) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);

  test('fault tree combinations become threats on the bowtie, with a warning when the events differ', async ({ page }) => {
    const errors = await open(page, 'fta');
    for (let i = 0; i < 2; i++) { // sending twice replaces the first
      await page.locator('#btnBowtie').click();
      await expect(page.locator('dialog[open] input[type=checkbox]:checked')).toHaveCount(3);
      await page.locator('dialog[open] button.primary').click();
      await expect(page.locator('#sentNote')).toContainText('Sent to the bowtie: 3 threats');
    }
    expect(await queue(page)).toHaveLength(1);
    await settle(page, 'sqcdp_handoff_v1');
    await page.goto(url('board'));
    await expect(page.locator('#actWait')).toHaveText('Sent but not added yet: Bowtie (1)');
    await page.goto(url('bowtie'));
    await expect(page.locator('#handoff')).toContainText('Check first: the fault tree is about “Under-pressed bearing reaches the customer”');
    await page.getByRole('button', { name: 'Add to the bowtie' }).click();
    const d = await saved(page, 'sqcdp_bowtie_v1');
    expect(d.threats).toHaveLength(7);
    expect(d.threats[4].barriers).toEqual([]);
    expect(d.meta.topEvent).toBe('Hand in the ram area during a stroke');
    expect(await page.evaluate(() => localStorage.getItem('sqcdp_handoff_v1'))).toBeNull();
    expect(errors).toEqual([]);
  });

  test('weak barriers become board actions, and can come back once the last one is done', async ({ page }) => {
    const send = async () => {
      await page.goto(url('bowtie'));
      await page.locator('#btnBoard').click();
      await page.locator('dialog[open] button.primary').click();
      await expect(page.locator('#sentNote')).toContainText('Sent to the board');
      await settle(page, 'sqcdp_handoff_v1');
      await page.goto(url('board'));
      await page.locator('#fromHandover').getByRole('button', { name: 'Add to the actions' }).click();
      return (await saved(page, 'sqcdp_board_v1')).actions.filter((a) => String(a.ref).startsWith('bowtie-'));
    };
    const errors = await open(page, 'bowtie');
    const first = await send();
    const block = first.find((a) => a.ref === 'bowtie-b7');
    expect(block).toMatchObject({ pillar: 'S', status: 'open', owner: 'Team leader', text: 'Restore the barrier “Ram block fitted before clearing a jam”, now failed or not in place (threat: Ram drifts down while the operator clears a jam)' });
    expect(first.some((a) => a.ref === 'bowtie-b1')).toBe(false); // effective
    await settle(page, 'sqcdp_board_v1');
    expect(await send()).toHaveLength(first.length); // still open: not added again
    await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('sqcdp_board_v1')); d.actions.find((a) => a.ref === 'bowtie-b7').status = 'done'; localStorage.setItem('sqcdp_board_v1', JSON.stringify(d)); });
    await settle(page, 'sqcdp_board_v1');
    expect(await send()).toHaveLength(first.length + 1);
    expect(errors).toEqual([]);
  });

  test('a DMAIC project raises a change, and is told about the one it already has', async ({ page }) => {
    const errors = await open(page, 'dmaic');
    await page.locator('#btnMoc').click();
    await page.locator('dialog[open] button.primary').click();
    await expect(page.locator('#sentNote')).toContainText('Change request ready');
    await settle(page, 'sqcdp_handoff_v1');
    await page.goto(url('moc'));
    await expect(page.locator('#handoff')).toContainText('sent from the DMAIC project: “Reduce under-pressed bearings at station 20”');
    await page.locator('#handoff').getByRole('button', { name: 'Add to the register' }).click();
    await expect(page.locator('dialog[open]')).toContainText('from the DMAIC project');
    await expect(page.locator('dialog[open]').getByRole('link', { name: 'Open the project' })).toHaveAttribute('href', 'dmaic.html');
    await settle(page, 'sqcdp_moc_v1');
    await page.goto(url('dmaic'));
    await page.locator('#btnMoc').click();
    await expect(page.locator('dialog[open]')).toContainText('This project already has a change: open MOC-');
    expect(errors).toEqual([]);
  });

  test('a Watermelon warning goes to the board as a question, but never the made-up example', async ({ page }) => {
    const errors = await open(page, 'watermelon');
    await page.locator('#lang').selectOption('es');
    await expect(page.locator('#boardBtn')).toBeHidden();
    await page.locator('#data').fill(Array.from({ length: 30 }, (_, i) => (i % 2 ? 95 : 100)).join('\n'));
    await page.locator('#target').fill('90');
    await page.locator('#boardBtn').click();
    await page.locator('#boardBtn').click();
    await expect(page.locator('#boardSay')).toContainText('tablero');
    const q = await queue(page);
    expect(q).toHaveLength(1);
    expect(q[0].row.text).toMatch(/^Ask the team how the measure with a target of 90 is recorded\. Worth asking about: .*always green/);
    await settle(page, 'sqcdp_handoff_v1');
    await page.goto(url('board'));
    await expect(page.locator('#fromHandover')).toContainText('1 item was sent from the Watermelon check');
    expect(errors).toEqual([]);
  });

  test('an open board offers what another tab sends', async ({ page }) => {
    await open(page, 'board');
    const other = await page.context().newPage();
    await open(other, 'bowtie');
    await other.locator('#btnBoard').click();
    await other.locator('dialog[open] button.primary').click();
    await expect(page.locator('#fromHandover')).toContainText('sent from the bowtie');
    await expect(page.locator('#fromHandover')).toHaveCount(1);
  });

  test('the Watermelon check reads files with dates, units and commas, and leaves out what it cannot be sure of', async ({ page }) => {
    await open(page, 'watermelon');
    const read = (x) => page.evaluate((v) => parse(v).values, x);
    expect(await read('date,otd\n2026-12-01,95.1\n2026-12-02,96.4')).toEqual([95.1, 96.4]);
    expect(await read('2026-12-01,"95,1"\n2026-12-02,"96,4"')).toEqual([95.1, 96.4]);
    expect(await read('95 min\n96 min')).toEqual([95, 96]);
    expect(await read('95,96,97')).toEqual([95, 96, 97]);
    expect(await read('1,234,567')).toEqual([1234567]);
    expect(await read('95.1\t\n96\t')).toEqual([95.1, 96]);
    expect(await read('1\t95\n2\t\n3\t96')).toEqual([95, null, 96]);
    expect(await read('2026-12-01,95,88\n2026-12-02,96,87')).toEqual([]);
  });

  test('a handover cannot say carry on as normal beside a known danger', async ({ page }) => {
    await open(page, 'handover');
    const ok = (risk) => page.evaluate((r) => !!window.handover.decode(window.handover.encode([{ place: 1, label: '1', state: 11, prob: [20], risk: r, tried: [70], next: [89] }], 3e7)), risk);
    expect(await ok([53])).toBe(false);
    expect(await ok([50])).toBe(true);
  });
});

test.describe('faults found in the full review', () => {
  const edit = async (page, name, change) => {
    const [d] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => document.querySelector('#btnExport').click())]);
    const data = JSON.parse(fs.readFileSync(await d.path(), 'utf8')); change(data);
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [name, JSON.stringify(data)]);
    await page.reload();
  };
  const saved = (page, key) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);

  test('fault tree probabilities and hours accept a decimal comma, and commas for thousands', async ({ page }) => {
    await open(page, 'fta');
    await page.locator('#outline, #tree').first().waitFor();
    await page.evaluate(() => [...document.querySelectorAll('#outline button')].find((b) => /Strip jams/.test(b.textContent)).click());
    const dlg = page.locator('dialog[open]'), p = dlg.getByLabel(/^Probability \(/);
    for (const [typed, shown] of [['0,05', 'P = 0.05,'], ['0,1%', 'P = 1 × 10⁻³,'], ['1,5e-3', 'P = 1.5 × 10⁻³,'], ['1 in 1,000', 'P = 1 × 10⁻³,']]) {
      await p.fill(typed);
      await expect(dlg).toContainText(shown);
    }
  });

  test('DMAIC reads "Wk 34, 4,6" as 4.6 and refuses what could be read two ways', async ({ page }) => {
    await open(page, 'dmaic');
    await page.locator('#btnData').click();
    const dlg = page.locator('dialog[open]');
    await dlg.getByLabel('Baseline results').fill('Wk 34, 4,6\nWk 35, 5.1');
    await dlg.getByLabel('Results after the change').fill('1,4\n1,8');
    await dlg.locator('button.primary').click();
    await expect(dlg).toBeVisible(); // "1,4" could be 1.4, or a label and a value
    await dlg.getByLabel('Results after the change').fill('1.4\n1.8');
    await dlg.locator('button.primary').click();
    await expect(dlg).toHaveCount(0);
    expect((await saved(page, 'sqcdp_dmaic_v1')).data.map((x) => x.value)).toEqual([4.6, 5.1, 1.4, 1.8]);
    await page.locator('#btnCap').click();
    await dlg.getByLabel('Baseline measurements').fill('12,01 11,98 12\n12,02 11,99 12,00');
    await dlg.locator('button.primary').click();
    expect((await saved(page, 'sqcdp_dmaic_v1')).cap.base).toEqual([[12.01, 11.98, 12], [12.02, 11.99, 12]]);
  });

  test('Red X reads decimal commas between spaces, and still reads comma lists', async ({ page }) => {
    await open(page, 'red-x');
    const dlg = page.locator('dialog[open]');
    for (const [typed, want] of [['35,01 35,02 35,03', [35.01, 35.02, 35.03]], ['35, 36, 37', [35, 36, 37]], ['35,36,37', [35, 36, 37]]]) {
      await page.locator('#h-bc').locator('xpath=../..').getByRole('button', { name: /Edit/ }).click();
      await dlg.getByLabel('B results (Green Y)').fill(typed);
      await dlg.locator('button.primary').click();
      expect((await saved(page, 'sqcdp_redx_v1')).bc.b).toEqual(want);
    }
  });

  test('very uneven data is never called normal', async ({ page }) => {
    await open(page, 'dmaic');
    await edit(page, 'sqcdp_dmaic_v1', (d) => { d.cap.base = Array.from({ length: 600 }, (_, i) => Array.from({ length: 5 }, (_, j) => ((i * 5 + j) % 100 ? (i + j) % 7 : 1e6))); });
    await expect(page.locator('#tCap')).toContainText('< 0.005, not normal');
  });

  test('spending with no budget is shown as a problem, and a day with no output still draws', async ({ page }) => {
    await open(page, 'board');
    await edit(page, 'sqcdp_board_v1', (d) => { d.cost[0].budget = 0; d.days = [{ ...d.days[0], actual: 0, target: 0 }]; });
    await expect(page.locator('#tCost tbody tr').first()).toContainText('No budget');
    await expect(page.locator('#tCost tbody tr').first().locator('.status')).toHaveClass(/bad/);
    expect(await page.evaluate(() => [...document.querySelectorAll('svg *')].filter((e) => [...e.attributes].some((a) => /NaN/.test(a.value))).length)).toBe(0);
  });

  test('an empty bowtie says what to add', async ({ page }) => {
    await open(page, 'bowtie');
    await edit(page, 'sqcdp_bowtie_v1', (d) => { d.threats = []; d.cons = []; });
    await expect(page.locator('#summary')).toContainText('Add threats to the diagram');
    await expect(page.locator('#summary')).toContainText('Add consequences to the diagram');
  });
});

test.describe('imports and saved data that cannot be shown', () => {
  const BROKEN = {
    fta: { meta: {}, nodes: [{ id: 't', parent: null, kind: 'event', gate: 'or', label: 'T' }, { id: 'a', parent: 'b', kind: 'event', gate: 'or', label: 'A' }, { id: 'b', parent: 'a', kind: 'event', gate: 'and', label: 'B' }, { id: 'c', parent: 't', kind: 'basic', code: 'B1', label: 'C', p: 0.1 }] },
    fmea: { meta: {}, rows: [null, { mode: 'x' }] },
  };
  const KEYS = { fta: 'sqcdp_fta_v1', fmea: 'sqcdp_fmea_v1' };
  for (const name of Object.keys(BROKEN)) {
    test(`${name}.html refuses an import it cannot show and saves nothing`, async ({ page }, info) => {
      const errors = await open(page, name);
      const file = info.outputPath('broken.json');
      require('fs').writeFileSync(file, JSON.stringify(BROKEN[name]));
      await page.locator('input[type=file]').setInputFiles(file);
      // Both answer inside their File and data menu.
      await expect(page.locator('#fMsg')).toContainText('nothing was changed');
      expect(await page.evaluate((k) => localStorage.getItem(k), KEYS[name])).toBeNull();
      expect(errors).toEqual([]);
    });

    test(`${name}.html falls back to the example when saved data cannot be shown`, async ({ page }) => {
      await seed(page, KEYS[name], JSON.stringify(BROKEN[name]));
      const errors = await open(page, name);
      await expect(page.locator('.banner').first()).toContainText('could not be shown, so the example is shown instead');
      expect(errors).toEqual([]);
      const kept = await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k + '-unreadable-')).length, KEYS[name]);
      expect(kept).toBe(1);
    });
  }

  test('fta.html caps a voting gate with too many combinations', async ({ page }, info) => {
    await open(page, 'fta');
    const nodes = [{ id: 't', parent: null, kind: 'event', gate: 'vote', k: 10, label: 'Ten of twenty' }];
    for (let i = 0; i < 20; i++) nodes.push({ id: 'b' + i, parent: 't', kind: 'basic', code: 'B' + (i + 1), label: 'e' + i, p: 0.01 });
    const file = info.outputPath('vote.json');
    require('fs').writeFileSync(file, JSON.stringify({ meta: {}, nodes }));
    const t0 = Date.now();
    await page.locator('input[type=file]').setInputFiles(file);
    await expect(page.locator('#warn')).toContainText('more than 500 combinations of inputs', { timeout: 15000 });
    expect(Date.now() - t0).toBeLessThan(15000);
    // The editor refuses the same gate.
    await page.locator('#btnTop').click();
    const dlg = page.locator('dialog[open]');
    await dlg.getByLabel('k: inputs needed').fill('9');
    await dlg.locator('button.primary').click();
    await expect(dlg).toHaveCount(1);
    expect(await dlg.getByLabel('k: inputs needed').evaluate((e) => e.validationMessage)).toContain('167,960 combinations');
  });
});

test.describe('smaller fixes', () => {
  test('fmea.html counts an action as overdue against today, not the review date', async ({ page }) => {
    await open(page, 'fmea');
    await expect(page.locator('#summary')).toContainText('Overdue actions0');
    // Two open actions fall due on 12 and 18 Dec, both after the FMEA's 30 Nov review date.
    await page.clock.setFixedTime(new Date('2026-12-20T09:00:00Z'));
    await page.reload();
    await expect(page.locator('#summary')).toContainText('Overdue actions2');
  });

  test('bowtie.html labels each consequence in the diagram as in the risk matrix', async ({ page }) => {
    await open(page, 'bowtie');
    await expect(page.locator('.bt .ctagt')).toHaveText(['C1', 'C2', 'C3']);
  });
});

test.describe('undo', () => {
  test('fmea.html: undo puts back a deleted row', async ({ page }) => {
    await open(page, 'fmea');
    const undoBtn = page.locator('#btnUndo');
    await expect(undoBtn).toBeDisabled();
    const rows = page.locator('table.fmea tbody tr');
    const n = await rows.count();
    await page.getByRole('button', { name: 'Edit 50 Pack: Short count' }).click();
    await page.locator('dialog[open]').getByRole('button', { name: 'Delete' }).click();
    await expect(rows).toHaveCount(n - 1);
    await expect(page.locator('#undoNote')).toContainText('Deleted the failure mode “Short count”');
    await undoBtn.click();
    await expect(rows).toHaveCount(n);
    await expect(page.locator('main')).toContainText('Short count');
    await expect(undoBtn).toBeDisabled();
    // the restored data is what is saved
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('sqcdp_fmea_v1')).rows.length);
    expect(saved).toBe(n);
  });

  test('fta.html: Ctrl+Z undoes the last change, but not while typing in a field', async ({ page }) => {
    await open(page, 'fta');
    const dlg = page.locator('dialog[open]');
    await page.locator('#btnMeta').click();
    await dlg.getByLabel('Title').fill('Renamed tree');
    await dlg.locator('button.primary').click();
    await expect(page.locator('h1')).toHaveText('Renamed tree');
    await page.locator('#btnMeta').click();
    await dlg.getByLabel('Title').press('Control+z');
    await dlg.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.locator('h1')).toHaveText('Renamed tree');
    await page.locator('body').press('Control+z');
    await expect(page.locator('h1')).toHaveText('Fault tree analysis');
  });

  test('board.html: choosing another problem is not a change to undo', async ({ page }) => {
    await open(page, 'board');
    await page.locator('#rcaSel').selectOption({ index: 1 });
    await expect(page.locator('#btnUndo')).toBeDisabled();
  });
});

test.describe('moc.html keeps risky changes in view', () => {
  const KEYS = ['safety', 'quality', 'delivery', 'cost', 'people', 'environment', 'customer', 'compliance'];
  const ap = (role, decision, conditions) => ({ role, name: 'A. Person', decision, conditions: conditions || '', date: decision ? '2026-11-19' : '' });
  const act = (text, due, pre, done) => ({ text, owner: '', due, pre, done: done || '' });
  // An assessed and approved change; each test overrides what it needs.
  const change = (o) => Object.assign({ id: 'MOC-001', title: 'Test change', desc: 'As approved', reason: 'A reason', type: 'Process', owner: 'A. Person', wanted: '2026-12-10', kind: 'permanent',
    impacts: Object.fromEntries(KEYS.map((k) => [k, { a: 'no', note: '' }])), risk: 'L', approvals: [ap('Quality', 'approved')], actions: [] }, o);
  async function load(page, ...changes) {
    await open(page, 'moc');
    await page.locator('#fileImport').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ version: 1, meta: {}, changes })) });
    await expect(page.locator('#regTable tbody tr')).toHaveCount(changes.length);
  }
  const row = (page, id = 'MOC-001') => page.locator('#regTable tbody tr').filter({ has: page.locator('td:first-child', { hasText: id }) });
  const view = (page, id = 'MOC-001') => page.getByRole('button', { name: new RegExp('^Open ' + id + ':') }).click();
  const dlg = (page) => page.locator('dialog[open]');
  const button = (page, name) => dlg(page).getByRole('button', { name, exact: true });
  const edit = async (page, section) => { await view(page); await button(page, 'Edit ' + section).click(); };
  const count = (page, tile) => page.locator('.summary .tile', { hasText: tile }).locator('.val');
  const stage = (page, id) => row(page, id).locator('td').nth(5);

  test('a change rejected after going live stays Live and late until its reversal is recorded', async ({ page }) => {
    await load(page, change({ kind: 'emergency', live: '2026-11-18', approvals: [ap('Quality', 'rejected', 'Guarding not proved')], review: { worked: 'yes', date: '2026-11-25' } }));
    await expect(stage(page)).toHaveText('Live');
    await expect(row(page).locator('.status.bad')).toContainText('Rejected by Quality on 19 Nov but still live: reverse it');
    await expect(count(page, 'Open changes')).toHaveText('1');
    await expect(count(page, 'Overdue')).toHaveText('1');
    await page.getByLabel('Only overdue or blocked').check();
    await expect(row(page)).toHaveCount(1);
    await view(page);
    await expect(dlg(page)).not.toContainText('cannot go live');
    await button(page, 'Edit close-out').click();
    await dlg(page).getByLabel('Reversed on').fill('2026-12-01');
    await button(page, 'Save').click();
    await expect(dlg(page)).toContainText('reversed on 1 Dec 2026');
    await dlg(page).getByRole('button', { name: 'Close', exact: true }).first().click();
    await page.getByLabel('Only overdue or blocked').uncheck();
    await expect(stage(page)).toHaveText('Rejected');
    await expect(count(page, 'Overdue')).toHaveText('0');
  });

  test('a live change can only be withdrawn with the date it was reversed', async ({ page }) => {
    await load(page, change({ live: '2026-11-20' }), change({ id: 'MOC-002', live: '2026-11-20', withdrawn: '2026-11-25' }));
    await expect(stage(page, 'MOC-002')).toHaveText('Live');   // from an older backup, with no reversal
    await expect(row(page, 'MOC-002').locator('.status.bad')).toContainText('Withdrawn on 25 Nov but still live');
    await view(page);
    await button(page, 'Withdraw').click();
    await dlg(page).getByLabel('Reason for withdrawing').fill('Did not help');
    await button(page, 'Withdraw the change').click();
    const rev = dlg(page).getByLabel('Reversed on');
    expect(await rev.evaluate((i) => i.validationMessage)).toBe('Give the date the change was reversed.');
    await rev.fill('2026-11-30');
    await button(page, 'Withdraw the change').click();
    await expect(dlg(page)).toContainText('Live from 20 Nov 2026, reversed on 30 Nov 2026');
    await expect(stage(page)).toHaveText('Withdrawn');
  });

  test('a needed customer approval blocks going live, whenever the flag was set', async ({ page }) => {
    await load(page, change({}), change({ id: 'MOC-002', customer: true }), change({ id: 'MOC-003', customer: true, live: '2026-11-20' }));
    await expect(row(page, 'MOC-002')).toContainText('Waiting on Customer approval');   // flagged in a backup, with no Customer row
    await expect(row(page, 'MOC-003')).toContainText('Approvals missing since going live: waiting on Customer');
    await edit(page, 'assess');
    await dlg(page).getByLabel('Customer approval needed').check();
    await button(page, 'Save').click();
    await expect(dlg(page)).toContainText('Quality: Approved');   // the flag alone does not clear the others
    await expect(dlg(page)).toContainText('Customer: Not yet');
    await expect(button(page, 'Mark Live')).toBeDisabled();
    await button(page, 'Edit approve').click();
    await expect(dlg(page).getByLabel('Role, row 2')).toHaveValue('Customer');
    await dlg(page).getByLabel('Decision, row 2').selectOption('approved');
    await button(page, 'Save').click();
    await expect(button(page, 'Mark Live')).toBeEnabled();
  });

  test('changing the risk after approval asks, then clears the approvals; going back keeps them', async ({ page }) => {
    await load(page, change({ approvals: [ap('Quality', 'approved'), ap('Production', 'conditions', 'Day shift only')] }));
    await edit(page, 'assess');
    await dlg(page).getByLabel('Overall risk').selectOption('H');
    let asked = '';
    page.once('dialog', (d) => { asked = d.message(); d.dismiss(); });
    await button(page, 'Save').click();
    expect(asked).toContain('Saving clears the approvals from Quality and Production');
    await button(page, 'Cancel').click();
    await expect(dlg(page)).toContainText('Overall risk: Low');
    await expect(dlg(page)).toContainText('Quality: Approved');
    await button(page, 'Edit assess').click();
    await dlg(page).getByLabel('Overall risk').selectOption('H');
    page.once('dialog', (d) => d.accept());
    await button(page, 'Save').click();
    await expect(dlg(page)).toContainText('Overall risk: High');
    await expect(dlg(page)).toContainText('Quality: Not yet, A. Person');
    await expect(dlg(page)).not.toContainText('Day shift only');
    await expect(button(page, 'Mark Live')).toBeDisabled();
  });

  test('changing the description clears approvals, but a rejection and small edits do not', async ({ page }) => {
    await load(page, change({ approvals: [ap('Quality', 'approved'), ap('Production', 'rejected', 'Too risky')] }));
    let asked = 0;
    page.on('dialog', (d) => { asked++; d.accept(); });
    await edit(page, 'raise');
    await dlg(page).getByLabel('Owner').fill('B. Person');
    await button(page, 'Save').click();
    await expect(dlg(page)).toContainText('B. Person');
    expect(asked).toBe(0);
    await button(page, 'Edit raise').click();
    await dlg(page).getByLabel('What is changing').fill('Something else');
    await button(page, 'Save').click();
    await expect(dlg(page)).toContainText('Quality: Not yet');
    await expect(dlg(page)).toContainText('Production: Rejected');
    expect(asked).toBe(1);
  });

  test('a temporary change stays open until its permanent change is live', async ({ page }) => {
    const temp = (n, to) => change({ id: 'MOC-00' + n, kind: 'temporary', end: '2026-11-28', live: '2026-11-10', review: { worked: 'yes', date: '2026-11-27' }, madePermanent: to });
    await load(page, temp(1, 'MOC-005'), temp(2, 'MOC-006'), temp(3, 'MOC-007'), temp(4, 'MOC-099'),
      change({ id: 'MOC-005' }), change({ id: 'MOC-006', approvals: [ap('Quality', 'rejected')] }), change({ id: 'MOC-007', live: '2026-11-28' }));
    await expect(row(page, 'MOC-001').locator('.status.bad')).toContainText('Reverse it or get MOC-005 live by 28 Nov');
    await expect(row(page, 'MOC-002').locator('.status.bad')).toContainText('Reverse it or make it permanent by 28 Nov');
    await expect(stage(page, 'MOC-003')).toHaveText('Closed');
    await expect(stage(page, 'MOC-004')).toHaveText('Live');   // its permanent change was deleted
    await view(page, 'MOC-001');
    await expect(dlg(page)).toContainText('Made permanent as MOC-005, which is not live yet');
    await expect(button(page, 'Make permanent')).toHaveCount(0);
    await dlg(page).getByRole('button', { name: 'Close', exact: true }).first().click();
    await view(page, 'MOC-002');
    await expect(dlg(page)).toContainText('Made permanent as MOC-006, which was rejected');
    await button(page, 'Make permanent').click();
    await expect(dlg(page)).toContainText('Made MOC-002 permanent as MOC-008');
  });

  test('a planned reversal date is refused, and one in a backup does not close the change', async ({ page }) => {
    await load(page, change({ kind: 'temporary', end: '2026-12-20', live: '2026-11-10', reversed: '2026-12-20', review: { worked: 'yes', date: '2026-11-30' } }));
    await expect(stage(page)).toHaveText('Live');
    await edit(page, 'close-out');
    await button(page, 'Save').click();
    const rev = dlg(page).getByLabel('Reversed on');
    expect(await rev.evaluate((i) => i.validationMessage)).toBe('Give the date it was reversed, not a planned date.');
    await rev.fill('2026-12-01');
    await button(page, 'Save').click();
    await expect(stage(page)).toHaveText('Closed');
  });

  test('an overdue action shows while a change waits for approval', async ({ page }) => {
    const late = act('Update the checklist', '2026-11-20', true);
    await load(page, change({ approvals: [ap('Quality', '')], actions: [late] }), change({ id: 'MOC-002', kind: 'emergency', live: '2026-11-30', approvals: [ap('Quality', '')], actions: [act('Tell the shifts', '2026-11-30', false)] }));
    await expect(row(page).locator('.status.bad')).toContainText('Update the checklist, overdue since 20 Nov. Waiting on Quality approval');
    await expect(row(page, 'MOC-002').locator('.status.bad')).toContainText('Tell the shifts, overdue since 30 Nov. Approve after the fact by 7 Dec');
    await expect(count(page, 'Overdue')).toHaveText('2');
    await expect(count(page, 'Awaiting approval')).toHaveText('2');
  });

  test('a change cannot be closed with an after-go-live action open', async ({ page }) => {
    const open_ = act('Tell the customer', '2026-12-10', false);
    await load(page, change({ live: '2026-11-20', actions: [open_] }), change({ id: 'MOC-002', live: '2026-11-01', actions: [open_], review: { worked: 'yes', date: '2026-11-30' } }));
    await expect(row(page, 'MOC-002').locator('.status.bad')).toContainText('Closed with missing records: Tell the customer (not done)');
    await edit(page, 'close-out');
    await dlg(page).getByLabel('Did it work?').selectOption('yes');
    await button(page, 'Save').click();
    await expect(dlg(page)).toContainText('Record these before closing: Tell the customer (not done)');
  });

  test('an emergency change that can go live is not told to wait for approval', async ({ page }) => {
    await load(page, change({ kind: 'emergency', approvals: [ap('Quality', '')] }), change({ id: 'MOC-002', kind: 'emergency', approvals: [], actions: [act('Function test', '2026-12-02', true)] }));
    await expect(row(page)).toContainText('Ready for the pre-start check; approval can follow within 7 days of going live');
    await expect(row(page, 'MOC-002')).toContainText('1 pre-start action open; next: Function test by 2 Dec');
    await view(page);
    await expect(button(page, 'Mark Live')).toBeEnabled();
  });

  test('an old rejection reason is not printed or kept beside an approval', async ({ page }) => {
    await load(page, change({ approvals: [ap('Quality', 'approved', 'Old reason'), ap('Production', 'rejected', 'Second reason')] }));
    await page.evaluate(() => { window.print = () => { window.__txt = document.getElementById('printArea').innerText; }; });
    await view(page);
    await button(page, 'Print this change').click();
    const txt = await page.evaluate(() => window.__txt);
    expect(txt).not.toContain('Old reason');
    expect(txt).toContain('Second reason');
    await button(page, 'Edit approve').click();
    await dlg(page).getByLabel('Decision, row 2').selectOption('approved');
    await button(page, 'Save').click();
    const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('sqcdp_moc_v1')).changes[0].approvals.map((a) => a.conditions));
    expect(kept).toEqual(['', '']);
  });

  test('the print area stays filled after print() returns, and clears when printing ends or at the next tap', async ({ page }) => {
    await load(page, change({}));
    await page.evaluate(() => { window.print = () => {}; });
    const state = () => page.evaluate(() => [document.body.classList.contains('print-one'), document.getElementById('printArea').textContent.includes('Test change')]);
    await view(page);
    await button(page, 'Print this change').click();
    expect(await state()).toEqual([true, true]);
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    expect(await state()).toEqual([false, false]);
    await button(page, 'Print this change').click();
    expect(await state()).toEqual([true, true]);
    await dlg(page).locator('.moc-next').click();
    expect(await state()).toEqual([false, false]);
  });

  test('the CSV is marked as UTF-8 so Excel shows symbols correctly', async ({ page }) => {
    await load(page, change({ title: 'Raise oven to 180 °C ± 5' }));
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-csv=regTable]')]);
    const raw = fs.readFileSync(await dl.path());
    expect([...raw.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(raw.toString('utf8')).toContain('180 °C ± 5');
  });
});

test.describe('board.html AI initiatives', () => {
  const row = (page, name) => page.locator('#tAi tbody tr', { hasText: name });

  test('flags each initiative against its approval, checks and results', async ({ page }) => {
    const errors = await open(page, 'board');
    const roll = page.locator('#aiRoll');
    await expect(roll).toContainText('3 of 5 (60%)');
    await expect(roll).toContainText('1 action needed');
    await expect(roll).toContainText('1 to watch');
    await expect(row(page, 'Automatic reorder')).toContainText('Acts on its own with no approver, risk assessment, output check');
    const handover = row(page, 'Shift handover summary');
    await expect(handover).toContainText('No approver, risk assessment');
    await expect(handover).toContainText('No finance review after 6 months in use');
    await expect(handover).toContainText('Review overdue since 20 Nov');
    await expect(handover).toContainText('Target met');
    await expect(row(page, 'Vision check')).toContainText('Better, short of target');
    await expect(row(page, 'Predicting press 3')).toContainText('Not measured yet');
    expect(errors).toEqual([]);
  });

  test('filling in the approval clears the red flag, and undo brings it back', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 }); // the table; narrower screens show the same as cards
    await open(page, 'board');
    await row(page, 'Automatic reorder').getByRole('button', { name: /^Edit/ }).click();
    const dlg = page.locator('#dlg');
    await dlg.getByLabel('Approved by').fill('Operations manager');
    await dlg.getByLabel('Risk assessment date').fill('2026-11-25');
    await dlg.getByLabel('Who checks its output, and how').fill('Planner approves each order');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await expect(row(page, 'Automatic reorder')).toContainText('None');
    await expect(page.locator('#aiRoll')).not.toContainText('action needed');
    await page.click('#btnUndo');
    await expect(row(page, 'Automatic reorder')).toContainText('Acts on its own');
  });

  test('a new initiative needs a name, and is saved in the browser', async ({ page }) => {
    await open(page, 'board');
    await page.click('#aiNew');
    const dlg = page.locator('#dlg');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await expect(dlg).toBeVisible();
    await dlg.getByLabel('Initiative').fill('Scrap reason photos sorted by AI');
    await dlg.getByLabel('Stage').selectOption('use');
    await dlg.getByLabel('How far it acts on its own').selectOption('rules');
    await dlg.getByRole('button', { name: 'Save' }).click();
    const r = row(page, 'Scrap reason photos');
    await expect(r).toContainText('Acts on its own with no approver, risk assessment, output check');
    await expect(r).toContainText('No baseline to measure against');
    await expect(page.locator('#aiRoll')).toContainText('6');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('sqcdp_board_v1')).ai.items.length);
    expect(saved).toBe(6);
  });

  test('an 8D raised from an initiative links back to it', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 }); // the table; narrower screens show the same as cards
    await open(page, 'board');
    await row(page, 'Automatic reorder').getByRole('button', { name: 'Raise an 8D' }).click();
    const dlg = page.locator('#dlg');
    await expect(dlg.getByLabel('8D title')).toHaveValue('AI initiative: Automatic reorder of line consumables: ');
    await dlg.getByLabel('8D title').fill('AI initiative: Automatic reorder of line consumables: 400 boxes of gloves ordered twice');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('#d8Body')).toContainText('Raised from the AI initiative');
    await expect(row(page, 'Automatic reorder').getByRole('button', { name: 'Open its 8D' })).toBeVisible();
  });

  test('saved initiatives with missing or unknown fields still show', async ({ page }) => {
    await seed(page, 'sqcdp_board_v1', JSON.stringify({ meta: { title: 'Board', date: '2026-11-30' }, days: [], ai: { items: [{ name: 'Old record', stage: 'live', autonomy: 'robot' }, null] } }));
    const errors = await open(page, 'board');
    await expect(row(page, 'Old record')).toContainText('Idea');
    await expect(row(page, 'Old record')).toContainText('Suggests only');
    expect(errors).toEqual([]);
  });
});

test.describe('board.html AI initiatives: review fixes', () => {
  const KEY = 'sqcdp_board_v1';
  const item = (o) => Object.assign({ id: 'ai-1', name: 'Test tool', pillar: 'Q', owner: 'A. Person', stage: 'use', change: 'faster', autonomy: 'draft', approver: 'B. Person', risk: '2026-01-10', checker: 'C. Person', data: '',
    metric: 'Defects', unit: '', baseline: 4, target: 0, actual: 1, better: 'lower', since: '2026-10-01', finance: '', review: '', notes: '' }, o);
  const board = (items, more) => JSON.stringify(Object.assign({ meta: { title: 'Board', date: '2026-11-30' }, days: [], ai: { items } }, more));
  const row = (page, name) => page.locator('#tAi tbody tr', { hasText: name || 'Test tool' });
  async function show(page, items, more) { await seed(page, KEY, board(items, more)); const errors = await open(page, 'board'); expect(errors).toEqual([]); }

  test('a board saved or exported before the panel existed starts with an empty register', async ({ page }) => {
    const old = JSON.stringify({ meta: { title: 'My line', date: '2026-11-30' }, days: [] });
    await seed(page, KEY, old);
    await open(page, 'board');
    await expect(page.locator('#tAi')).toContainText('No AI initiatives yet');
    await page.locator('#btnReset').evaluate((b) => { window.confirm = () => true; b.click(); });
    await expect(page.locator('#tAi tbody tr')).toHaveCount(5);
    await page.locator('#fileImport').setInputFiles({ name: 'old.json', mimeType: 'application/json', buffer: Buffer.from(old) });
    await expect(page.locator('#tAi')).toContainText('No AI initiatives yet');
  });

  test('a planned date does not clear a flag or count as a finance review', async ({ page }) => {
    await show(page, [item({ stage: 'pilot', autonomy: 'end', risk: '2027-03-01' }), item({ id: 'ai-2', name: 'Long running', since: '2026-02-01', finance: '2027-06-01' })]);
    await expect(row(page).locator('.status.bad')).toContainText('Acts on its own with no completed risk assessment');
    await expect(row(page)).toContainText('Risk assessment: 1 Mar 2027 (planned)');
    await expect(row(page, 'Long running')).toContainText('No finance review after 6 months in use');
    await expect(row(page, 'Long running')).toContainText('1 Jun 2027 (planned)');
    await expect(page.locator('#aiRoll')).toContainText('0 of 1in use have had a finance review');
  });

  test('a tool in use with no in-use date is flagged', async ({ page }) => {
    await show(page, [item({ since: '' }), item({ id: 'ai-2', name: 'Pilot tool', stage: 'pilot', since: '' })]);
    await expect(row(page).locator('.ai-flags')).toHaveText(/No in-use date/);
    await expect(row(page, 'Pilot tool').locator('.ai-flags')).toHaveText(/None/);
  });

  test('figures keep the precision entered, and show without a measure name', async ({ page }) => {
    await show(page, [item({ metric: '', unit: '%', baseline: 0.04, actual: 0.02, target: 0.01 })]);
    await expect(row(page)).toContainText('Measure not named (lower is better)');
    await expect(row(page)).toContainText('0.04% → 0.02%, target 0.01%');
  });

  test('another 8D can be raised, and the open one is offered before a closed one', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 }); // the table; narrower screens show the same as cards
    const d8 = (title, status) => ({ title, pillar: 'Q', aiId: 'ai-1', steps: Array.from({ length: 8 }, () => ({ status, owner: '', due: '', notes: '' })) });
    await show(page, [item({})], { d8: { sel: 0, items: [d8('First problem', 'done')] } });
    await expect(row(page).getByRole('button', { name: 'Open closed 8D' })).toBeVisible();
    await row(page).getByRole('button', { name: 'Raise another 8D' }).click();
    await page.locator('#dlg').getByLabel('8D title').fill('Second problem');
    await page.locator('#dlg').getByRole('button', { name: 'Save' }).click();
    const list = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).d8.items.map((x) => [x.title, x.aiId]), KEY);
    expect(list).toEqual([['First problem', 'ai-1'], ['Second problem', 'ai-1']]);
    await page.locator('#d8Sel').selectOption('0');
    await row(page).getByRole('button', { name: 'Open its 8D' }).click();
    await expect(page.locator('#d8Sel')).toHaveValue('1');
  });

  for (const width of [1440, 1280, 820, 390]) {
    test(`shows every flag without sideways scrolling, with 44px buttons and 12px text, at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, 'board');
      await expect(page.locator('#ai .status.bad:visible', { hasText: 'Acts on its own' })).toHaveCount(1);
      await expect(page.locator('#ai .ai-card:visible')).toHaveCount(width > 1420 ? 0 : 5);
      const bad = await page.evaluate(() => {
        const out = [], card = document.querySelector('#ai').getBoundingClientRect();
        for (const e of document.querySelectorAll('#ai *')) {
          if (!e.offsetParent || e.classList.contains('skip')) continue;
          const b = e.getBoundingClientRect();
          if (b.right > card.right + 0.5) out.push('past the edge: ' + e.textContent.slice(0, 30));
          if ((e.tagName === 'BUTTON' || e.classList.contains('btn')) && (b.height < 44 || b.width < 44)) out.push('small button: ' + e.textContent);
          if (parseFloat(getComputedStyle(e).fontSize) < 12) out.push('small text: ' + e.textContent.slice(0, 30));
        }
        return out;
      });
      expect(bad).toEqual([]);
    });
  }

  test('the cards offer the same buttons and links as the table', async ({ page }) => {
    await open(page, 'board');
    const all = (root) => page.locator(root).evaluateAll((l) => l.map((r) => [...r.querySelectorAll('button, a')].map((e) => e.textContent.trim()).sort()));
    const cards = await all('#aiCards .ai-card');
    expect(cards.flat().length).toBeGreaterThan(5);
    expect(cards).toEqual(await all('#tAi tbody tr'));
  });

  test('prints as cards with every flag inside the page', async ({ page }) => {
    await open(page, 'board');
    await page.setViewportSize({ width: 718, height: 1000 });
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('#aiWrap')).toBeHidden();
    await expect(page.locator('#aiCards .ai-card')).toHaveCount(5);
    await expect(page.locator('#aiCards .status.bad')).toBeVisible();
    const over = await page.locator('#aiCards').evaluate((n) => [...n.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > 718).length);
    expect(over).toBe(0);
  });

  for (const width of [1280, 390]) {
    test(`focus goes back to the initiative after saving, and to New after deleting, at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, 'board');
      const btn = page.locator('#ai').getByRole('button', { name: 'Edit Automatic reorder of line consumables' });
      await btn.focus();
      await page.keyboard.press('Enter');
      await page.locator('#dlg').getByLabel('Owner').fill('New owner');
      await page.locator('#dlg').getByRole('button', { name: 'Save' }).click();
      await expect(btn).toBeFocused();
      page.once('dialog', (d) => d.accept());
      await btn.click();
      await page.locator('#dlg').getByRole('button', { name: 'Delete' }).click();
      await expect(page.locator('#aiNew')).toBeFocused();
    });
  }

  test('the CSV is the same on a phone as on a wide screen, and marked as UTF-8', async ({ page }) => {
    await open(page, 'board');
    const csv = async () => { const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-csv=tAi]')]); return fs.readFileSync(await dl.path(), 'utf8'); };
    const wide = await csv();
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await csv()).toBe(wide);
    expect(wide.charCodeAt(0)).toBe(0xfeff);
    await expect(page.locator('#aiWrap')).toBeHidden();
  });
});

test('index.html: the change log stays on the page however soon the page starts', async ({ page }) => {
  const errors = await open(page, 'index');
  /* The page clears #root when it starts, so the log must be outside it. */
  await expect(page.locator('#rmLogBox')).toHaveCount(1);
  await expect(page.locator('#root #rmLogBox')).toHaveCount(0);
  expect(await page.evaluate(() => document.getElementById('root').nextElementSibling.id)).toBe('rmLogBox');
  expect(errors).toEqual([]);
});

test('index.html: the before-and-after figures stay inside their cards', async ({ page }) => {
  const errors = await open(page, 'index');
  await expect(page.getByText('36%→86.6%', { exact: true })).toBeVisible();
  for (const width of [320, 360, 390, 768, 1024, 1280, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const room = await page.evaluate(() => ['43%→92%', '36%→86.6%', '70%→98.8%'].map((t) => {
      const fig = [...document.querySelectorAll('#root div')].find((e) => !e.children.length && e.textContent === t);
      const text = document.createRange(); text.selectNodeContents(fig);
      return Math.round(fig.parentElement.getBoundingClientRect().right - text.getBoundingClientRect().right);
    }));
    for (const r of room) expect(r, `${width}px: ${room}`).toBeGreaterThanOrEqual(2);
  }
  expect(errors).toEqual([]);
});

test.describe('index.html: the Overview in 3D', () => {
  const bar = (page, name) => page.locator(`.sq3d-bar [aria-label="${name}"]`);
  const front = (page) => page.locator('.sq3d-slab[aria-hidden=false]');
  const open3d = async (page) => { const errors = await open(page, 'index'); await page.getByRole('button', { name: '3D view' }).click(); return errors; };

  test('shows every Overview figure, turns to a pillar and opens it', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = await open3d(page);
    await expect(page.locator('.sq3d-slab')).toHaveCount(5);
    const on3d = await page.locator('.sq3d').innerText();
    for (const f of ['43%→92%', '324', '99.7%', '36%→86.6%', '70%→98.8%', '17.7%', '40%', '108', '44.6%', 'My own figure, not verified']) expect(on3d).toContain(f);
    await expect(front(page)).toHaveAttribute('data-pillar', 'S');
    await bar(page, 'Previous pillar').click();
    await expect(front(page)).toHaveAttribute('data-pillar', 'P');
    await bar(page, 'Next pillar').click();
    await bar(page, 'Cost').click();
    await expect(bar(page, 'Cost')).toHaveAttribute('aria-pressed', 'true');
    await expect(front(page)).toHaveAttribute('data-pillar', 'C');
    // Only the panel at the front can be reached with the Tab key.
    await expect(page.locator('.sq3d-open[tabindex="0"]')).toHaveText('Open Cost');
    await page.locator('.sq3d-open[tabindex="0"]').click();
    await expect(page.locator('.sqcdp-tab[aria-current]')).toContainText(/cost/i);
    expect(errors).toEqual([]);
  });

  test('a panel that is clicked floats nearer, and its page opens once it has arrived', async ({ page }) => {
    const errors = await open3d(page), tab = page.locator('.sqcdp-tab[aria-current]');
    const fly = (p) => page.locator(`.sq3d-slab[data-pillar=${p}]`).evaluate((n) => +n.style.getPropertyValue('--fly'));
    await page.locator('.sq3d-slab[data-pillar=Q]').dispatchEvent('click');
    await expect(front(page)).toHaveAttribute('data-pillar', 'Q');
    await expect.poll(() => fly('Q')).toBe(0.4);
    await expect(tab).toContainText(/overview/i);
    // Turning away sets it down, and calls off a page that was about to open.
    await page.evaluate(() => { document.querySelector('.sq3d-open[tabindex="0"]').click(); document.querySelector('.sq3d-bar [aria-label=Cost]').click(); });
    await expect.poll(() => fly('Q')).toBe(0);
    await page.waitForTimeout(1000);
    await expect(tab).toContainText(/overview/i);
    // Clicked anywhere, the front panel comes to the reader before its page opens.
    const early = await page.evaluate(() => { document.querySelector('.sq3d-slab[data-pillar=C]').click(); return document.querySelectorAll('.sq3d').length; });
    expect(early).toBe(1);
    await expect(tab).toContainText(/cost/i);
    expect(errors).toEqual([]);
  });

  test('dragging turns it by one, and does not open a pillar', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open3d(page);
    await page.locator('.sq3d').scrollIntoViewIfNeeded();
    const b = await page.locator('.sq3d-open[tabindex="0"]').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x - 120, y, { steps: 4 }); await page.mouse.up();
    await expect(front(page)).toHaveAttribute('data-pillar', 'Q');
    await expect(page.locator('.sqcdp-tab[aria-current]')).toContainText(/overview/i);
  });

  test('the figures stay inside the panels, and nothing scrolls sideways', async ({ page }) => {
    await open3d(page);
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      const bad = await page.locator('.sq3d-front').evaluateAll((n) => n.filter((f) => {
        const b = f.querySelector('.sq3d-open'), last = b.previousElementSibling;
        return f.scrollWidth > f.clientWidth || f.scrollHeight > f.clientHeight || last.offsetTop + last.offsetHeight > b.offsetTop || b.offsetHeight < 44;
      }).map((f) => f.innerText));
      expect(bad, `${width}px`).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  });

  test('it opens flat, remembers 3D, and prints flat', async ({ page }) => {
    await open(page, 'index');
    const flat = page.getByText('Jump to a Pillar');
    await expect(flat).toBeVisible();
    await expect(page.locator('.sq3d')).toHaveCount(0);
    await page.getByRole('button', { name: '3D view' }).click();
    await expect(flat).toBeHidden();
    await page.reload();
    await expect(page.locator('.sq3d-slab')).toHaveCount(5);
    await page.emulateMedia({ media: 'print' });
    await expect(flat).toBeVisible();
    await expect(page.locator('.sq3d')).toBeHidden();
    await page.emulateMedia({ media: 'screen' });
    await page.getByRole('button', { name: 'Flat view' }).click();
    await expect(flat).toBeVisible();
  });
});

test.describe('board.html in 3D', () => {
  const front = (page) => page.locator('.r3-slab[aria-hidden=false]');
  const pick = (page, name) => page.locator(`.r3-bar [aria-label="${name}"]`);
  const open3d = async (page) => { const errors = await open(page, 'board'); await page.locator('#btn3d').click(); return errors; };

  test('shows the same statuses and figures as the tiles', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = await open(page, 'board');
    const read = (sel) => page.locator(sel).evaluateAll((n) => n.map((x) => x.textContent));
    const tiles = [await read('#letters .val'), await read('#letters .sub'), await read('#letters .status')];
    await page.locator('#btn3d').click();
    await expect(page.locator('#btn3d')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#letters')).toBeHidden();
    expect([await read('.r3-val'), await read('.r3-slab .r3-val + .r3-sub'), await read('.r3-head .status')]).toEqual(tiles);
    await expect(front(page)).toHaveClass(/p-s/);
    await pick(page, 'Previous letter').click();
    await expect(front(page)).toHaveClass(/p-p/);
    await pick(page, 'Delivery').click();
    await expect(front(page)).toHaveClass(/p-d/);
    await expect(front(page).locator('.m-pic svg')).toBeVisible();
    await expect(page.locator('.r3-go[tabindex="0"]')).toHaveText('Open the Delivery charts');
    // No id is used twice, as the charts are copied onto the panels.
    expect(await page.evaluate(() => { const ids = [...document.querySelectorAll('[id]')].map((n) => n.id); return ids.filter((x, i) => ids.indexOf(x) !== i); })).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('follows a change to the board without turning back', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open3d(page);
    await pick(page, 'Cost').click();
    await expect(page.locator('.r3-slab.p-s .cross .near')).toHaveCount(2);
    await page.locator('#cross button.near').first().click();
    await expect(page.locator('.r3-slab.p-s .cross .near')).toHaveCount(1);
    await expect(front(page)).toHaveClass(/p-c/);
  });

  const order = (page) => page.locator('#board > .pillars > section').evaluateAll((n) => n.map((x) => x.querySelector('h2').textContent));

  test('clicking a panel brings it to the front, and clicking it again opens its own charts in the view', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = await open3d(page);
    const was = await order(page), box = page.locator('.r3-open');
    await page.locator('.r3-slab.p-q .r3-val').click();
    await expect(front(page)).toHaveClass(/p-q/);
    await expect(box).toHaveCount(0);
    await page.locator('.r3-slab.p-q .r3-val').click();
    await expect(box.locator('h2').first()).toBeFocused();
    await expect(box.locator('#cFpy svg')).toBeVisible();
    // Another letter swaps the charts, and every Delivery panel comes with it.
    await pick(page, 'Delivery').click();
    await expect(box).toHaveCount(1);
    for (const id of ['#cThr', '#cOtd', '#cOee', '#loss', '#pareto']) await expect(box.locator(id)).toHaveCount(1);
    await expect(box.locator('.pillars > section:visible')).toHaveCount(1);
    await expect(page.locator('#board > .pillars #cFpy')).toHaveCount(1);
    await box.getByRole('button', { name: 'Close charts' }).click();
    await expect(box).toHaveCount(0);
    await expect(page.locator('.r3-go[tabindex="0"]')).toBeFocused();
    expect(await order(page)).toEqual(was);
    expect(errors).toEqual([]);
  });

  test('Next and Back show one chart at a time and go on to the next letter', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = await open3d(page);
    const total = (await order(page)).length, box = page.locator('.r3-open'), shown = box.locator('.pillars > section:visible');
    const next = box.getByRole('button', { name: /^Next/ }), back = box.getByRole('button', { name: /Back/ });
    await page.locator('.r3-go[tabindex="0"]').click();
    await expect(box.locator('.r3-count')).toHaveText('Chart 1 of 2');
    const title = () => shown.locator('h2').first().textContent();
    const first = await title(), seen = [first];
    await next.click();
    await expect(next).toBeFocused();
    await expect(box.locator('.r3-count')).toHaveText('Chart 2 of 2');
    await expect(next).toHaveText('Next: Quality ›');
    seen.push(await title());
    // All the way round: every S, Q, C, D and P chart once, one at a time, then back to the first.
    const letters = await page.locator('.pillars > section').evaluateAll((n) => n.filter((x) => /(^| )p-[sqcdp]( |$)/.test(x.className)).length);
    expect(letters).toBeLessThanOrEqual(total);
    while (seen.length < letters) { await next.click(); await expect(shown).toHaveCount(1); seen.push(await title()); }
    expect(new Set(seen).size).toBe(letters);
    await next.click();
    expect(await title()).toBe(first);
    // Back from a letter's first chart goes to the last chart of the letter before.
    await back.click();
    expect(await title()).toBe(seen[letters - 1]);
    await expect(back).toBeFocused();
    await expect(front(page)).toHaveClass(/p-p/);
    await expect(page.locator('.r3-bar [role=status]')).toHaveText('People: chart 4 of 4, Kaizen in six steps.');
    expect(errors).toEqual([]);
  });

  test('the opened panels still work: the safety cross, Edit and Undo', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open3d(page);
    const was = await order(page), box = page.locator('.r3-open');
    await page.locator('.r3-go[tabindex="0"]').click();
    await expect(box.locator('#cross button.near')).toHaveCount(2);
    await box.locator('#cross button.near').first().click();
    await expect(box.locator('#cross button.near')).toHaveCount(1);
    await page.locator('#btnUndo').click();
    await expect(box.locator('#cross button.near')).toHaveCount(2);
    await box.locator('[data-edit=safety]').click();
    await expect(page.locator('#dlg')).toBeVisible();
    // Escape closes the dialog first, and the charts only after that.
    await page.keyboard.press('Escape');
    await expect(page.locator('#dlg')).toBeHidden();
    await expect(box).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(box).toHaveCount(0);
    expect(await order(page)).toEqual(was);
  });

  test('turning 3D off or printing puts opened panels back on the board', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open3d(page);
    const was = await order(page);
    await page.locator('.r3-go[tabindex="0"]').click();
    await expect.poll(async () => (await order(page)).length).toBe(was.length - 2);
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    expect(await order(page)).toEqual(was);
    await page.locator('.r3-go[tabindex="0"]').click();
    await page.locator('#btn3d').click();
    expect(await order(page)).toEqual(was);
    await expect(page.locator('#cross')).toBeVisible();
  });

  test('letters that need action stand out, and the front panel is always full size', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = await open3d(page);
    const look = (p) => page.locator(`.r3-slab.p-${p}`).evaluate((n) => ({ lv: n.dataset.lv, scale: +/scale\(([\d.]+)\)/.exec(n.style.transform)[1], dim: +n.style.getPropertyValue('--dim') }));
    // Cost at the front: Quality and Delivery are at its sides, Safety and People behind it.
    await pick(page, 'Cost').click();
    const at = {}; for (const p of ['s', 'q', 'c', 'd', 'p']) at[p] = await look(p);
    expect(Object.values(at).map((x) => x.lv)).toEqual(['bad', 'warn', 'good', 'bad', 'good']);
    expect(at.c).toMatchObject({ scale: 1, dim: 0 });
    expect(at.s.scale).toBe(1);
    expect(at.p.scale).toBeLessThan(at.s.scale);
    expect(at.p.dim).toBeGreaterThan(at.s.dim);
    expect(at.q.scale).toBeLessThan(at.d.scale);
    expect(at.q.dim).toBeGreaterThan(at.d.dim);
    const mark = (n) => pick(page, n).evaluate((b) => getComputedStyle(b, '::after').content);
    expect([await mark('Safety'), await mark('Quality'), await mark('Cost')]).toEqual(['"✕"', '"!"', 'none']);
    // It follows the day played back: Cost was still to watch on 25 November.
    await page.getByRole('button', { name: 'Play back the week' }).click();
    await page.locator('#play [data-k="d2"]').click();
    await pick(page, 'Quality').click();
    expect((await look('c')).lv).toBe('warn');
    await page.getByRole('button', { name: 'Back to today' }).click();
    expect((await look('c')).lv).toBe('good');
    expect(errors).toEqual([]);
  });

  const fakeVoices = (page, voices) => page.addInitScript((list) => {
    window.said = []; window.hushed = 0;
    window.SpeechSynthesisUtterance = function (text) { this.text = text; };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { getVoices: () => list, addEventListener() {}, cancel() { window.hushed++; }, speak(u) { window.said.push(u); } } });
  }, voices);
  const REMOTE = { name: 'Online', lang: 'en-GB', localService: false }, LOCAL = { name: 'On the device', lang: 'en-GB', localService: true };

  test('the one-minute briefing takes the tiles in order of urgency and reads each line out', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await fakeVoices(page, [REMOTE, { ...LOCAL, name: 'American', lang: 'en-US' }, LOCAL]);
    const errors = await open3d(page);
    const say = page.locator('.br-say'), n = page.locator('.br-n').first(), key = (k) => page.locator(`#play [data-k=${k}]`);
    const finish = () => page.evaluate(() => window.said[window.said.length - 1].onend());   // the voice gets to the end of the line
    const said = () => page.evaluate(() => window.said.map((u) => [u.text, u.voice.name]));
    await page.getByRole('button', { name: 'One-minute briefing' }).click();
    await expect(key('bplay')).toBeFocused();
    await expect(say).toHaveText('Monday 30 November, Line 1, Assembly. Safety and Delivery need action. Quality is one to watch.');
    const lines = [
      ['s', 'Safety needs action. 18 days since the last accident. 1 incident, 2 near misses this month. It has no open action.'],
      ['d', 'Delivery needs action. OEE is 77.7%, against a target of 85%. The biggest stop is mechanical, 46 minutes. 1 action is open, 1 overdue.'],
      ['q', 'Quality is one to watch. First pass yield is 97.2%, against a goal of 98.0%. 8D step D7 overdue since 29 Nov: Customer return: 6 units with loose fasteners. It has no open action.'],
      ['c', 'Cost is on target. Spending is 3.9% over budget.'],
      ['p', 'People is on target. 7 of 7 tasks have enough qualified people. Morale is 3.5 out of 5.'],
    ];
    for (const [p, text] of lines) {
      await finish();
      await expect(say).toHaveText(text);
      await expect(front(page)).toHaveClass(new RegExp(`p-${p}`));
    }
    await finish();
    await expect(say).toHaveText('To decide today: who takes Safety and Quality, which have no open action? 2 actions are overdue across the board.');
    await finish();
    await expect(key('bplay')).toHaveText('▶ Play again');
    const all = await said();
    expect(all).toHaveLength(7);
    expect(all.map((x) => x[1])).toEqual(Array(7).fill('On the device'));   // the British voice on the device, never the online one
    expect(all[2][0]).toContain('O E E is 77.7%');

    // Paused, it says nothing more. Back and Next still move, and the sound can be turned off.
    await key('bback').click();
    await expect(n).toContainText('6 of 7 · People');
    expect(await said()).toHaveLength(7);
    await key('bplay').click();
    expect(await said()).toHaveLength(8);
    await key('bsound').click();
    await expect(key('bsound')).toHaveText('Sound is off');
    await expect(key('bsound')).toBeFocused();
    expect(await said()).toHaveLength(8);
    // Opening the charts ends it, and stops the voice.
    await key('bback').click();
    await expect(n).toContainText('5 of 7 · Cost');
    const hushed = await page.evaluate(() => window.hushed);
    await page.locator('.r3-go[tabindex="0"]').click();
    await expect(page.locator('#brief')).toHaveCount(0);
    expect(await page.evaluate(() => window.hushed)).toBeGreaterThan(hushed);
    await expect(page.locator('.r3-open')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('the briefing stays on screen only when the one voice is online, moves on by itself, and ends with the meeting', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await fakeVoices(page, [REMOTE]);
    const errors = await open3d(page);
    await page.getByRole('button', { name: 'One-minute briefing' }).click();
    await expect(page.locator('#brief')).toContainText('no voice of its own on this device');
    await expect(page.locator('#play [data-k=bsound]')).toHaveCount(0);
    await expect(page.locator('.br-say')).toHaveAttribute('aria-live', 'polite');
    await expect(page.locator('.br-n').first()).toContainText('2 of 7 · Safety', { timeout: 15000 });
    expect(await page.evaluate(() => window.said.length)).toBe(0);
    await page.getByRole('button', { name: 'End briefing' }).click();
    await expect(page.locator('#play [data-k=brief]')).toBeFocused();
    await page.locator('#play [data-k=brief]').click();
    await page.locator('#btnMeet').click();
    await expect(page.locator('#brief')).toHaveCount(0);
    await expect(page.locator('#play [data-k=brief]')).toHaveCount(0);   // the meeting has its own steps
    expect(errors).toEqual([]);
  });

  test('the report from the machine mock-up puts a report on its tile, and saves it only if it is raised as a problem', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = await open3d(page);
    const phone = page.locator('.rep-phone'), tile = (p) => page.locator(`.r3-slab.p-${p}`), dlg = page.locator('#dlg');
    const saved = () => page.evaluate(() => { const o = { ...localStorage }; delete o.sqcdp_board_view; return JSON.stringify(o); });
    const before = await saved();
    await page.getByRole('button', { name: 'Report from the machine' }).click();
    await expect(page.locator('#rep')).toContainText('Mock-up');
    await expect(phone.locator('h3')).toBeFocused();
    for (const [station, kind, p] of [['Station 5, labelling', 'Bad parts', 'q'], ['Station 1, loading', 'Something unsafe', 's']]) {
      const status = await tile(p).getAttribute('data-lv');
      await phone.getByRole('button', { name: station }).click();
      await expect(phone).toContainText('Anyone hurt or in danger? Stop and tell someone now.');
      await phone.getByRole('button', { name: kind }).click();
      await phone.getByRole('button', { name: 'Send report' }).click();
      await expect(front(page)).toHaveClass(new RegExp(`p-${p}`));
      await expect(tile(p)).toContainText(`${station}: ${kind.toLowerCase()}`);
      await expect(tile(p)).toHaveAttribute('data-lv', status);   // nobody has checked it yet
      await expect(phone.locator('h3')).toBeFocused();
      await phone.getByRole('button', { name: 'Report something else' }).click();
    }
    await phone.getByRole('button', { name: 'Station 3, press' }).click();
    await phone.getByRole('button', { name: 'Jam or short stop' }).click();
    await phone.getByLabel(/Anything to add/).fill('<b>Strip</b> jammed');
    await phone.getByRole('button', { name: 'Send report' }).click();
    await expect(tile('d')).toContainText('Station 3, press: jam or short stop. <b>Strip</b> jammed');
    await expect(tile('d')).toBeInViewport({ ratio: 0.3 });
    expect(await saved()).toBe(before);

    await page.getByRole('button', { name: 'Raise it as a problem' }).click();
    await expect(dlg.getByLabel('Problem statement')).toHaveValue('Station 3, press: jam or short stop. <b>Strip</b> jammed');
    await expect(page.locator('#seenBox')).toContainText('Press at station 3 keeps stopping');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('.rep-lead')).toContainText('Raised as a problem');
    await expect(page.getByRole('button', { name: 'Raise it as a problem' })).toHaveCount(0);
    expect(await saved()).toContain('Station 3, press: jam or short stop');
    expect(await saved()).not.toContain('Station 5, labelling');
    await page.getByRole('button', { name: 'Close the mock-up' }).click();
    await expect(page.locator('.rep-in')).toHaveCount(0);
    await expect(page.locator('#play [data-k=report]')).toBeFocused();
    expect(errors).toEqual([]);
  });

  test('What if shows what cutting a loss is worth on the Delivery tile, and changes nothing on the board', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = await open3d(page);
    const saved = () => page.evaluate(() => { const o = { ...localStorage }; delete o.sqcdp_board_view; return JSON.stringify(o); });
    const before = await saved(), tiles = await page.locator('#letters').textContent(), tile = page.locator('.r3-slab.p-d'), others = page.locator('.r3-slab:not(.p-d) .r3-info');
    const was = await others.allTextContents(), out = page.locator('#wiOut'), cut = page.locator('#wiCut'), pick = page.locator('#wiPick');
    await page.getByRole('button', { name: 'What if?' }).click();
    await expect(front(page)).toHaveClass(/p-d/);
    await expect(cut).toBeFocused();
    // Mechanical is 46 of the 105 availability minutes, so half of it wins back 2.63 of the 12 points lost: 90.63 x 92 x 96.
    await expect(pick.locator('option').first()).toHaveText('Mechanical, 46 min: worth up to 4.6 points');
    await expect(out).toContainText('OEE 77.7% → 80.0%');
    await expect(out).toContainText('OEE would be 82.4%, short of the 85% target');
    await cut.press('ArrowRight');   // the slider keeps its place and the focus while the tile is drawn again
    await expect(cut).toBeFocused();
    await expect(cut).toHaveValue('55');
    await pick.selectOption({ label: await pick.locator('option').last().textContent() });
    await cut.fill('100');
    await expect(tile).toHaveAttribute('data-lv', 'good');
    await expect(tile).toContainText('An estimate, not a recorded figure.');
    await cut.fill('0');
    await expect(out).toContainText('OEE 77.7% → 77.7%');
    await expect(tile).toHaveAttribute('data-lv', 'bad');
    expect(await others.allTextContents()).toEqual(was);
    expect(await page.locator('#letters').textContent()).toBe(tiles);
    // Opening the charts closes it, as they show what was recorded.
    await cut.fill('100');
    await tile.locator('.r3-go').click();
    await expect(page.locator('#whatIf')).toHaveCount(0);
    await expect(tile).toHaveAttribute('data-lv', 'bad');
    expect(await saved()).toBe(before);
    expect(errors).toEqual([]);
  });

  test('What if is offered only when the log can explain lost time, and never takes OEE past what is possible', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = await open3d(page);
    const button = page.getByRole('button', { name: 'What if?' }), play = page.getByRole('button', { name: 'Play back the week' });
    await button.click();
    await page.locator('#btnMeet').click();   // it is not part of the meeting
    await expect(page.locator('#whatIf')).toHaveCount(0);
    await expect(play).toBeVisible();
    await expect(button).toHaveCount(0);
    page.once('dialog', (d) => d.accept());
    await page.keyboard.press('Escape');
    await expect(button).toBeVisible();
    await page.locator('#cross button').first().click();   // so there is a saved board to change
    const withLog = async (downtime, avail = 88) => {
      await page.evaluate(([log, a]) => {
        const k = Object.keys(localStorage).find((x) => { try { return JSON.parse(localStorage[x]).days; } catch (e) { return false; } }), d = JSON.parse(localStorage[k]);
        d.downtime = log; d.days[d.days.length - 1].avail = a; localStorage[k] = JSON.stringify(d);
      }, [downtime, avail]);
      await page.reload();
      await expect(play).toBeVisible();
    };
    const row = (reason, mins, loss) => ({ code: '', reason, mins, stops: 1, loss });
    await withLog([]);
    await expect(button).toHaveCount(0);
    await withLog([row('Jams', 20, 'minor'), row('Odd', 9, '')]);   // short stops alone cannot be sized
    await expect(button).toHaveCount(0);
    await withLog([row('Mechanical', 20, 'breakdown')], 100);   // no availability was lost
    await expect(button).toHaveCount(0);
    // Far more short stops than there was time to lose: the line can run no faster than its ideal rate, so OEE stops at quality.
    await withLog([row('Mechanical', 10, 'breakdown'), row('Jams', 500, 'minor'), row('Odd', 9, '')]);
    await button.click();
    await expect(page.locator('#wiPick option')).toHaveCount(3);
    await page.locator('#wiPick').selectOption('all');
    await page.locator('#wiCut').fill('100');
    await expect(page.locator('#wiOut')).toContainText('→ 96.0%');
    await page.getByRole('button', { name: 'Close What if' }).click();
    await expect(button).toBeFocused();
    expect(errors).toEqual([]);
  });

  test('Weekly morale shows on the People tile, keeps only the average, and gives no score for fewer than 5 answers', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = await open3d(page);
    const tile = page.locator('.r3-slab.p-p .r3-info'), card = page.locator('#sec-morale'), dlg = page.locator('#dlg'), count = page.locator('#moCount');
    const kept = () => page.evaluate(() => { for (const k in localStorage) { try { const d = JSON.parse(localStorage[k]); if (d.morale) return d.morale; } catch (e) { /* not the board */ } } return null; });
    const vote = async (counts, way = '') => {
      await card.getByRole('button', { name: 'Add a vote' }).click();
      for (const [i, c] of counts.entries()) await dlg.locator('input[type=number]').nth(i).fill(String(c));
      await dlg.getByLabel(/What got in the way/).fill(way);
    };
    const save = () => dlg.getByRole('button', { name: 'Save' }).click();
    await expect(tile).toContainText('morale 3.5 of 5');
    await expect(tile).toContainText('3.5 of 5, was 3.2');
    const status = await page.locator('.r3-slab.p-p').getAttribute('data-lv');
    await pick(page, 'People').click();
    await page.locator('.r3-go[tabindex="0"]').click();
    await page.locator('.r3-open').getByRole('button', { name: /^Next/ }).click();
    await expect(card).toContainText('No score for 21 Oct: fewer than 5 people answered.');
    await expect(card).toContainText('Book changeover training for Op E and Op F');
    await expect(page.locator('#cMorale .dot')).toHaveCount(7);

    // Nothing typed is refused. Four answers keep the number who answered, and nothing they said.
    await vote([]);
    await save();
    await expect(dlg).toBeVisible();
    await dlg.locator('input[type=number]').nth(0).fill('4');
    await dlg.getByLabel(/What got in the way/).fill('Could point to someone');
    await expect(count).toContainText('4 answers are too few for a score');
    await save();
    await expect(dlg).toBeHidden();
    expect((await kept()).pop()).toEqual({ date: '2026-11-30', n: 4, avg: null, way: '' });
    await expect(tile).not.toContainText('orale');
    await expect(card).not.toContainText('Could point to someone');

    // A second vote in the same week replaces the first. The counts themselves are never kept.
    await vote([1, 0, 2, 2, 0], 'Late material');
    await expect(count).toHaveText('5 answers, average 3.0 of 5. This replaces the vote of 30 Nov 2026, in the same week.');
    await save();
    expect((await kept()).slice(-2).map((v) => v.date)).toEqual(['2026-11-25', '2026-11-30']);
    expect((await kept()).pop()).toEqual({ date: '2026-11-30', n: 5, avg: 3, way: 'Late material' });
    await expect(tile).toContainText('3.0 of 5, was 3.5');
    expect(await page.locator('.r3-slab.p-p').getAttribute('data-lv')).toBe(status);   // a low score never turns the tile red

    // Nothing has been agreed since, so it asks for an action.
    await expect(card).toContainText('No People action has been agreed since this vote.');
    await card.getByRole('button', { name: 'Add an action' }).click();
    await save();
    await expect(dlg).toBeVisible();   // it needs an owner and a date
    await dlg.getByLabel('Action', { exact: true }).fill('Order material a day sooner');
    await dlg.getByLabel('Owner').fill('Planner');
    await dlg.getByLabel('Due').fill('2026-12-04');
    await save();
    await expect(card).toContainText('People actions agreed since: Order material a day sooner (Planner)');
    await expect(card.getByRole('button', { name: 'Add a vote' })).toBeFocused();

    // An earlier day shows the vote as it was then, and a vote can be taken out again.
    await page.getByRole('button', { name: 'Close charts' }).click();
    await page.getByRole('button', { name: 'Play back the week' }).click();
    await page.locator('#play [data-k="d0"]').click();
    await expect(tile).toContainText('morale 3.2 of 5');
    await page.getByRole('button', { name: 'Back to today' }).click();
    await page.locator('#btn3d').click();
    page.once('dialog', (d) => d.accept());
    await card.getByRole('button', { name: 'Add a vote' }).click();
    await dlg.getByRole('button', { name: 'Delete the vote of 30 Nov' }).click();
    await expect(page.locator('#letters .p-p')).toContainText('morale 3.5 of 5');
    expect(errors).toEqual([]);
  });

  test('plays back the week as each day stood, saves nothing, and comes back to today', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = await open3d(page);
    const day = (n) => page.locator(`#play [data-k="d${n}"]`), text = (p) => page.locator(`.r3-slab.p-${p} .r3-info`);
    const saved = () => page.evaluate(() => { const o = { ...localStorage }; delete o.sqcdp_board_view; return JSON.stringify(o); });
    const before = await saved(), today = await page.locator('.r3-info').allTextContents(), tiles = await page.locator('#letters').textContent();
    await page.getByRole('button', { name: 'Play back the week' }).click();
    await expect(page.locator('.pb-day')).toHaveCount(8);
    await expect(day(1)).toHaveAttribute('aria-pressed', 'true', { timeout: 5000 });   // it plays on by itself
    await page.getByRole('button', { name: 'Pause' }).click();
    await day(3).click();
    // 26 November: yield fell to 96.2%, the problem was raised and the fix made. Later days are not on the charts.
    await expect(front(page)).toHaveClass(/p-q/);
    await expect(text('q')).toContainText('96.2% FPY');
    await expect(text('q')).toContainText('Worse than Wed 25');
    await expect(text('s')).toContainText('14 days safe');
    await expect(text('c')).toContainText('+5.8% vs budget');
    await expect(page.locator('.pb-say')).toContainText('Fix made: Station 4 torque drivers');
    await expect(page.locator('#cFpy .dot')).toHaveCount(4);
    await expect(page.locator('#cThr .bar')).toHaveCount(4);
    await expect(page.locator('#board > .pillars')).toHaveAttribute('inert', '');
    await day(3).focus();
    await page.keyboard.press('ArrowRight');
    await expect(day(4)).toBeFocused();
    await expect(text('q')).not.toContainText('96.2% FPY');
    // An opened letter's own chart cannot be edited for an earlier day.
    await pick(page, 'Cost').click();
    await page.locator('.r3-go[tabindex="0"]').click();
    await expect(page.locator('.r3-open .pillars')).toHaveAttribute('inert', '');
    await page.getByRole('button', { name: 'Close charts' }).click();
    await page.getByRole('button', { name: 'Back to today' }).click();
    expect(await page.locator('.r3-info').allTextContents()).toEqual(today);
    expect(await page.locator('#letters').textContent()).toBe(tiles);
    await expect(page.locator('#board > [inert]')).toHaveCount(0);
    expect(await saved()).toBe(before);
    expect(errors).toEqual([]);
  });

  test('a change during playback is made to today, and past days without a total say so', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open3d(page);
    // One change is one thing to undo, although the day's totals are kept with it.
    await page.locator('#cross button').first().click();
    await page.locator('#btnUndo').click();
    await expect(page.locator('#btnUndo')).toBeDisabled();
    // A board saved before daily totals were kept has none.
    const key = await page.evaluate(() => { for (const k of Object.keys(localStorage)) { let d; try { d = JSON.parse(localStorage[k]); } catch (e) { continue; } if (d && d.trail) { delete d.trail; localStorage[k] = JSON.stringify(d); return k; } } });
    await page.reload();
    await page.getByRole('button', { name: 'Play back the week' }).click();
    await page.locator('#play [data-k="d2"]').click();
    for (const p of ['c', 'p']) await expect(page.locator(`.r3-slab.p-${p} .r3-info`)).toContainText('Not recorded');
    await page.locator('#play [data-k="d7"]').click();
    await expect(page.locator('.r3-slab.p-c .r3-info')).toContainText('+3.9% vs budget');
    await page.click('#btnMeet');
    await expect(page.locator('.pb-day')).toHaveCount(0);   // the meeting starts on today
    await page.locator('#meetNav').getByRole('button', { name: 'Delivery' }).click();
    await page.getByRole('button', { name: 'Play back the week' }).click();
    await page.locator('#play [data-k="d3"]').click();
    await expect(page.locator('#meetFacts')).toContainText('91% on time');
    await expect(page.locator('#meetFacts').getByRole('button')).toHaveCount(0);
    // The form's heading goes by the day on show, and back again.
    const ask = page.locator('#meetAsk');
    await page.locator('#meetNav').getByRole('button', { name: 'Quality' }).click();
    await expect(ask).toHaveText('Quality needs watching. Who will do what, and by when?');
    await page.getByRole('button', { name: 'Play back the week' }).click();
    await page.locator('#play [data-k="d3"]').click();
    await expect(ask).toHaveText('Quality needed action on Thu 26. Who will do what, and by when?');
    await page.getByRole('button', { name: 'Back to today' }).click();
    await expect(ask).toHaveText('Quality needs watching. Who will do what, and by when?');
    await page.locator('#meetNav').getByRole('button', { name: 'Delivery' }).click();
    await page.getByRole('button', { name: 'Play back the week' }).click();
    await page.locator('#play [data-k="d3"]').click();
    const form = page.locator('#meetForm');
    await form.getByLabel('Action').fill('Check the feeder');
    await form.getByLabel('Owner').fill('Op C');
    await form.getByLabel('Due').fill('2026-12-03');
    await form.getByRole('button', { name: 'Add action' }).click();
    await expect(page.locator('.pb-day')).toHaveCount(0);
    await expect(page.locator('#meetFacts')).toContainText('OEE 77.7%');
    await expect(page.locator('#meetFacts')).toContainText('Check the feeder');
    const d = await page.evaluate((k) => JSON.parse(localStorage[k]), key);
    expect(d.days.length).toBe(8);
    expect(d.actions[d.actions.length - 1]).toMatchObject({ text: 'Check the feeder', raised: '2026-11-30' });
    expect(Object.keys(d.trail)).toEqual(['2026-11-30']);
    expect(d.trail['2026-11-30'].cost).toEqual({ a: 92290, b: 88800 });
  });

  const step = (page, n) => page.locator(`.tr-steps [data-t="s${n}"]`);
  const card = (page) => page.locator('.tr-card');

  test('follows a problem from the figure to its cause, the fix and the result', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = await open3d(page);
    const saved = () => page.evaluate(() => { const o = { ...localStorage }; delete o.sqcdp_board_view; return JSON.stringify(o); }), before = await saved();
    await pick(page, 'Cost').click();
    await expect(page.locator('.r3-follow[tabindex="0"]')).toBeHidden();   // on target, so there is nothing to follow
    await pick(page, 'Quality').click();
    await page.locator('.r3-follow[tabindex="0"]').click();
    await expect(page.locator('.r3-open .pillars')).toBeHidden();
    await expect(card(page)).toContainText('It was 96.2% on the day the problem was raised');
    await expect(card(page).locator('.fixmark text')).toHaveText('! ✓');
    const next = page.locator('.r3-nav .btn').nth(2);
    await next.click();
    await expect(card(page)).toContainText('torque failures at station 4');
    await expect(card(page)).toContainText('8D: Customer return');
    await next.click();
    await expect(card(page).locator('h3')).toHaveText('Tool calibration due dates are not in a tracked system with reminders.');
    await expect(card(page).locator('h3')).toBeFocused();
    await expect(card(page).locator('.tr-whys li')).toHaveCount(4);
    await next.click();
    await expect(card(page)).toContainText('In place 26 Nov 2026: Station 4 torque drivers');
    await next.click();
    // The same answer as Did it work? on the board, and it is not called a recovery when it could be chance.
    await expect(card(page)).toContainText('No clear change');
    await expect(card(page)).toContainText('still below the target of 98.0%');
    await next.click();
    // Only the 4 days since the fix are used, which is enough for a range but not for a direction.
    await expect(card(page).locator('.tr-big')).toHaveText('96.8% to 98.0%');
    await expect(card(page)).toContainText('Worked out from 4 days of figures since the fix on 26 Nov');
    await expect(card(page).locator('.ahead')).toHaveCount(1);
    await expect(next).toBeDisabled();
    await page.getByRole('button', { name: 'Back to the charts' }).click();
    await expect(page.locator('#cFpy svg')).toBeVisible();
    await page.getByRole('button', { name: 'Close charts' }).click();
    // The press problem is filed under Cost but affects availability, so Delivery's trail finds it.
    await pick(page, 'Delivery').click();
    await page.locator('.r3-follow[tabindex="0"]').click();
    await expect(card(page)).toContainText('one of the three parts of OEE, which is 77.7% against a target of 85.0%');
    await expect(step(page, 4)).toHaveAttribute('aria-label', 'Result: Too early to say');
    await expect(step(page, 5)).toHaveAttribute('aria-label', 'Look ahead: Too early to say');
    // Playing back the week leaves the trail.
    await page.getByRole('button', { name: 'Play back the week' }).click();
    await expect(page.locator('.r3-trail')).toHaveCount(0);
    await expect(page.locator('.r3-tr')).toBeHidden();
    await page.getByRole('button', { name: 'Back to today' }).click();
    await expect(page.locator('.r3-tr')).toBeVisible();
    await page.keyboard.press('Escape');
    expect(await saved()).toBe(before);
    expect(errors).toEqual([]);
  });

  test('Look ahead gives a direction only when the figures show one, and says how far off the target is', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = await open3d(page);
    await page.locator('#cross button').first().click();   // so there is a saved board to change
    const cases = [
      [[90, 91.2, 91.8, 93.3, 93.8, 95], 'Heading for target', 'reaches the target in about 4 more days', 'likely range is 3 to 5 more days'],
      [[90, 90.3, 90.2, 90.6, 90.7, 90.8, 91], 'Rising slowly', 'the target is a long way off', 'further ahead than these figures can show'],
      [[96, 95.5, 95.7, 95, 94.8, 94.2], 'Moving away', 'below target and still falling', 'falling by about 0.34 points a day'],
      [[95, 95.2, 94.9, 95.1, 95, 94.8, 95.1], 'Not enough as it is', 'first pass yield will not reach the target', 'could be chance'],
      [[99.5, 98.6, 99.2, 98.4, 99.1, 98.7], 'Could dip below', 'On target on average', 'could be chance'],
      [[99, 99, 99], 'Should hold', 'It should stay on target', 'It takes 6 days'],
      [[97, 98], 'Too early to say', 'Too early to look ahead', 'at least 3 days of figures and has 2'],
    ];
    for (const [fpy, word, title, why] of cases) {
      await page.evaluate((v) => {
        const k = Object.keys(localStorage).find((x) => { try { return JSON.parse(localStorage[x]).days; } catch (e) { return false; } }), d = JSON.parse(localStorage[k]), day = d.days[0];
        d.days = v.map((f, i) => ({ ...day, date: `2026-11-${30 - v.length + 1 + i}`, fpy: f })); d.fixes = [];
        localStorage[k] = JSON.stringify(d);
      }, fpy);
      await page.reload();
      await pick(page, 'Quality').click();
      await page.locator('.r3-go[tabindex="0"]').click();
      await page.locator('.r3-tr').click();
      await expect(step(page, 5)).toHaveAttribute('aria-label', `Look ahead: ${word}`);
      await step(page, 5).click();
      await expect(card(page).locator('h3')).toContainText(title);
      await expect(card(page)).toContainText(why);
    }
    expect(errors).toEqual([]);
  });

  test('Have we seen this before finds earlier problems by the words they share, in the trail and while one is typed', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = await open3d(page);
    const seen = card(page).locator('.seen li');
    await pick(page, 'Quality').click();
    await page.locator('.r3-follow[tabindex="0"]').click();
    await step(page, 1).click();
    await expect(seen).toHaveCount(1);   // the 8D is for this same problem, so it is not listed as an earlier one
    await expect(seen).toContainText('Torque failures at station 4: 9 units below spec');
    await expect(seen).toContainText('Both mention station 4, torque, driver, clutch, drifted, calibration');
    await expect(seen).toContainText('written on the paper calibration sheet');
    await expect(seen).toContainText('The board has no figures to show it.');
    await expect(seen).toContainText('that fix did not hold');
    await seen.getByRole('button', { name: /^Open: Torque failures/ }).click();
    const dlg = page.locator('#dlg'), statement = dlg.getByLabel('Problem statement'), found = page.locator('#seenBox .seen li');
    await expect(statement).toHaveValue(/^Torque failures at station 4/);
    await expect(found).toHaveCount(0);   // nothing was raised before August
    await dlg.getByRole('button', { name: 'Cancel' }).click();
    await page.locator('.r3-close').click();
    await pick(page, 'Delivery').click();
    await page.locator('.r3-follow[tabindex="0"]').click();
    await step(page, 1).click();
    await expect(card(page)).toContainText('Nothing recorded earlier shares two or more telling words with it.');
    await page.locator('.r3-close').click();
    await page.locator('#btn3d').click();

    await page.locator('#rcaNew').click();
    for (const [text, titles] of [
      ['Torque', []],   // one word is not enough
      ['OEE 77.7% below target: downtime at the station this week', []],   // nor are words any problem could have
      ['Torque low at Station 14', []],   // nor is another station
      ['Low torque at STATIONS 4', [/^First pass yield fell/, /^Torque failures/]],
      ['Clutches drifting', [/^First pass yield fell/, /^Torque failures/]],
      ['Strip jammed in the press at station 3', [/^Press at station 3/]],
      ['', []],
    ]) {
      await statement.fill(text);
      await expect(found.locator('h5')).toHaveText(titles);
    }
    await statement.fill('Strip jammed in the press at station 3');
    await expect(page.locator('#seenBox [role=status]')).toHaveText('Have we seen this before? One earlier problem looks like this.');
    await expect(found).toContainText('This one is still open');
    await dlg.getByLabel('Raised', { exact: true }).fill('2026-11-01');   // before that one
    await expect(found).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('a trail with gaps says where it stops, and can be filled in from there', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = await open3d(page);
    await page.locator('.r3-follow[tabindex="0"]').click();   // Safety, which has no problem raised
    await step(page, 1).click();
    await expect(card(page)).toContainText('the trail stops here');
    await card(page).getByRole('button', { name: 'Start a 5 Whys' }).click();
    const dlg = page.locator('dialog[open]');
    await dlg.getByLabel('Problem statement').fill('Slip on <b>wet</b> floor');
    await dlg.getByLabel('Daily figure it affects').selectOption('fpy');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await expect(card(page).locator('h3')).toHaveText('Slip on <b>wet</b> floor');
    await step(page, 2).click();
    await expect(card(page)).toContainText('Nobody has asked why yet');
    await step(page, 3).click();
    await card(page).getByRole('button', { name: 'Add a countermeasure' }).click();
    await dlg.getByLabel('Countermeasure', { exact: true }).fill('New mats');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await card(page).getByRole('button', { name: 'Mark the fix in place' }).click();
    await expect(dlg.getByLabel('Problem it was for (optional)').locator('option:checked')).toHaveText('Slip on <b>wet</b> floor');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await expect(card(page)).toContainText('In place 30 Nov 2026: New mats');
    await step(page, 4).click();
    await expect(card(page)).toContainText('Too early to say');
    // Editing the fix on the board keeps its link, and taking the link off offers it again.
    await page.getByRole('button', { name: 'Close charts' }).click();
    await page.getByRole('button', { name: 'Edit fix: New mats' }).click();
    await dlg.getByLabel('Problem it was for (optional)').selectOption('');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await pick(page, 'Safety').click();
    await page.locator('.r3-follow[tabindex="0"]').click();
    await step(page, 3).click();
    await expect(card(page)).toContainText('not linked to a problem');
    await card(page).getByRole('button', { name: 'Link: New mats' }).click();
    await expect(card(page)).toContainText('In place 30 Nov 2026: New mats');
    expect(errors).toEqual([]);
  });

  test('the trail fits a phone, with 44px controls, on every letter', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 320, height: 720 });
    await open3d(page);
    for (const name of ['Safety', 'Quality', 'Cost', 'Delivery', 'People']) {
      await pick(page, name).click();
      await page.locator('.r3-go[tabindex="0"]').click();
      await page.locator('.r3-tr').click();
      for (let i = 0; i < 6; i++) {
        await step(page, i).click();
        const bad = await page.evaluate(() => [document.documentElement.scrollWidth > innerWidth && 'page', ...[...document.querySelectorAll('.r3-open button, .r3-open select')].filter((n) => n.offsetParent && !n.closest('[inert]') && (n.getBoundingClientRect().height < 43.9 || n.getBoundingClientRect().width < 43.9 || n.getBoundingClientRect().right > innerWidth)).map((n) => n.textContent)].filter(Boolean));
        expect(bad, `${name}, step ${i + 1}`).toEqual([]);
      }
      await page.getByRole('button', { name: 'Close charts' }).click();
    }
  });

  // One test for each width, as all four together ran close to the time limit in Safari on GitHub.
  for (const width of [320, 390, 768, 1280]) test(`every letter opened fits at ${width}px wide`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height: 900 });
    await open3d(page);
    await page.locator('.r3-go[tabindex="0"]').click();
    for (const name of ['Safety', 'Quality', 'Cost', 'Delivery', 'People']) {
      await pick(page, name).click();
      const charts = await page.locator('.r3-open .pillars > section').count();
      expect(charts).toBeGreaterThan(0);
      for (let c = 0; c < charts; c++) {
        if (c) await page.locator('.r3-nav .btn').nth(1).click();
        const out = await page.locator('.r3-open').evaluate((b) => { const r = b.getBoundingClientRect(); return [...b.querySelectorAll('.card, .card .chart svg, .btn')].filter((n) => n.checkVisibility() && !n.closest('.scroll-x') && n.getBoundingClientRect().right > r.right + 1).map((n) => n.id || n.className.baseVal || n.className); });
        expect(out, `${name} chart ${c + 1} at ${width}px`).toEqual([]);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  });

  test('a tile that is clicked floats nearer, and its charts open once it has arrived', async ({ page }) => {
    const errors = await open3d(page), box = page.locator('.r3-open');
    const fly = (p) => page.locator(`.r3-slab.p-${p}`).evaluate((n) => +n.style.getPropertyValue('--fly'));
    const wide = (p) => page.locator(`.r3-slab.p-${p} .r3-front`).evaluate((n) => n.getBoundingClientRect().width);
    // A letter chosen from the buttons turns to the front and stays on the turntable. The same tile clicked comes nearer.
    await pick(page, 'Quality').click();
    await expect.poll(() => fly('q')).toBe(0);
    await expect.poll(async () => Math.round(await wide('q'))).toBeGreaterThan(335);
    const flat = await wide('q');
    await pick(page, 'Safety').click();
    await page.locator('.r3-slab.p-q').dispatchEvent('click');
    await expect(front(page)).toHaveClass(/p-q/);
    await expect.poll(() => fly('q')).toBe(0.4);
    expect(await wide('q')).toBeGreaterThan(flat * 1.04);
    await expect(box).toHaveCount(0);
    // Turning away sets it down again.
    await pick(page, 'Cost').click();
    await expect.poll(() => fly('q')).toBe(0);
    // The front tile comes closer still before anything opens.
    const early = await page.evaluate(() => { document.querySelector('.r3-go[tabindex="0"]').click(); return document.querySelectorAll('.r3-open').length; });
    expect(early).toBe(0);
    await expect(box).toHaveCount(1);
    await expect(box.locator('h2').first()).toBeFocused();
    await box.getByRole('button', { name: 'Close charts' }).click();
    await expect.poll(() => fly('c')).toBe(0);
    // Turned off on the way, it opens nothing afterwards and every panel stays on the board.
    const was = await order(page);
    await page.evaluate(() => { document.querySelector('.r3-go[tabindex="0"]').click(); document.querySelector('#btn3d').click(); });
    await page.waitForTimeout(1000);
    await expect(box).toHaveCount(0);
    expect(await order(page)).toEqual(was);
    expect(errors).toEqual([]);
  });

  test('dragging turns it by one and does not open it', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open3d(page);
    await page.locator('.r3-go[tabindex="0"]').scrollIntoViewIfNeeded();
    const b = await page.locator('.r3-go[tabindex="0"]').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x - 120, y, { steps: 4 }); await page.mouse.up();
    await expect(front(page)).toHaveClass(/p-q/);
    await expect(page.locator('.r3-open')).toHaveCount(0);
  });

  test('is remembered, prints as tiles, and fits every width', async ({ page }) => {
    await open3d(page);
    await page.reload();
    await expect(page.locator('.r3-slab')).toHaveCount(5);
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      const cut = await page.locator('.r3-info').evaluateAll((n) => n.filter((f) => f.scrollWidth > f.clientWidth || f.scrollHeight > f.clientHeight).map((f) => f.innerText));
      expect(cut, `${width}px`).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      const small = await page.locator('.r3-bar button, .r3-go, .r3-follow:not([hidden]), #btn3d').evaluateAll((n) => n.filter((e) => e.offsetHeight < 44 || e.offsetWidth < 44).map((e) => e.textContent));
      expect(small, `${width}px`).toEqual([]);
    }
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('#letters')).toBeVisible();
    await expect(page.locator('.r3')).toBeHidden();
    await page.emulateMedia({ media: 'screen' });
    await page.locator('#btn3d').click();
    await expect(page.locator('#letters')).toBeVisible();
    await expect(page.locator('#ringWrap')).toBeHidden();
  });

  test('an empty board says there is no data yet', async ({ page }) => {
    const errors = await open3d(page);
    page.on('dialog', (d) => d.accept());
    await page.locator('#btnEmpty').click();
    await expect(page.locator('#dlgTitle')).toHaveText('Board details and targets');
    await page.keyboard.press('Escape');
    await expect(page.locator('.r3-slab.p-q')).toContainText('No data yet');
    expect(errors).toEqual([]);
  });
});

test.describe('board.html sizes', () => {
  /* Bars and points on the charts are left out: they only show a figure that the table under the chart also gives. */
  const small = (page, root) => page.locator(root).evaluate((r) => {
    const out = [];
    r.querySelectorAll('button, a[href], select, input, textarea, summary, label.btn').forEach((e) => {
      const t = (/^(checkbox|radio)$/.test(e.type) && e.closest('label')) || e, b = t.getBoundingClientRect();
      if (!b.width || !b.height || e.classList.contains('skip')) return;
      /* A link inside a sentence takes the height of its line. */
      if (e.tagName === 'A' && e.closest('.about')) return;
      if (b.height < 43.9 || b.width < 43.9) out.push(e.tagName + ' ' + (e.textContent || e.getAttribute('aria-label') || e.id).trim().slice(0, 40) + ' ' + Math.round(b.width) + 'x' + Math.round(b.height));
    });
    return out;
  });
  for (const width of [390, 820, 1280]) {
    test(`everything you tap is at least 44px at ${width}px wide`, async ({ page }) => {
      test.slow();
      await page.setViewportSize({ width, height: 900 });
      const errors = await open(page, 'board');
      await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
      expect(await small(page, 'body')).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      const edits = page.locator('.wrap').getByRole('button', { name: /^(Edit|New|Board details|Back up)/ });
      const n = await edits.count();
      expect(n).toBeGreaterThan(12);
      for (let i = 0; i < n; i++) {
        await edits.nth(i).click();
        await expect(page.locator('#dlg')).toBeVisible();
        expect(await small(page, '#dlg'), await page.locator('#dlgTitle').textContent()).toEqual([]);
        await page.locator('#dlg').getByRole('button', { name: 'Close' }).click();
      }
      expect(errors).toEqual([]);
    });
  }

  test('opening the data table does not shrink the accidents chart', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await open(page, 'board');
    const w = async () => (await page.locator('#cAcc svg').first().boundingBox()).width;
    const before = await w();
    await page.locator('#cNear summary').click();
    expect(await w()).toBeCloseTo(before, 0);
  });
});

test.describe('board.html: overdue badge and All tools', () => {
  for (const [width, height] of [[1440, 900], [1280, 640], [390, 700], [320, 568]]) {
    test(`All tools opens the list of the other pages at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      const errors = await open(page, 'board');
      const all = page.locator('#sideAll'), list = page.locator('#sideTools');
      await expect(page.locator('#side a[href="#acts"] .late')).toHaveCSS('background-color', 'rgb(207, 58, 50)');
      if (width < 1240) await page.locator('#sideBtn').click();
      await expect(list).toBeHidden();
      if (width >= 1240) await expect(all).toBeInViewport({ ratio: 0.95 });
      await all.click();
      await expect(all).toHaveAttribute('aria-expanded', 'true');
      /* Nothing covers the first or the last link, and both can be reached. */
      for (const a of [list.locator('a').first(), list.locator('a').last()]) await a.click({ trial: true });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await list.locator('a').first().focus();
      await page.keyboard.press('Escape');
      await expect(list).toBeHidden();
      await expect(all).toBeFocused();
      await all.click();
      await list.getByRole('link', { name: 'Bowtie' }).click();
      await expect(page.locator('h1')).toHaveText('Bowtie');
      expect(errors).toEqual([]);
    });
  }
});

test.describe('tool pages: side bar of tools', () => {
  const left = (page) => page.evaluate(() => getComputedStyle(document.body).paddingLeft);

  test('goes from tool to tool, and a hidden bar stays hidden on the next page', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const errors = await open(page, 'fmea');
    const nav = page.locator('#tools'), side = page.locator('#toolsSide'), btn = page.locator('#toolsBtn');
    expect(await left(page)).toBe('240px');
    await expect(btn).toBeHidden();
    await nav.getByRole('link', { name: 'Bowtie' }).click();
    await expect(page.locator('h1')).toHaveText('Bowtie');
    await expect(nav.locator('[aria-current="page"]')).toHaveText(/Bowtie/);
    const width = () => page.locator('.wrap').evaluate((e) => e.getBoundingClientRect().width);
    const before = await width();
    await side.click();
    expect(await left(page)).toBe('0px');
    expect(await width()).toBeGreaterThan(before + 200);
    await expect(btn).toBeFocused();
    await expect(page.locator('#toolsList')).toBeHidden();
    await settle(page, 'sqcdp_tools_bar');
    await page.goto(url('5s'));
    expect(await left(page)).toBe('0px');
    await btn.click();
    await expect(side).toHaveText(/Keep at the side/);
    await side.click();
    expect(await left(page)).toBe('240px');
    await expect(side).toHaveText(/Hide this bar/);
    await expect(side).toBeFocused();
    expect(errors).toEqual([]);
  });

  for (const width of [320, 390, 1100]) {
    test(`is a Tools menu at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 640 });
      const errors = await open(page, 'dmaic');
      const btn = page.locator('#toolsBtn'), list = page.locator('#toolsList');
      await expect(list).toBeHidden();
      await btn.click();
      await expect(btn).toHaveAttribute('aria-expanded', 'true');
      await expect(page.locator('#toolsSide')).toBeHidden();
      /* Nothing on the page covers it, and the last link can be reached on a short screen. */
      await list.getByRole('link', { name: 'Which tool to use' }).click({ trial: true });
      const box = await list.boundingBox();
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height).toBeLessThanOrEqual(640);
      expect(await list.evaluate((n) => [...n.querySelectorAll('a')].filter((a) => a.getBoundingClientRect().height < 43.9).length)).toBe(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await list.locator('a').first().focus();
      await page.keyboard.press('Escape');
      await expect(list).toBeHidden();
      await expect(btn).toBeFocused();
      await btn.click();
      await page.locator('h2').last().click();
      await expect(list).toBeHidden();
      expect(errors).toEqual([]);
    });
  }

  test('is not printed', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, 'moc');
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('#tools')).toBeHidden();
    expect(await left(page)).toBe('0px');
  });
});

test.describe('tool pages: tap sizes and tablet menus', () => {
  for (const name of ['moc', 'fmea', 'fta', 'red-x', 'bowtie', 'dmaic', '5s', 'iso9001']) {
    test(`${name}.html: 44px controls, and the File and data menu fits the screen`, async ({ page }) => {
      const errors = await open(page, name);
      for (const width of [390, 701, 768, 820, 880, 881, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        await page.locator('.filemenu').evaluate((d) => { d.open = true; });
        expect(await page.evaluate(() => document.documentElement.scrollWidth), `${width}px`).toBeLessThanOrEqual(width);
        const pop = await page.locator('.fm-pop').boundingBox();
        expect(pop.x, `${width}px`).toBeGreaterThanOrEqual(0);
        expect(pop.x + pop.width, `${width}px`).toBeLessThanOrEqual(width);
        const small = await page.evaluate(() => [...document.querySelectorAll('button, select, summary, label.btn, .toolbar a, input:not([type=checkbox]):not([type=radio])')]
          .map((e) => [e.textContent.trim().slice(0, 30), e.getBoundingClientRect()]).filter(([, b]) => b.width && b.height && (b.height < 43.9 || b.width < 43.9)).map(([t, b]) => `${t} ${b.width}x${b.height}`));
        expect(small, `${width}px`).toEqual([]);
      }
      expect(errors).toEqual([]);
    });
  }

  test('a DMAIC checklist item can be ticked anywhere on its row, and in its form', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, 'dmaic');
    const row = page.locator('.checklist li:not(.done)').first(), id = await row.locator('input').getAttribute('id');
    const box = page.locator('#' + id);
    for (const [x, y] of [[3, 3], [40, 40]]) {
      const was = await box.isChecked();
      await page.locator('.checklist li', { has: box }).scrollIntoViewIfNeeded();
      const b = await page.locator('.checklist li', { has: box }).boundingBox();
      expect(b.height).toBeGreaterThanOrEqual(43.9);
      await page.mouse.click(b.x + x, b.y + y);
      await expect(box).toBeChecked({ checked: !was });
    }
    /* Still reached and worked from the keyboard. */
    await box.focus();
    const was = await box.isChecked();
    await page.keyboard.press('Space');
    await expect(page.locator('#' + id)).toBeChecked({ checked: !was });
  });
});

test.describe('board.html side bar', () => {
  const current = (page) => page.locator('#side a[aria-current]').evaluateAll((l) => l.map((a) => a.getAttribute('href')));

  test('shows each measure as its card does, and what is overdue', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const errors = await open(page, 'board');
    for (const k of ['s', 'q', 'c', 'd', 'p']) {
      const word = await page.locator(`.letter.p-${k} .status`).evaluate((e) => e.lastChild.textContent);
      await expect(page.locator(`#side .p-${k} .sr`)).toHaveText(word);
    }
    await expect(page.locator('#side .late')).toHaveText('2 overdue');
    /* Filtering the action list does not change the count; finishing an action does. */
    await page.locator('#acts [data-acts="done"]').click();
    await expect(page.locator('#side .late')).toHaveText('2 overdue');
    await page.locator('#acts [data-acts="late"]').click();
    await page.locator('#acts').getByRole('button', { name: /Mark done/ }).first().click();
    await expect(page.locator('#side .late')).toHaveText('1 overdue');
    expect(errors).toEqual([]);
  });

  test('stays in view, goes to each part and marks the one on screen', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, 'board');
    expect(await current(page)).toEqual(['#top']);
    for (const h of await page.locator('#side a:not(.top):not(.page)').evaluateAll((l) => l.map((a) => a.getAttribute('href')).reverse())) {
      await page.locator(`#side a:not(.top)[href="${h}"]`).click();
      await expect.poll(() => current(page)).toEqual([h]);
      await expect(page.locator(h === '#top' ? 'h1' : h)).toBeInViewport();
      await expect(page.locator('#side')).toBeInViewport({ ratio: 1 });
    }
    /* Scrolled by hand, it follows the page. */
    await page.mouse.move(800, 400);
    await page.mouse.wheel(0, 1);
    await page.evaluate(() => window.scrollTo(0, document.querySelector('#acts').getBoundingClientRect().top + window.scrollY));
    await expect.poll(() => current(page)).toEqual(['#acts']);
  });

  for (const width of [320, 390, 1100]) {
    test(`is a strip along the top at ${width}px, with a menu for the rest`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      const errors = await open(page, 'board');
      const btn = page.locator('#sideBtn'), more = page.locator('#sideMore');
      await expect(more).toBeHidden();
      await btn.click();
      await expect(more).toBeVisible();
      await expect(btn).toHaveAttribute('aria-expanded', 'true');
      const small = await page.locator('#side').evaluate((n) => [...n.querySelectorAll('a, button')].map((e) => e.getBoundingClientRect()).filter((b) => b.width && (b.width < 43.9 || b.height < 43.9 || b.left < 0 || b.right > innerWidth + 0.5)).length);
      expect(small).toBe(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await more.locator('a').first().focus();
      await page.keyboard.press('Escape');
      await expect(more).toBeHidden();
      await expect(btn).toBeFocused();
      await btn.click();
      await more.getByRole('link', { name: '8D tracker' }).click();
      await expect(more).toBeHidden();
      /* The panel's heading is not hidden under the strip. */
      await expect.poll(() => page.evaluate(() => document.querySelector('#h-d8').getBoundingClientRect().top - document.querySelector('#side').getBoundingClientRect().bottom)).toBeGreaterThan(0);
      await expect(page.locator('#h-d8')).toBeInViewport();
      expect(errors).toEqual([]);
    });
  }

  test('is left off the printed board and the board inside the simulated line', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, 'board');
    const pad = () => page.evaluate(() => getComputedStyle(document.body).paddingLeft);
    expect(await pad()).toBe('240px');
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('#side')).toBeHidden();
    expect(await pad()).toBe('0px');
    await page.emulateMedia({ media: 'screen' });
    await open(page, 'line');
    const frame = page.frameLocator('#frame');
    await expect(frame.locator('.letter').first()).toBeVisible();
    await expect(frame.locator('#side')).toBeHidden();
  });

  test('an empty board shows no data yet for each measure', async ({ page }) => {
    await open(page, 'board');
    page.on('dialog', (d) => d.accept());
    await page.locator('#btnEmpty').click();
    await expect(page.locator('#side .dot.none')).toHaveCount(5);
    await expect(page.locator('#side .late')).toHaveCount(0);
  });
});

test.describe('board.html back up everything', () => {
  const KEYS = { moc: 'sqcdp_moc_v1', fmea: 'sqcdp_fmea_v1', fta: 'sqcdp_fta_v1', 'red-x': 'sqcdp_redx_v1', bowtie: 'sqcdp_bowtie_v1', dmaic: 'sqcdp_dmaic_v1', '5s': 'sqcdp_5s_v1', iso9001: 'sqcdp_iso9001_v1', board: 'sqcdp_board_v1' };
  const all = (page) => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])));
  const put = (page, o) => page.evaluate((v) => { localStorage.clear(); Object.entries(v).forEach(([k, x]) => localStorage.setItem(k, x)); }, o);
  const file = (o) => ({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)) });
  const small = (title) => JSON.stringify({ meta: { title, date: '2026-11-30' }, days: [], ai: { items: [] } });
  async function save(page, button) { const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#dlg').getByRole('button', { name: button }).click()]); return { name: dl.suggestedFilename(), d: JSON.parse(fs.readFileSync(await dl.path(), 'utf8')) }; }

  test('one file brings every page back in an empty browser', async ({ page }) => {
    test.slow();
    const errors = await open(page, 'board');
    /* Each page's own data, as that page saves it. */
    const saved = {};
    for (const [name, key] of Object.entries(KEYS)) {
      await page.goto(url(name));
      const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#btnExport').evaluate((b) => b.click())]);
      saved[key] = JSON.stringify(JSON.parse(fs.readFileSync(await dl.path(), 'utf8')));
    }
    saved.sqcdp_richard_milburn_v1 = '{"a":1}'; saved.sqcdp_milburn_tweaks_v1 = '{"name":"N"}';
    saved.sqcdp_handoff_v1 = '[{"id":"h1","row":{"mode":"M","cause":"C"}}]';
    await page.goto(url('board'));
    await put(page, { ...saved, 'rmilburn-risk-register-v2': '{"private":1}' });
    await page.reload();
    await page.click('#btnBackup');
    await expect(page.locator('#dlg li')).toHaveCount(12);
    const b = await save(page, 'Save the backup');
    expect(b.name).toBe('sqcdp-backup-2026-12-01.json');
    expect(Object.keys(b.d.data).sort()).toEqual(Object.keys(saved).sort());
    await put(page, {});
    await page.reload();
    await page.click('#btnBackup');
    await expect(page.locator('#dlg').getByRole('button', { name: 'Save the backup' })).toBeDisabled();
    await page.locator('#dlg input[type=file]').setInputFiles(file(b.d));
    await page.locator('#dlg').getByRole('button', { name: 'Restore', exact: true }).click();
    await expect(page.locator('#banners')).toContainText('Restored: Production board, Management of Change, Process FMEA');
    const after = await all(page);
    for (const k of Object.keys(saved)) expect(JSON.parse(after[k]), k).toEqual(JSON.parse(saved[k]));
    for (const name of Object.keys(KEYS)) { await page.goto(url(name)); await expect(page.locator('#banners')).not.toContainText('could not be read'); }
    expect(errors).toEqual([]);
  });

  test('restoring saves the current data first and leaves pages that are not in the file', async ({ page }) => {
    await open(page, 'board');
    const fmea = JSON.stringify({ meta: { title: 'Mine' }, rows: [] });
    await put(page, { sqcdp_board_v1: small('Now'), sqcdp_fmea_v1: fmea, 'rmilburn-risk-register-v2': 'x' });
    await page.reload();
    /* Import data accepts the file too. */
    await page.locator('#fileImport').setInputFiles(file({ app: 'sqcdp-backup', version: 1, saved: '2026-11-20T10:00:00Z', data: { sqcdp_board_v1: JSON.parse(small('Then')), 'rmilburn-risk-register-v2': 'evil' } }));
    await expect(page.locator('#dlg')).toContainText('Restore the backup from 20 Nov 2026?');
    await expect(page.locator('#dlg')).toContainText('left as they are: Process FMEA');
    const copy = await save(page, /then restore/);
    expect(copy.d.data.sqcdp_board_v1.meta.title).toBe('Now');
    const after = await all(page);
    expect(JSON.parse(after.sqcdp_board_v1).meta.title).toBe('Then');
    expect(after.sqcdp_fmea_v1).toBe(fmea);
    expect(after['rmilburn-risk-register-v2']).toBe('x');
    await expect(page.locator('#banners').getByRole('button', { name: 'Dismiss' })).toBeFocused();
  });

  test('the evidence dashboard change log comes back intact, and notes the restore', async ({ page }) => {
    const D = 'sqcdp_richard_milburn_v1', L = D + '~log', log = async () => JSON.parse((await all(page))[L]);
    const errors = await open(page, 'index');
    await page.evaluate((k) => { localStorage.clear(); localStorage.setItem('rm-who', 'Sam £'); localStorage.setItem(k, '{"a":1}'); localStorage.setItem(k, '{"a":2}'); }, D);
    await page.goto(url('board'));
    const was = await log();
    expect(was.e.length).toBeGreaterThan(1);
    await page.click('#btnBackup');
    await expect(page.locator('#dlg')).toContainText('Evidence dashboard change log');
    const b = await save(page, 'Save the backup');
    expect(b.d.data[L]).toEqual(was);
    /* A log already here is in the copy saved first, then replaced. */
    const other = { base: '0', last: '', e: [{ n: 1, at: '2026-11-01T00:00:00Z', who: '', what: 'Other', prev: '0', h: 'x' }] };
    await put(page, { [D]: '{"a":3}', [L]: JSON.stringify(other) });
    await page.reload();
    await page.click('#btnBackup');
    await page.locator('#dlg input[type=file]').setInputFiles(file(b.d));
    const copy = await save(page, /then restore/);
    expect(copy.d.data[L]).toEqual(other);
    expect((await log()).e).toEqual(was.e);
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto(url('index'));
    const box = page.locator('#rmLogBox');
    await expect(box.locator('summary')).toBeAttached();
    await box.evaluate((d) => { d.open = true; });
    await box.getByRole('button', { name: 'Check the log has not been altered', includeHidden: true }).evaluate((x) => x.click());
    await expect(box.locator('[role=status]')).toContainText('The log is intact across');
    await expect(box.locator('[role=status]')).not.toContainText('altered');
    const now = await log();
    expect(now.e.slice(0, was.e.length)).toEqual(was.e);
    expect(now.e[was.e.length].what).toBe('Restored from a backup saved on 1 Dec 2026.');
    expect(now.note).toBeUndefined();
    for (const h of await box.locator('button, input').evaluateAll((n) => n.map((x) => parseFloat(getComputedStyle(x).minHeight)))) expect(h).toBeGreaterThanOrEqual(44);
    /* The note is added once. */
    await page.reload();
    expect((await log()).e.filter((x) => x.what.startsWith('Restored'))).toHaveLength(1);
    expect(errors).toEqual([]);
  });

  test('a damaged change log is refused, and one entry in the log does not count as unsaved work', async ({ page }) => {
    await open(page, 'board');
    await put(page, { sqcdp_board_v1: small('Now') });
    await page.reload();
    const was = await all(page), L = 'sqcdp_richard_milburn_v1~log';
    await page.click('#btnBackup');
    for (const bad of [{ e: [] }, { base: '0', e: [null] }, { base: '0', e: [{ n: 1, what: 'x' }] }]) {
      await page.locator('#dlg input[type=file]').setInputFiles(file({ app: 'sqcdp-backup', version: 1, data: { [L]: bad } }));
      await expect(page.locator('#dlg [role=alert]')).toContainText('cannot be read (Evidence dashboard change log)');
      expect(await all(page)).toEqual(was);
    }
    await save(page, 'Save the backup');
    await page.evaluate((k) => localStorage.setItem(k, '{"base":"0","last":"","e":[]}'), L);
    await page.clock.setFixedTime(new Date('2027-02-01T09:00:00Z'));
    await page.reload();
    await expect(page.locator('#backupNote')).toBeEmpty();
  });

  test('it reminds you when a backup is due, and only then', async ({ page }) => {
    const errors = await open(page, 'board');
    const note = page.locator('#backupNote'), day = async (d) => { await page.clock.setFixedTime(new Date(d + 'T09:00:00Z')); await page.reload(); };
    const edit = (t) => page.evaluate((v) => localStorage.setItem('sqcdp_fmea_v1', v), JSON.stringify({ meta: { title: t }, rows: [] }));
    /* Nothing saved, nothing to lose. */
    await day('2026-12-20');
    await expect(note).toBeEmpty();
    /* No backup: quiet on the first day, a reminder from the next. */
    await edit('One');
    await day('2026-12-20');
    await expect(note).toBeEmpty();
    await day('2026-12-21');
    await expect(note).toContainText('has not been backed up');
    await note.getByRole('button', { name: 'Remind me in a week' }).click();
    await expect(note).toBeEmpty();
    await expect(page.locator('#btnBackup')).toBeFocused();
    await day('2026-12-27');
    await expect(note).toBeEmpty();
    await day('2026-12-28');
    await note.getByRole('button', { name: 'Back up now' }).click();
    const b = await save(page, 'Save the backup');
    expect(Object.keys(b.d.data)).toEqual(['sqcdp_fmea_v1']);
    await expect(note).toBeEmpty();
    /* Two weeks on: only if something has changed. */
    await day('2027-01-20');
    await expect(note).toBeEmpty();
    await edit('Two');
    await day('2027-01-10');
    await expect(note).toBeEmpty();
    await day('2027-01-11');
    await expect(note).toContainText('Your last backup was 14 days ago');
    await page.click('#btnBackup');
    await expect(page.locator('#lastBackup')).toContainText('28 Dec 2026');
    expect(errors).toEqual([]);
  });

  test('a damaged backup date does not break the board, and a restore counts as backed up', async ({ page }) => {
    const errors = await open(page, 'board');
    for (const bad of ['{x', '[]', '{"last":"soon","since":5,"snooze":"9999-99-99"}']) {
      await put(page, { sqcdp_board_v1: small('Now'), sqcdp_backup_v1: bad });
      await page.reload();
      await expect(page.locator('h1')).toBeVisible();
      await expect(page.locator('#backupNote')).toBeEmpty();
    }
    await put(page, {});
    await page.reload();
    await page.click('#btnBackup');
    await page.locator('#dlg input[type=file]').setInputFiles(file({ app: 'sqcdp-backup', version: 1, saved: '2026-10-01T10:00:00Z', data: { sqcdp_board_v1: JSON.parse(small('Then')) } }));
    await page.locator('#dlg').getByRole('button', { name: 'Restore', exact: true }).click();
    await page.reload();
    await expect(page.locator('#backupNote')).toBeEmpty();
    expect((await all(page)).sqcdp_backup_v1).toContain('2026-10-01');
    expect(errors).toEqual([]);
  });

  test('a file that is not a good backup changes nothing', async ({ page }) => {
    await open(page, 'board');
    await put(page, { sqcdp_board_v1: small('Now') });
    await page.reload();
    const was = await all(page);
    await page.click('#btnBackup');
    const good = { app: 'sqcdp-backup', version: 1, data: { sqcdp_board_v1: JSON.parse(small('Then')) } };
    for (const [f, msg] of [['{bad', 'not a backup'], [small('Board only'), 'not a backup'], [{ ...good, version: 2 }, 'newer version'], [{ ...good, data: {} }, 'empty'], [{ ...good, data: { ...good.data, sqcdp_fmea_v1: { rows: 1 } } }, 'cannot be read (Process FMEA)']]) {
      await page.locator('#dlg input[type=file]').setInputFiles(file(f));
      await expect(page.locator('#dlg [role=alert]')).toContainText(msg);
      expect(await all(page)).toEqual(was);
    }
  });

  test('if the browser runs out of room part way, everything goes back as it was', async ({ page }) => {
    await open(page, 'board');
    const fmea = JSON.stringify({ meta: {}, rows: [] });
    await put(page, { sqcdp_board_v1: small('Now'), sqcdp_fmea_v1: fmea });
    await page.reload();
    const was = await all(page);
    await page.click('#btnBackup');
    await page.locator('#dlg input[type=file]').setInputFiles(file({ app: 'sqcdp-backup', version: 1, data: { sqcdp_board_v1: JSON.parse(small('Then')), sqcdp_moc_v1: { meta: {}, changes: [] }, sqcdp_fmea_v1: { meta: { title: 'Then' }, rows: [] } } }));
    await page.evaluate(() => { const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'sqcdp_board_v1' && v.includes('Then')) throw new Error('full'); return o.call(this, k, v); }; });
    await save(page, /then restore/);
    await expect(page.locator('#dlg [role=alert]')).toContainText('your data is as it was');
    expect(await all(page)).toEqual(was);
  });
});

test.describe('CSV downloads of the tables', () => {
  const CASES = [
    ['fta', 'tCut', 'fault-tree-cut-sets-2026-11-30.csv', '#,Basic events that together cause the top event,Order,Probability,Share of total', '1,B3 Wrong depth program selected at changeover AND B5'],
    ['fta', 'tImp', 'fault-tree-basic-events-2026-11-30.csv', 'Basic event,Probability,Cut sets it is in,Contribution,Where the figure comes from', 'B5 Part not in the 1-in-50 depth sample · In every cut set,0.98,12 of 12,100%'],
    ['bowtie', 'tReg', 'bowtie-barrier-register-2026-12-01.csv', 'Barrier,Path,Status,Owner,Last checked,Escalation factors', 'Ram block fitted before clearing a jam'],
    ['dmaic', 'tCp', 'dmaic-control-plan-2026-12-01.csv', 'What is controlled,How it is checked,Limit,How often,Owner,If it goes wrong', 'Housing bore diameter (key input),"Air gauge, 5 housings per batch'],
    ['moc', 'regTable', 'moc-register-2026-12-01.csv', "ID,Change,Type,Kind,Risk,Stage,Owner,What's next,Raised,Live,Closed", 'MOC-006,New torque tool supplier'],
    ['red-x', 'tPc', 'red-x-paired-comparisons-2026-11-30.csv', 'Parameter,End count,Confidence,Notes', '"Housing bore diameter (mm) · 6 good, 6 bad · Bad parts lower",12,'],
    ['board', 'tAi', 'ai-initiatives-2026-11-30.csv', 'Initiative,SQCDP,Stage,Change,Autonomy,Approved and checked,Result,Finance review,Next review,Flags', '"Vision check of label position at station 5 · Quality engineer'],
  ];
  for (const [name, table, file, head, first] of CASES) {
    test(`${name}.html: ${table} downloads with its header and rows`, async ({ page }) => {
      const errors = await open(page, name);
      const [dl] = await Promise.all([page.waitForEvent('download'), page.click(`[data-csv=${table}]`)]);
      expect(dl.suggestedFilename()).toBe(file);
      const lines = fs.readFileSync(await dl.path(), 'utf8').replace(/^\ufeff/, '').split('\r\n');
      expect(lines[0]).toBe(head);
      expect(lines[1].startsWith(first)).toBe(true);
      expect(lines.length).toBeGreaterThan(3);
      expect(errors).toEqual([]);
    });
  }

  test('status icons are left out, so a cell holds only its words', async ({ page }) => {
    const cases = [['bowtie', 'tReg', 2, 'Failed or not in place'], ['red-x', 'tPc', 2, '99%'], ['board', 'tAi', 9, 'None']];
    for (const [name, table, col, want] of cases) {
      await open(page, name);
      const [dl] = await Promise.all([page.waitForEvent('download'), page.click(`[data-csv=${table}]`)]);
      const text = fs.readFileSync(await dl.path(), 'utf8').replace(/^\ufeff/, '');
      expect(text, name).not.toMatch(/[✓✕]|(^|,|· )! ·/m);
      const firstRow = text.split('\r\n')[1].match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((c) => c.replace(/,$/, ''));
      expect(firstRow[col], name).toBe(want);
    }
  });

  test('a cell that a spreadsheet would read as a formula is written as text', async ({ page }) => {
    await open(page, 'red-x');
    await page.evaluate(() => { [...document.querySelectorAll('#tPc tbody tr:first-child td')].find((c) => c.textContent.includes('smaller bores')).textContent = '=HYPERLINK("x")'; });
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-csv=tPc]')]);
    const lines = fs.readFileSync(await dl.path(), 'utf8').split('\r\n');
    expect(lines[1]).toMatch(/,"'=HYPERLINK\(""x""\)"$/);
  });
});

test.describe('fta.html failure rates and larger trees', () => {
  test('works out a basic event probability from a failure rate and an exposure time', async ({ page }) => {
    await open(page, 'fta');
    await page.locator('#viewList').click();
    await page.locator('#outline').getByRole('button', { name: /^B6 · Under-press/ }).click();
    const dlg = page.locator('dialog[open]');
    await dlg.getByLabel('Probability from').selectOption('rate');
    await expect(dlg.getByLabel(/^Probability \(/)).toBeHidden();
    await dlg.getByLabel('Failure rate (per hour)').fill('1e-4');
    await dlg.getByLabel('Exposure time (hours)').fill('1000');
    await expect(dlg).toContainText('P = 1 − e^(−rate × time) = 0.0952');
    await dlg.locator('button.primary').click();
    await expect(dlg).toHaveCount(0);
    const b6 = await page.evaluate(() => JSON.parse(localStorage.getItem('sqcdp_fta_v1')).nodes.find((n) => n.code === 'B6'));
    expect(b6.rate).toBe(0.0001);
    expect(b6.hours).toBe(1000);
    expect(b6.p).toBeCloseTo(1 - Math.exp(-0.1), 12);
    await expect(page.locator('#tImp')).toContainText('Rate 1 × 10⁻⁴ per hour × 1,000 hours');
    // Back to a plain probability: the rate and time are dropped.
    await page.locator('#outline').getByRole('button', { name: /^B6 · Under-press/ }).click();
    await dlg.getByLabel('Probability from').selectOption('p');
    await dlg.getByLabel(/^Probability \(/).fill('0.3');
    await dlg.locator('button.primary').click();
    const again = await page.evaluate(() => JSON.parse(localStorage.getItem('sqcdp_fta_v1')).nodes.find((n) => n.code === 'B6'));
    expect(again.rate).toBeUndefined();
    await expect(page.locator('#summary')).toContainText('about 1 in 5,517');
  });

  test('gives an exact top event probability for a tree of 30 basic events', async ({ page }) => {
    // An OR of 29 ANDs, each of two neighbouring events in a row of 30 (E0 AND E1, E1 AND E2, ...),
    // each event 0.2. The top event is "two neighbours both fail".
    const nodes = [{ id: 'top', parent: null, kind: 'event', gate: 'or', label: 'Top' }];
    for (let i = 0; i < 29; i++) {
      nodes.push({ id: 'g' + i, parent: 'top', kind: 'event', gate: 'and', label: 'Pair ' + i });
      for (const j of [i, i + 1]) nodes.push({ id: `e${i}-${j}`, parent: 'g' + i, kind: 'basic', code: 'E' + j, label: 'Event ' + j, p: 0.2 });
    }
    // Exact answer by counting rows with no two neighbours failed: P(last ok), P(last failed).
    let ok = 0.8, bad = 0.2;
    for (let i = 1; i < 30; i++) [ok, bad] = [(ok + bad) * 0.8, ok * 0.2];
    const exact = 1 - ok - bad; // 0.6386
    expect(exact).toBeCloseTo(0.6386, 4);
    await seed(page, 'sqcdp_fta_v1', JSON.stringify({ version: 1, meta: { title: 'Big tree', unit: '' }, nodes }));
    await open(page, 'fta');
    await expect(page.locator('#warn')).not.toContainText('upper bound');
    // The upper bound from the cut sets would be 1 - 0.96^29 = 0.694.
    await expect(page.locator('#summary')).toContainText('0.639');
  });
});

test.describe('board.html incident export import', () => {
  // Shaped like a SafetyQube "Incidents by Facility" CSV export. Names are made up.
  const CSV = [
    '﻿ID,Title,Type,Status,Date of Occurrence,Criticality / Priority,Facility,Department,Location,Raised On,Raised By',
    'IND1,Trip hazard,Hazard/ Near Miss Report,Closed,03/02/2026,High,Line,Assembly,Bay 1,03/02/2026,Person A',
    'IND2,"Cut hand, glove torn",Accident Report,Closed,03/02/2026,Medium,Line,Assembly,Bay 2,03/02/2026,Person B',
    'IND3,Air line,Hazard/ Near Miss Report,Closed,10/02/2026,Low,Line,Assembly,Bay 3,10/02/2026,Person A',
    'IND4,Strain,Accident Report,Closed,20/02/2026,Low,Line,Offices,,20/02/2026,Person C',
    'IND5,Bump,Accident Report,Closed,28/01/2026,Low,Line,Assembly,,28/01/2026,Person C',
    'IND6,Something,Quality Alert,Closed,05/02/2026,Low,Line,Assembly,,05/02/2026,Person A',
  ].join('\r\n');

  test('marks each day with its most serious event and keeps no names', async ({ page }) => {
    const errors = await open(page, 'board');
    await page.locator('[data-edit="safety"]').click();
    await page.locator('#incidentFile').setInputFiles({ name: 'incidents.csv', mimeType: 'text/csv', buffer: Buffer.from(CSV) });
    const dlg = page.locator('dialog[open]');
    await expect(dlg).toContainText('Import incident export');
    await expect(dlg).toContainText('Quality Alert (1)'); // an unrecognised type is reported, not guessed
    await dlg.locator('select').selectOption('2026-02');
    await expect(dlg).toContainText('2 accidents (2 days), 2 near misses (1 day) this month. Last accident before this month: 2026-01-28.');
    await dlg.getByLabel('Offices: safety cross').uncheck(); // the trend still counts Offices
    await expect(dlg).toContainText('1 accident (1 day), 2 near misses (1 day)');
    await expect(dlg).toContainText('Monthly trend: 3 accidents and 2 near misses over 2 months');
    await dlg.locator('button.primary').click();
    const saved = await page.evaluate(() => localStorage.getItem('sqcdp_board_v1'));
    const safety = JSON.parse(saved).safety;
    expect(safety.month).toBe('2026-02');
    expect(safety.lastIncidentDate).toBe('2026-01-28');
    expect([safety.days[3], safety.days[10], safety.days[20], safety.days[1]]).toEqual(['incident', 'near', 'ok', 'ok']);
    // The export has no safety observation type, so observations are not recorded rather than 0.
    expect(safety.monthly).toEqual([{ month: '2026-01', accidents: 1, near: 0, obs: null }, { month: '2026-02', accidents: 2, near: 2, obs: null }]);
    expect(safety.importDepts).toEqual({ cross: ['Assembly'], trend: ['Assembly', 'Offices'] });
    expect(saved).not.toContain('Person');
    await expect(page.locator('#safetyCounts')).toContainText('Incidents1');
    expect(errors).toEqual([]);
  });

  test('the monthly trend counts months with no events as 0 and can be edited', async ({ page }) => {
    await open(page, 'board');
    await page.locator('[data-edit="safety"]').click();
    const csv = CSV + '\r\nIND7,Slip,Accident Report,Closed,15/04/2026,Low,Line,Assembly,,15/04/2026,Person D';
    await page.locator('#incidentFile').setInputFiles({ name: 'incidents.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    await page.locator('dialog[open] button.primary').click();
    const panel = page.locator('[aria-labelledby="h-acc"]');
    await expect(panel).toContainText('4 accidents');
    await panel.getByText('Show the data as a table').click();
    await expect(panel.locator('table tbody tr')).toHaveCount(4); // Jan to Apr, with March as 0
    await expect(panel.locator('table tbody tr').nth(2)).toHaveText(/March 2026\s*0\s*0/);
    await panel.getByRole('button', { name: 'Edit' }).click();
    const dlg = page.locator('dialog[open]');
    await dlg.getByLabel('Accidents row 3').fill('3'); // March
    await dlg.locator('button.primary').click();
    await expect(panel).toContainText('7 accidents');
  });

  test('the trend can count fewer departments than the cross, and the choice is remembered', async ({ page }) => {
    await open(page, 'board');
    const importFile = async (csv) => {
      await page.locator('[data-edit="safety"]').click();
      await page.locator('#incidentFile').setInputFiles({ name: 'incidents.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    };
    const dlg = page.locator('dialog[open]');
    await importFile(CSV);
    await dlg.getByLabel('Offices: monthly trend').uncheck();
    await dlg.locator('button.primary').click();
    let safety = await page.evaluate(() => JSON.parse(localStorage.getItem('sqcdp_board_v1')).safety);
    expect(safety.monthly).toEqual([{ month: '2026-01', accidents: 1, near: 0, obs: null }, { month: '2026-02', accidents: 1, near: 2, obs: null }]);
    expect(safety.days[20]).toBe('incident'); // the cross still counts Offices
    // Next import: the choices are kept, and a department not seen before is left out of the trend.
    await importFile(CSV + '\r\nIND8,Burn,Accident Report,Closed,12/02/2026,Low,Line,Paint,,12/02/2026,Person E');
    await expect(dlg.getByLabel('Offices: monthly trend')).not.toBeChecked();
    await expect(dlg.getByLabel('Paint: monthly trend')).not.toBeChecked();
    await expect(dlg.getByLabel('Paint: safety cross')).not.toBeChecked();
    await expect(dlg.getByLabel('Assembly: monthly trend')).toBeChecked();
    await dlg.getByLabel('Assembly: monthly trend').uncheck();
    await dlg.locator('button.primary').click();
    await expect(dlg).toHaveCount(1); // at least one department is needed for the trend
  });

  test('imports monthly counts from an Excel chart sheet, keeping other months and figures', async ({ page }) => {
    // Laid out like a chart's data: two blank rows, then a date for each month and a count beside it.
    const XLSX = require('../vendor/xlsx.full.min.js');
    const ws = XLSX.utils.aoa_to_sheet([[null, null], [null, null], [new Date(2026, 9, 1), 4], [new Date(2026, 10, 1), 0], [new Date(2026, 11, 1), 3]], { cellDates: true });
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    const buffer = Buffer.from(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }));
    await open(page, 'board');
    const panel = page.locator('[aria-labelledby="h-acc"]');
    await panel.getByRole('button', { name: 'Edit' }).click();
    await page.locator('#monthlyFile').setInputFiles({ name: 'chart.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer });
    const dlg = page.locator('dialog[open]');
    await expect(dlg).toContainText('3 months, October 2026 to December 2026.');
    await expect(dlg.getByLabel('What Column B counts')).toHaveValue('accidents');
    await dlg.locator('button.primary').click();
    const monthly = await page.evaluate(() => JSON.parse(localStorage.getItem('sqcdp_board_v1')).safety.monthly);
    // The example's months are kept: October and November get the new accidents and keep their near misses.
    expect(monthly.slice(-4)).toEqual([
      { month: '2026-09', accidents: 0, near: 7, obs: 4 }, { month: '2026-10', accidents: 4, near: 5, obs: 3 },
      { month: '2026-11', accidents: 0, near: 2, obs: 2 }, { month: '2026-12', accidents: 3, near: null, obs: null }]);
    await panel.getByText('Show the data as a table').click();
    await expect(panel.locator('table tbody tr').last()).toHaveText(/December 2026\s*3\s*–/);
    await expect(panel).toContainText('* some months not recorded');
  });

  test('imports a CSV of months written as text with accidents and near misses', async ({ page }) => {
    await open(page, 'board');
    const panel = page.locator('[aria-labelledby="h-acc"]');
    await panel.getByRole('button', { name: 'Edit' }).click();
    const csv = 'Month,Accidents,Near misses\nJan 2027,2,9\nFeb-27,1,4\n';
    await page.locator('#monthlyFile').setInputFiles({ name: 'months.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    const dlg = page.locator('dialog[open]');
    await expect(dlg.getByLabel('What Accidents counts')).toHaveValue('accidents');
    await expect(dlg.getByLabel('What Near misses counts')).toHaveValue('near');
    await dlg.locator('button.primary').click();
    const monthly = await page.evaluate(() => JSON.parse(localStorage.getItem('sqcdp_board_v1')).safety.monthly);
    expect(monthly.slice(-2)).toEqual([{ month: '2027-01', accidents: 2, near: 9, obs: null }, { month: '2027-02', accidents: 1, near: 4, obs: null }]);
  });

  test('a monthly sheet named for near misses fills in near misses and keeps the accidents', async ({ page }) => {
    await open(page, 'board');
    const panel = page.locator('[aria-labelledby="h-acc"]');
    await panel.getByRole('button', { name: 'Edit' }).click();
    await page.locator('#monthlyFile').setInputFiles({ name: 'CV line near miss rate.csv', mimeType: 'text/csv', buffer: Buffer.from(',\n01/10/2026,14\n01/11/2026,6\n') });
    const dlg = page.locator('dialog[open]');
    await expect(dlg.getByLabel('What Column B counts')).toHaveValue('near');
    await dlg.locator('button.primary').click();
    const monthly = await page.evaluate(() => JSON.parse(localStorage.getItem('sqcdp_board_v1')).safety.monthly);
    expect(monthly.slice(-2)).toEqual([{ month: '2026-10', accidents: 1, near: 14, obs: 3 }, { month: '2026-11', accidents: 1, near: 6, obs: 2 }]);
  });

  test('a monthly figure left blank in the editor is kept as not recorded', async ({ page }) => {
    await open(page, 'board');
    const panel = page.locator('[aria-labelledby="h-acc"]');
    await panel.getByRole('button', { name: 'Edit' }).click();
    await page.locator('dialog[open]').getByLabel('Near misses row 12').fill('');
    await page.locator('dialog[open] button.primary').click();
    const last = await page.evaluate(() => JSON.parse(localStorage.getItem('sqcdp_board_v1')).safety.monthly.slice(-1)[0]);
    expect(last).toEqual({ month: '2026-11', accidents: 1, near: null, obs: 2 });
  });

  test('the near miss target is drawn on the trend and can be changed or removed', async ({ page }) => {
    await open(page, 'board');
    const panel = page.locator('[aria-labelledby="h-acc"]');
    // The example target is 6 a month; its near misses are 6, 9, 7, 11, 8, 5, 9, 6, 4, 7, 5, 2.
    await expect(panel.locator('#cNear line.target')).toHaveCount(1);
    await expect(panel).toContainText('Target: at least 6 a month');
    await expect(panel).toContainText('Near miss target met in 8 of 12 months');
    const setTarget = async (v) => {
      await page.getByRole('button', { name: 'Board details and targets' }).click();
      await page.locator('dialog[open]').getByLabel('Near misses reported per month, at least (blank for none)').fill(v);
      await page.locator('dialog[open] button.primary').click();
    };
    await setTarget('5');
    await expect(panel).toContainText('Near miss target met in 10 of 12 months');
    await setTarget('');
    await expect(panel.locator('#cNear line.target')).toHaveCount(0);
    await expect(panel).not.toContainText('Near miss target');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('sqcdp_board_v1')).targets.nearMiss)).toBeNull();
  });

  test('the accident target (at most, 0 allowed) is drawn on the trend and can be removed', async ({ page }) => {
    await open(page, 'board');
    const panel = page.locator('[aria-labelledby="h-acc"]');
    // The example target is 0; its accidents are 1, 2, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1.
    await expect(panel.locator('#cAcc line.target')).toHaveCount(1);
    await expect(panel).toContainText('Target: 0 a month');
    await expect(panel).toContainText('Accident target met in 5 of 12 months');
    const setTarget = async (v) => {
      await page.getByRole('button', { name: 'Board details and targets' }).click();
      await page.locator('dialog[open]').getByLabel('Accidents per month, at most (blank for none)').fill(v);
      await page.locator('dialog[open] button.primary').click();
    };
    await setTarget('1');
    await expect(panel).toContainText('Target: at most 1 a month');
    await expect(panel).toContainText('Accident target met in 11 of 12 months');
    await setTarget('');
    await expect(panel.locator('#cAcc line.target')).toHaveCount(0);
    await expect(panel).not.toContainText('Accident target');
  });

  test('counts days since the last accident to the board date, with warnings when records stop short', async ({ page }) => {
    await open(page, 'board');
    const panel = page.locator('[aria-labelledby="h-acc"]');
    await expect(page.locator('#sinceAcc')).toHaveText('18'); // the example's incident on 12 Nov, board date 30 Nov
    await expect(page.locator('#daysSince')).toHaveText('18');
    // The example's longest gap between accidents is 6 May to 22 Jul 2026: 77 days.
    await expect(page.locator('#crossRecord')).toHaveText('Record: 77 days59 days to beat it');
    const boardDate = async (v) => {
      await page.getByRole('button', { name: 'Board details and targets' }).click();
      await page.locator('dialog[open]').getByLabel('Board date').fill(v);
      await page.locator('dialog[open] button.primary').click();
    };
    await boardDate('2026-02-25');
    await page.locator('[data-edit="safety"]').click();
    await page.locator('#incidentFile').setInputFiles({ name: 'incidents.csv', mimeType: 'text/csv', buffer: Buffer.from(CSV) });
    await page.locator('dialog[open]').locator('select').selectOption('2026-02');
    await page.locator('dialog[open] button.primary').click();
    // The example's made-up marks are not kept as a past month.
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('sqcdp_board_v1')).safety.past)).toEqual({});
    // Accidents on 28 Jan, 3 Feb and 20 Feb; the export ends on the 20th, so the cross is marked to there.
    await expect(page.locator('#sinceAcc')).toHaveText('5');
    await expect(page.locator('#daysSince')).toHaveText('5');
    await expect(panel).toContainText('Last accident 20 Feb 2026');
    await expect(panel).toContainText('Longest run without one: 17 days');
    await expect(panel).toContainText('Records end 20 Feb 2026');
    // Marking the rest of the days by hand covers the gap.
    for (const d of ['21', '22', '23', '24', '25']) await page.locator('#cross').getByRole('button', { name: `Day ${d}:` }).click();
    await expect(panel).not.toContainText('Records end');
    await boardDate('2026-04-10');
    await expect(page.locator('#sinceAcc')).toHaveText('49');
    await expect(panel).toContainText('Records end 25 Feb 2026');
    await expect(page.locator('#crossRecord')).toHaveText('Record: 49 daysNew record: this run');
    // A later month with accidents in the monthly figures is flagged.
    await panel.getByRole('button', { name: 'Edit' }).click();
    await page.locator('dialog[open]').getByRole('button', { name: 'Add row' }).click();
    await page.locator('dialog[open]').getByLabel('Accidents row 3').fill('1');
    await page.locator('dialog[open] button.primary').click();
    await expect(panel).toContainText('The monthly figures show an accident in March 2026');
  });

  test('the safety cross shows the near miss record month and this month against it', async ({ page }) => {
    await open(page, 'board');
    // Example near misses by month: the most is 11 in March 2026; November 2026 (the cross's month) has 2.
    await expect(page.locator('#nearRecord')).toHaveText('Near miss record: 11 (March 2026)This month: 2');
    const panel = page.locator('[aria-labelledby="h-acc"]');
    await panel.getByRole('button', { name: 'Edit' }).click();
    await page.locator('dialog[open]').getByLabel('Near misses row 12').fill('14');
    await page.locator('dialog[open] button.primary').click();
    await expect(page.locator('#nearRecord')).toHaveText('Near miss record: 11 (March 2026)New record this month: 14');
  });

  test('the import does not mark days after the export ends as no incident', async ({ page }) => {
    await open(page, 'board'); // board date 30 Nov 2026, after the export's last date of 20 Feb 2026
    await page.locator('[data-edit="safety"]').click();
    await page.locator('#incidentFile').setInputFiles({ name: 'incidents.csv', mimeType: 'text/csv', buffer: Buffer.from(CSV) });
    await page.locator('dialog[open]').locator('select').selectOption('2026-02');
    await page.locator('dialog[open] button.primary').click();
    const days = await page.evaluate(() => JSON.parse(localStorage.getItem('sqcdp_board_v1')).safety.days);
    expect([days[19], days[20], days[21], days[28]]).toEqual(['ok', 'incident', undefined, undefined]);
    await expect(page.locator('[aria-labelledby="h-acc"]')).toContainText('Records end 20 Feb 2026');
  });

  test('the trend panel shows the record run of months without an accident', async ({ page }) => {
    await open(page, 'board');
    const panel = page.locator('[aria-labelledby="h-acc"]');
    // Example accidents: Dec 1, Jan 2, Feb 0, Mar 1, Apr 0, May 1, Jun 0, Jul 1, Aug 0, Sep 0, Oct 1, Nov 1.
    await expect(panel.locator('#trendAccRecord')).toHaveText(/^Accident-free record: 2 months \(Aug 26 – Sept? 26\)Current run: 0 months$/);
    await expect(panel.locator('#cAcc rect.best-band')).toHaveCount(1);
    await expect(panel.locator('#cAcc')).toContainText('★ Record run without an accident');
    // A month not recorded breaks a run: blank September, and the record becomes a single month.
    await panel.getByRole('button', { name: 'Edit' }).click();
    await page.locator('dialog[open]').getByLabel('Accidents row 10').fill('');
    await page.locator('dialog[open] button.primary').click();
    await expect(panel.locator('#trendAccRecord')).toHaveText('Accident-free record: 1 month (Feb 26)Current run: 0 months');
  });

  test('the Safety summary shows the near miss trend for the last 12 months', async ({ page }) => {
    await open(page, 'board');
    const spark = page.locator('#letters #nearSpark');
    await expect(spark).toContainText('Near misses, 12 mo: 2 latest · avg 6.6');
    await expect(spark.locator('svg')).toHaveAttribute('aria-label', 'Near misses, last 12 months: latest 2 (November 2026), average 6.6, target at least 6');
    await expect(spark.locator('rect')).toHaveCount(12);
    await expect(spark.locator('line')).toHaveCount(1); // the target
    // With fewer than two months of near misses there is no trend to show.
    await page.locator('[aria-labelledby="h-acc"]').getByRole('button', { name: 'Edit' }).click();
    const dlg = page.locator('dialog[open]');
    while (await dlg.getByRole('button', { name: /^Remove/ }).count() > 1) await dlg.getByRole('button', { name: /^Remove/ }).first().click();
    await dlg.locator('button.primary').click();
    await expect(page.locator('#letters #nearSpark')).toHaveCount(0);
  });

  test('the Safety summary shows the safety observation trend where it is recorded', async ({ page }) => {
    await open(page, 'board');
    const spark = page.locator('#letters #obsSpark');
    await expect(spark).toContainText('Observations, 12 mo: 2 latest · avg 3.3');
    await expect(spark.locator('svg')).toHaveAttribute('aria-label', 'Safety observations, last 12 months: latest 2 (November 2026), average 3.3, target at least 3');
    await expect(spark.locator('rect')).toHaveCount(12);
    await expect(spark.locator('line')).toHaveCount(1); // the target, at least 3
    await expect(spark.locator('svg')).toHaveAttribute('aria-label', /, target at least 3$/);
    // Example observations: 3, 4, 2, 5, 3, 4, 2, 3, 5, 4, 3, 2 against at least 3.
    await expect(page.locator('#obsTarget')).toContainText('Observation target met in 9 of 12 months');
    await page.getByRole('button', { name: 'Board details and targets' }).click();
    await page.locator('dialog[open]').getByLabel('Safety observations per month, at least (blank for none)').fill('');
    await page.locator('dialog[open] button.primary').click();
    await expect(spark.locator('line')).toHaveCount(0);
    await expect(page.locator('#obsTarget')).toHaveCount(0);
    // An export with no observation type: nothing to show.
    await page.locator('[data-edit="safety"]').click();
    await page.locator('#incidentFile').setInputFiles({ name: 'incidents.csv', mimeType: 'text/csv', buffer: Buffer.from(CSV) });
    await page.locator('dialog[open] button.primary').click();
    await expect(page.locator('#letters #obsSpark')).toHaveCount(0);
    await expect(page.locator('#letters #nearSpark')).toHaveCount(1);
  });

  test('the Safety summary counts incidents and near misses as events where it can', async ({ page }) => {
    await open(page, 'board');
    const sub = page.locator('#letters .letter.p-s .sub');
    await expect(sub).toHaveText('1 incident, 2 near misses this month'); // the example's monthly figures for November
    await page.locator('[data-edit="safety"]').click();
    await page.locator('#incidentFile').setInputFiles({ name: 'incidents.csv', mimeType: 'text/csv', buffer: Buffer.from(CSV) });
    const dlg = page.locator('dialog[open]');
    await dlg.locator('select').selectOption('2026-02');
    await dlg.getByLabel('Offices: monthly trend').uncheck();
    await dlg.locator('button.primary').click();
    // February from the export: 2 accidents and 2 near misses, though the near misses fall on 1 near-miss day.
    await expect(sub).toHaveText('2 incidents, 2 near misses this month');
    // A change by hand on the cross: the export's counts no longer apply, so the monthly figures (no Offices) are used.
    await page.locator('#cross').getByRole('button', { name: 'Day 1:' }).click();
    await expect(sub).toHaveText('1 incident, 2 near misses this month');
    // A month with neither: days marked on the cross, worded as days.
    await page.locator('[data-edit="safety"]').click();
    await page.locator('dialog[open]').getByLabel('Month shown on the cross').fill('2026-05');
    await page.locator('dialog[open] button.primary').click();
    await expect(sub).toHaveText('0 incident days, 0 near-miss days this month');
  });

  test('the trend panel counts safety observations where they are recorded', async ({ page }) => {
    await open(page, 'board');
    const panel = page.locator('[aria-labelledby="h-acc"]');
    await expect(panel.locator('#obsCount')).toHaveText('40 safety observations'); // the example's 12 months
    // An export with observations counts them by month.
    const csv = CSV + '\r\nIND9,Good housekeeping,Safety Observation,Closed,11/02/2026,Low,Line,Assembly,,11/02/2026,Person F';
    await page.locator('[data-edit="safety"]').click();
    await page.locator('#incidentFile').setInputFiles({ name: 'incidents.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    await page.locator('dialog[open] button.primary').click();
    await expect(panel.locator('#obsCount')).toHaveText('1 safety observation');
    // An export without them leaves them out.
    await page.locator('[data-edit="safety"]').click();
    await page.locator('#incidentFile').setInputFiles({ name: 'incidents.csv', mimeType: 'text/csv', buffer: Buffer.from(CSV) });
    await page.locator('dialog[open] button.primary').click();
    await expect(panel.locator('#obsCount')).toHaveCount(0);
    // A monthly sheet column can be set to safety observations.
    await panel.getByRole('button', { name: 'Edit' }).click();
    await page.locator('#monthlyFile').setInputFiles({ name: 'obs.csv', mimeType: 'text/csv', buffer: Buffer.from('Month,Safety observations\nJan 2026,5\nFeb 2026,7\n') });
    await expect(page.locator('dialog[open]').getByLabel('What Safety observations counts')).toHaveValue('obs');
    await page.locator('dialog[open] button.primary').click();
    await expect(panel.locator('#obsCount')).toHaveText('12 safety observations');
  });

  test('the trend panel marks the near miss record month', async ({ page }) => {
    await open(page, 'board');
    const panel = page.locator('[aria-labelledby="h-acc"]');
    await expect(panel.locator('#trendNearRecord')).toHaveText('Near miss record: 11 (March 2026)');
    await expect(panel.locator('#cNear rect.bar.best')).toHaveCount(1);
    await expect(panel.locator('#cNear')).toContainText('11 ★');
    await expect(panel.locator('#cNear')).toContainText('★ Record month');
    await expect(panel.locator('#cAcc rect.bar.best')).toHaveCount(0);
  });

  test('refuses a file without dates and event types', async ({ page }) => {
    await open(page, 'board');
    await page.locator('[data-edit="safety"]').click();
    await page.locator('#incidentFile').setInputFiles({ name: 'other.csv', mimeType: 'text/csv', buffer: Buffer.from('Name,Score\nA,1\n') });
    await expect(page.locator('body')).toContainText('nothing was changed');
  });
});

test.describe('tool-guide.html', () => {
  // The page scrolls smoothly to each answer, and a click made while it is still moving can land beside the button.
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('two answers lead to a tool, its link and what it works with', async ({ page }) => {
    const errors = await open(page, 'tool-guide');
    const answer = page.locator('#answer');
    await page.getByRole('button', { name: /^Decide where to focus/ }).click();
    await expect(answer.locator('.tool')).toHaveText('Pareto analysis');
    await expect(answer.locator('a.btn')).toHaveAttribute('href', 'board.html#pareto');

    await page.getByRole('button', { name: /^Find out why OEE has fallen/ }).click();
    await expect(answer.locator('.tool')).toHaveText('OEE loss tree');
    await expect(answer.locator('a.btn')).toHaveAttribute('href', 'board.html#loss');

    await page.getByRole('button', { name: /^Find the cause of a problem/ }).click();
    await expect(answer).toHaveCount(0);
    await expect(page.locator('#q2-cause')).toBeVisible();
    await expect(page.locator('#q2-prevent')).toBeHidden();
    await page.getByRole('button', { name: /^Serious or customer-facing/ }).click();
    await expect(answer.locator('.tool')).toHaveText('8D');
    await expect(answer).toContainText('step D7 sends a row to the process FMEA');
    await expect(page.getByRole('button', { name: /^Serious or customer-facing/ })).toHaveAttribute('aria-pressed', 'true');

    await page.getByRole('button', { name: /^Stop a problem before it happens/ }).click();
    await page.getByRole('button', { name: /^One serious failure with several routes/ }).click();
    await expect(answer.locator('a.btn')).toHaveAttribute('href', 'fta.html');

    await page.getByRole('button', { name: /^Make a change safely/ }).click();
    await expect(answer.locator('a.btn')).toHaveAttribute('href', 'moc.html');

    await page.getByRole('button', { name: 'Start again' }).click();
    await expect(answer).toHaveCount(0);
    await expect(page.locator('#q2-prevent')).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('every answer has a tool, and the glance list covers every tool page', async ({ page }) => {
    await open(page, 'tool-guide');
    const hrefs = await page.$$eval('#glance a[href]', (as) => as.map((a) => a.getAttribute('href').split('#')[0]));
    for (const t of ['board', ...TOOLS]) expect(hrefs).toContain(`${t}.html`);
    for (const [q1, q2s] of [['Find the cause', 6], ['Stop a problem', 4], ['Improve a process', 7]]) {
      await page.getByRole('button', { name: new RegExp('^' + q1) }).click();
      const opts = page.locator('fieldset:not([hidden]) .opt[data-q="2"]');
      await expect(opts).toHaveCount(q2s);
      for (let i = 0; i < q2s; i++) {
        await opts.nth(i).click();
        await expect(page.locator('#answer .tool')).not.toBeEmpty();
      }
    }
    for (const [q1, tool] of [['Decide where to focus', 'Pareto analysis'], ['Find out why OEE has fallen', 'OEE loss tree'], ['Make a change safely', 'Management of Change']]) {
      await page.getByRole('button', { name: new RegExp('^' + q1) }).click();
      await expect(page.locator('#answer .tool')).toHaveText(tool);
    }
  });

  test('new answers reach the portfolio hub tools, and the hub list covers them', async ({ page }) => {
    const errors = await open(page, 'tool-guide');
    const HUB = 'https://rmilburn1980.github.io/';
    const answer = page.locator('#answer');
    for (const [q1, q2, tool, href] of [
      ['Find the cause', 'An accident, injury or near miss', 'Causal Tree Builder', 'causal-tree-builder.html'],
      ['Find the cause', 'A measure has moved', 'SPC Control Chart', 'spc-control-chart.html'],
      ['Stop a problem', 'The risks of a task or area', 'Risk Assessment Dashboard', 'risk-assessment-dashboard.html'],
      ['Improve a process', 'Changeover time', 'SMED Changeover Simulator', 'smed-simulator.html'],
      ['Improve a process', 'A whole process, end to end', 'SIPOC and Value Stream Map', 'sipoc-vsm-tool.html'],
    ]) {
      await page.getByRole('button', { name: new RegExp('^' + q1) }).click();
      await page.getByRole('button', { name: new RegExp('^' + q2) }).click();
      await expect(answer.locator('.tool')).toHaveText(tool);
      await expect(answer.locator('a.btn')).toHaveAttribute('href', HUB + href);
    }
    await page.getByRole('button', { name: /^Improve a process/ }).click();
    await page.getByRole('button', { name: /^An untidy or disorganised area/ }).click();
    await expect(answer.locator('.tool')).toHaveText('5S audit');
    await expect(answer.locator('a.btn')).toHaveAttribute('href', '5s.html');
    await page.getByRole('button', { name: /^Yield, scrap or a quality measure/ }).click();
    await expect(answer.locator('.tool')).toHaveText('DMAIC project');
    await expect(answer.locator('ul.also a').first()).toHaveAttribute('href', HUB + 'dmaic-fpy-dashboard.html');
    const hub = await page.$$eval('#glance-hub a[href]', (as) => as.map((a) => a.getAttribute('href')));
    expect(hub).toHaveLength(18);
    for (const h of hub) expect(h.startsWith(HUB)).toBe(true);
    expect(errors).toEqual([]);
  });
});

test.describe('board.html OEE loss tree', () => {
  test('splits the example into the six big losses and ranks by minutes or stops', async ({ page }) => {
    const errors = await open(page, 'board');
    const tree = page.locator('#lossTree');
    await expect(tree).toContainText('Availability');
    await expect(tree.locator('.leaf', { hasText: 'Equipment failure' })).toContainText('67 min');
    await expect(tree.locator('.leaf', { hasText: 'Idling and minor stops' })).toContainText('52 stops');
    await expect(tree.locator('.leaf', { hasText: 'Equipment failure' })).toContainText('Most minutes');
    await expect(tree.locator('.leaf', { hasText: 'Idling and minor stops' })).toContainText('Most stops');
    await expect(page.locator('#lossNote')).toContainText('OEE 78.0%');
    await expect(page.locator('#lossNote')).toContainText('(Other)');

    await page.locator('[data-rank="stops"]').click();
    await expect(page.locator('[data-rank="stops"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#cDt svg')).toHaveAttribute('aria-label', 'Stops by reason code');
    // Ranking is a view, not a change to undo or save
    await expect(page.locator('#btnUndo')).toBeDisabled();

    await page.getByRole('button', { name: /Start a fishbone: Feeder jams/ }).click();
    await expect(page.locator('dialog').getByLabel('Problem statement')).toHaveValue(/^Feeder jams \(short stops\) \(Idling and minor stops, performance loss\): 28 min over 41 stops/);
    expect(errors).toEqual([]);
  });

  test('places older downtime rows with no loss by their reason', async ({ page }) => {
    await seed(page, 'sqcdp_board_v1', JSON.stringify({ meta: { date: '2026-11-30' }, days: [],
      downtime: [{ code: 'X1', reason: 'Changeover', mins: 30 }, { code: 'X2', reason: 'Start-up scrap', mins: 5 }] }));
    const errors = await open(page, 'board');
    expect(errors).toEqual([]);
    await expect(page.locator('#lossTree .leaf', { hasText: 'Set-up and adjustments' })).toContainText('30 min');
    await expect(page.locator('#lossTree .leaf', { hasText: 'Reduced yield (start-up)' })).toContainText('5 min');
    await page.locator('#loss').getByRole('button', { name: 'Edit losses' }).click();
    await expect(page.locator('dialog').getByLabel('Loss row 1')).toHaveValue('setup');
  });
});

test.describe('board.html status summary', () => {
  test('the Delivery tile leads with the measure behind its status', async ({ page }) => {
    const errors = await open(page, 'board');
    // In the example on-time delivery meets its target but OEE (77.7%) does not, so OEE leads.
    const tile = page.locator('#letters .letter.p-d');
    await expect(tile.locator('.status')).toContainText('Action needed');
    await expect(tile.locator('.val')).toHaveText('OEE 77.7%');
    await expect(tile.locator('.sub')).toHaveText('Target 85% · 95% on time · 420/400 units');
    expect(errors).toEqual([]);
  });

  test('with every Delivery measure on target, the tile shows on-time delivery', async ({ page }) => {
    await seed(page, 'sqcdp_board_v1', JSON.stringify({ meta: { date: '2026-11-30' },
      days: [{ date: '2026-11-30', fpy: 99, actual: 400, target: 400, otd: 98, avail: 95, perf: 95, qual: 99 }] }));
    const errors = await open(page, 'board');
    const tile = page.locator('#letters .letter.p-d');
    await expect(tile.locator('.status')).toContainText('On target');
    await expect(tile.locator('.val')).toHaveText('98% on time');
    expect(errors).toEqual([]);
  });

  test('each tile has a small chart of its own figures, against its target', async ({ page }) => {
    const errors = await open(page, 'board');
    const label = (id) => page.locator(`#letters #${id} svg`);
    await expect(label('qTrend')).toHaveAttribute('aria-label', 'First pass yield, last 8 days: latest 97.2%, average 97.1%, target 98.0%');
    await expect(page.locator('#qTrend')).toContainText('FPY, 8 days: 97.2% latest · avg 97.1%');
    // Delivery draws the measure the tile leads with, which is OEE here.
    await expect(label('dTrend')).toHaveAttribute('aria-label', /^OEE, last 8 days: latest 77\.7%, average 78\.0%, target 85\.0%$/);
    await expect(label('cBars')).toHaveAttribute('aria-label', 'Spend against budget by category: Labour +6.0%, Material +4.8%, Energy −6.1%, Consumables −7.0%');
    await expect(page.locator('#cBars rect.off')).toHaveCount(1); // Labour, the only one more than 5% over
    await expect(page.locator('#pBars rect')).toHaveCount(7);
    await expect(page.locator('#pBars')).toContainText('Qualified people per task: lowest 3, need 3');
    // Each tile has its own colour, and the status stays on a white label.
    const bg = await page.locator('#letters .letter').evaluateAll((a) => a.map((e) => getComputedStyle(e).backgroundImage));
    expect(new Set(bg).size).toBe(5);
    for (const c of await page.locator('#letters .status').evaluateAll((a) => a.map((e) => getComputedStyle(e).backgroundColor))) expect(c).toBe('rgb(255, 255, 255)');
    expect(errors).toEqual([]);
  });

  test('a chart leaves out days with no figure, and is not drawn with nothing to compare', async ({ page }) => {
    const day = (date, fpy) => ({ date, fpy, actual: 400, target: 400, otd: 98, avail: 95, perf: 95, qual: 99 });
    await seed(page, 'sqcdp_board_v1', JSON.stringify({ meta: { date: '2026-11-30' }, cost: [], skills: { people: [], tasks: [], levels: {} },
      days: [day('2026-11-28', 99), day('2026-11-29', 0), day('2026-11-30', 97)] }));
    const errors = await open(page, 'board');
    await expect(page.locator('#qTrend')).toContainText('FPY, 2 days: 97.0% latest · avg 98.0%');
    await expect(page.locator('#dTrend')).toContainText('On time, 3 days: 98.0% latest');
    await expect(page.locator('#cBars, #pBars')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('a board with one day draws no trend', async ({ page }) => {
    await seed(page, 'sqcdp_board_v1', JSON.stringify({ meta: { date: '2026-11-30' },
      days: [{ date: '2026-11-30', fpy: 99, actual: 400, target: 400, otd: 98, avail: 95, perf: 95, qual: 99 }] }));
    const errors = await open(page, 'board');
    await expect(page.locator('#letters .letter')).toHaveCount(5);
    await expect(page.locator('#qTrend, #dTrend')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('each tile links to its pillar, and the panels follow S, Q, C, D, P', async ({ page }) => {
    await open(page, 'board');
    for (const l of ['s', 'q', 'c', 'd', 'p']) {
      await expect(page.locator(`#letters .letter.p-${l}`)).toHaveAttribute('href', `#sec-${l}`);
      await expect(page.locator(`#sec-${l}`)).toHaveClass(new RegExp(`p-${l}`));
    }
    const order = await page.locator('.pillars > section[class*=" p-"]').evaluateAll((s) => s.map((x) => x.className.match(/ p-([sqcdp])/)[1]).join(''));
    expect(order).toMatch(/^s+q+c+d+p+$/);
    await page.locator('#letters .letter.p-p').click();
    await expect(page.locator('#sec-p')).toBeInViewport();
  });

  test('the safety trend column keeps its records under "More safety records"', async ({ page }) => {
    await open(page, 'board');
    const more = page.locator('#kAcc details.k-more');
    await expect(more).not.toHaveAttribute('open');
    await expect(page.locator('#trendNearRecord')).toBeHidden();
    await more.locator('summary').click();
    await expect(page.locator('#trendNearRecord')).toBeVisible();
    await expect(page.locator('#kAcc')).toContainText('Accident target met in 5 of 12 months');
  });
});

test.describe('tool-demo.html', () => {
  test('steps each example to its tool, and the map covers the guide\'s nineteen answers', async ({ page }) => {
    const errors = await open(page, 'tool-demo');
    await page.locator('#play').click();
    await expect(page.locator('#play')).toHaveText('Play');
    await expect(page.locator('#strip button')).toHaveCount(14);
    await page.locator('#strip button').nth(5).click();
    await expect(page.locator('#tool .name')).toHaveCount(0);
    for (let i = 0; i < 3; i++) await page.locator('#step').click();
    await expect(page.locator('#tool .name')).toHaveText('Red X search');
    await expect(page.locator('#q2 [aria-pressed=true]')).toHaveText('Stubborn variation');
    await expect(page.locator('#tool a.open')).toHaveAttribute('href', 'red-x.html');
    await expect(page.locator('.leaf')).toHaveCount(20);
    await page.locator('#own').click();
    await page.locator('.chip[data-q1="improve"]').click();
    await page.locator('.chip[data-q2="flow"]').click();
    await expect(page.locator('#tool .name')).toHaveText('SIPOC and value stream map');
    expect(errors).toEqual([]);
  });

  test('the guide links to the demo', async ({ page }) => {
    await open(page, 'tool-guide');
    await expect(page.locator('main a[href="tool-demo.html"]')).toHaveCount(1);
  });
});

test.describe('line.html', () => {
  const board = (page) => page.frameLocator('#frame');
  const feed = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('sqcdp_line_demo_feed')));

  test('fills in the Quality and Delivery panels, and marks them as from the feed', async ({ page }) => {
    const errors = await open(page, 'line');
    const b = board(page);
    await expect(b.locator('#feedNote')).toContainText('Line paused. Feed last updated 30 Nov, 09:00');
    await expect(b.locator('.fed')).toHaveCount(6);
    await expect(b.locator('.fed').first()).toContainText('From the feed');
    const today = (await feed(page)).days.at(-1);
    await expect(b.locator('#kThr')).toContainText(String(today.actual));
    await page.locator('#endDay').click();
    const done = (await feed(page)).days.at(-1);
    expect(done.target).toBe(400);
    await expect(b.locator('#kThr')).toContainText(String(done.actual));
    await expect(b.locator('#meta')).toContainText('1 Dec 2026');
    expect(errors).toEqual([]);
  });

  test('a breakdown stops the line and reaches the board', async ({ page }) => {
    await open(page, 'line');
    const mins = async () => (await feed(page)).downtime.find((r) => r.code === 'M1');
    const before = await mins();
    await page.locator('[data-fault=M1]').click();
    await expect(page.locator('#stations .stop')).toContainText('Breakdown');
    await expect(page.locator('#log tr').first()).toContainText('Press: breakdown');
    await page.locator('#endDay').click();
    const after = await mins();
    expect(after.stops).toBeGreaterThan(before.stops);
    expect(after.mins).toBeGreaterThanOrEqual(before.mins + 12);
  });

  for (const [kind, word, colour] of [['replace', 'It held', 'good'], ['adjust', 'It faded', 'bad']]) {
    test(`four weeks after the "${kind}" fix, the counts say: ${word}`, async ({ page }) => {
      await open(page, 'line');
      await page.locator(`[data-fix=${kind}]`).click();
      await expect(page.locator('#verdict')).toContainText('Too early to say');
      await page.locator('#skip').click();
      await expect(page.locator('#verdict')).toContainText(word);
      await expect(page.locator('#verdict')).toHaveClass(`verdict ${colour}`);
      await expect(board(page).locator('#meta')).toContainText('28 Dec 2026');
    });
  }

  test('puts the lost time in pounds, and shows what a fix saved', async ({ page }) => {
    await open(page, 'line');
    const pounds = async (re) => Number((await page.locator('#costHead').innerText()).match(re)[1].replace(/,/g, ''));
    await expect(page.locator('#costRows tr').first()).toContainText('Feeder jams');
    const at12 = await pounds(/jams cost about £([\d,]+) a week/);
    // Checked against the feed: jam minutes on the 7 full shifts, at 0.97 units a minute and the line's yield.
    const f = await feed(page), jam = f.downtime.find((r) => r.code === 'M8');
    expect(at12).toBeGreaterThan(jam.mins * 0.85 * 0.97 * 0.97 * 12);
    expect(at12).toBeLessThan(jam.mins * 0.97 * 12);
    await page.locator('#margin').fill('24');
    expect(Math.abs((await pounds(/jams cost about £([\d,]+) a week/)) - at12 * 2)).toBeLessThanOrEqual(1);
    await page.locator('#margin').fill('');
    await expect(page.locator('#costHead')).toHaveText('Type in a margin to see the cost.');
    await expect(page.locator('#cost')).not.toContainText('NaN');
    await page.locator('#margin').fill('12');
    await page.locator('[data-fix=replace]').click();
    await expect(page.locator('#costHead')).toContainText('Before the fix');
    await page.locator('#skip').click();
    expect(await pounds(/now cost about £([\d,]+) a week/)).toBeLessThan(at12 * 0.3);
    expect(await pounds(/against £([\d,]+) before/)).toBe(at12);
    expect(await pounds(/Saved since the fix: about £([\d,]+)/)).toBeGreaterThan(at12 * 2);
  });

  test('the tour steps through the story, goes back, and closes', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = await open(page, 'line');
    const title = page.locator('#tourTitle'), next = page.locator('#tourNext');
    await page.locator('#margin').fill('20');
    await page.locator('#tourGo').click();
    await expect(title).toBeFocused();
    await expect(page.locator('#tourBack')).toBeDisabled();
    await next.click();
    await expect(page.locator('#stations .stop')).toContainText('Breakdown');
    await next.click();
    await expect(board(page).locator('[data-rank=stops]')).toHaveAttribute('aria-pressed', 'true');
    await expect(board(page).locator('#loss')).toBeInViewport();
    await next.click();
    await expect(page.locator('#tourText')).toContainText('At £20 a unit');
    await next.click();
    await expect(page.locator('#tourText')).toContainText('It faded');
    await next.click();
    await expect(page.locator('#tourText')).toContainText('It held');
    await page.locator('#tourBack').click();
    await expect(page.locator('#tourText')).toContainText('It faded');
    await next.click();
    await next.click();
    await expect(page.locator('#tourCount')).toHaveText('Step 7 of 7');
    await expect(page.locator('#tourText')).toContainText('Saved since the fix');
    await expect(next).toBeHidden();
    await expect(page.locator('#tourLink')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#tour')).toBeHidden();
    await expect(page.locator('#tourGo')).toBeFocused();
    expect(errors).toEqual([]);
  });

  test('each tour step sends the board its figures once, as every send redraws it', async ({ page }) => {
    await open(page, 'line');
    await page.locator('#tourGo').click();
    // To the steps where the line is stopped, so no timed sends are counted.
    for (let i = 0; i < 2; i++) await page.locator('#tourNext').click();
    await board(page).locator('body').evaluate(() => { window.sends = 0; window.addEventListener('message', (e) => { if (e.data && e.data.app === 'sqcdp-line-demo') window.sends++; }); });
    const sends = () => board(page).locator('body').evaluate(() => window.sends);
    for (let n = 1; n <= 4; n++) {
      await page.locator('#tourNext').click();
      await expect.poll(sends).toBe(n);
    }
    await page.waitForTimeout(200);
    expect(await sends()).toBe(4);
  });

  test('the tour fits a phone and keeps what was typed on the board', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, 'line');
    await board(page).getByRole('button', { name: /Start a fishbone: Feeder jams/ }).click();
    await page.locator('#frame').evaluate((f) => f.scrollIntoView());
    await board(page).getByRole('button', { name: 'Save', exact: true }).click();
    await page.locator('#tourGo').click();
    for (let i = 1; i <= 7; i++) {
      await expect(page.locator('#tourCount')).toHaveText(`Step ${i} of 7`);
      const box = await page.locator('#tour').boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(390);
      expect(box.height).toBeLessThan(844 / 2);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
      const small = await page.locator('#tour button, #tour a').evaluateAll((n) => n.filter((e) => e.checkVisibility() && e.getBoundingClientRect().height < 44).map((e) => e.textContent));
      expect(small).toEqual([]);
      if (i < 7) await page.locator('#tourNext').click();
    }
    await expect(board(page).locator('#rcaSel option')).toContainText(['Feeder jams']);
  });

  test('a fishbone starts with the feed as evidence, and Start again clears it', async ({ page }) => {
    await open(page, 'line');
    const b = board(page);
    await b.getByRole('button', { name: /Start a fishbone: Feeder jams/ }).click();
    await expect(b.locator('dialog input').first()).toHaveValue(/Feeder jams.* stops .*last 7 full shifts\. Source: simulated line feed, 30 Nov, 09:00/);
    await b.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(b.locator('#rcaSel option').filter({ hasText: '(Open)' })).toContainText(['Feeder jams']);
    await page.locator('#endDay').click();
    await expect(b.locator('#rcaSel option').filter({ hasText: '(Open)' })).toContainText(['Feeder jams']);
    await page.locator('#reset').click();
    await expect(b.locator('#rcaSel option')).toHaveText(['D · Feeder jams: parts sticking on the feeder track (Closed)']);
  });

  test('an update waits while a dialog is open on the board', async ({ page }) => {
    await open(page, 'line');
    const b = board(page);
    await b.locator('button.btn.primary').first().click();
    await page.locator('#endDay').click();
    await page.waitForTimeout(700);
    await expect(b.locator('#feedNote')).toContainText('30 Nov, 09:00');
    await page.locator('#frame').evaluate((f) => f.scrollIntoView());
    await b.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(b.locator('#feedNote')).toContainText('1 Dec, 06:00');
  });

  // Safari drops a click if the words under the pointer are replaced between press and release, and the line redraws four times a second.
  test('a slow press on Pause is not lost while the line runs', async ({ page }) => {
    const errors = await open(page, 'line');
    const run = page.locator('#run');
    await run.click();
    await expect(run).toHaveText('Pause');
    await run.evaluate((b) => { window.words = b.firstChild; });
    const clock = await page.locator('#clock').innerText();
    await expect(page.locator('#clock')).not.toHaveText(clock);
    expect(await run.evaluate((b) => b.firstChild === window.words)).toBe(true);
    await run.click({ delay: 700 });
    await expect(run).toHaveText('Start the line');
    expect(errors).toEqual([]);
  });

  // A browser with no WebGL shows the message instead, which the last 3D test covers. Chromium always has it.
  const has3d = async (page, browserName) => {
    const ok = await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'));
    if (browserName === 'chromium') expect(ok).toBe(true);
    return ok;
  };

  test('the 3D view loads when asked, shows the same states as the cards, and gives each station\'s figures', async ({ page, browserName }) => {
    const errors = await open(page, 'line');
    test.skip(!(await has3d(page, browserName)), 'no WebGL in this browser');
    const go = page.locator('#go3d'), tags = page.locator('#stage .tag');
    expect(await page.evaluate(() => typeof window.THREE)).toBe('undefined');
    await go.click();
    await expect(page.locator('#stage canvas')).toBeVisible();
    await expect(go).toHaveAttribute('aria-expanded', 'true');
    await expect(tags).toHaveCount(5);
    const states = (sel) => page.locator(sel).allInnerTexts();
    expect(await states('#stage .tag span')).toEqual(await states('#stations span'));

    await page.locator('[data-fault=M1]').click();
    await expect(page.locator('#stage .tag.stop')).toHaveText('PressBreakdown');
    await page.locator('#run').click();
    expect(await states('#stage .tag span')).toEqual(await states('#stations span'));

    await tags.nth(1).click();
    await expect(tags.nth(1)).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#facts')).toContainText(/^Press today: \d+ breakdowns?, \d+ minutes? lost/);
    await tags.nth(4).click();
    await expect(tags.nth(1)).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#facts')).toContainText(`Pack today: ${await page.locator('#nums dd').first().innerText()} good units`);

    // The picture is really drawn: turning it changes what is on the screen, and Reset view puts it back.
    const at = () => tags.nth(0).evaluate((t) => t.style.transform);
    // Both places are read after a fresh drawing, as the names move a little when the words in them change.
    await page.getByRole('button', { name: 'Reset view' }).click();
    await page.evaluate(() => new Promise((done) => { let n = 3; const next = () => (n-- ? requestAnimationFrame(next) : done()); next(); }));
    const place = await at(), before = await page.locator('#stage').screenshot();
    await page.getByRole('button', { name: 'Turn left' }).click();
    await expect.poll(at).not.toBe(place);
    expect((await page.locator('#stage').screenshot()).equals(before)).toBe(false);
    await page.getByRole('button', { name: 'Reset view' }).click();
    await expect.poll(at).toBe(place);

    await go.click();
    await expect(page.locator('#view3d')).toBeHidden();
    await expect(page.locator('#stations li')).toHaveCount(5);
    expect(errors).toEqual([]);
  });

  test('a station that is chosen floats off the line, one at a time, and every name can still be chosen', async ({ page, browserName }) => {
    const errors = await open(page, 'line');
    test.skip(!(await has3d(page, browserName)), 'no WebGL in this browser');
    await page.locator('#go3d').click();
    const tags = page.locator('#stage .tag'), risen = () => tags.evaluateAll((n) => n.map((t) => Number(t.dataset.risen || 0)));
    await expect(tags).toHaveCount(5);
    expect(await risen()).toEqual([0, 0, 0, 0, 0]);
    // The names stay in their places, so the one floating never covers the next.
    for (let i = 0; i < 5; i++) {
      await tags.nth(i).click();
      await expect.poll(risen, { timeout: 15000 }).toEqual([0, 1, 2, 3, 4].map((k) => +(k === i)));
    }
    await tags.nth(4).click();
    await expect.poll(risen, { timeout: 15000 }).toEqual([0, 0, 0, 0, 0]);
    // With reduced motion it stays on the line, marked by its ring.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await tags.nth(2).click();
    await expect(tags.nth(2)).toHaveAttribute('aria-pressed', 'true');
    await page.waitForTimeout(300);
    expect(await risen()).toEqual([0, 0, 0, 0, 0]);
    expect(errors).toEqual([]);
  });

  test('the 3D view fits a phone', async ({ page, browserName }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = await open(page, 'line');
    test.skip(!(await has3d(page, browserName)), 'no WebGL in this browser');
    await page.locator('#go3d').click();
    await expect(page.locator('#stage canvas')).toBeVisible();
    await page.locator('[data-fault=M4]').click();
    await expect(page.locator('#stage .tag.stop')).toHaveAttribute('aria-label', 'Assembly: No material');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    const small = await page.locator('#view3d button, #go3d').evaluateAll((n) => n.filter((e) => e.getBoundingClientRect().height < 44 || e.getBoundingClientRect().width < 44).map((e) => e.textContent));
    expect(small).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('without the 3D library the page says so, and the cards still work', async ({ page }) => {
    const errors = await open(page, 'line');
    await page.route('**/three.min.js', (r) => r.abort());
    await page.locator('#go3d').click();
    await expect(page.locator('#msg3d')).toContainText('The 3D view cannot be shown here');
    await expect(page.locator('#view3d')).toBeHidden();
    await page.locator('[data-fault=M1]').click();
    await expect(page.locator('#stations .stop')).toContainText('Breakdown');
    expect(errors).toEqual([]);
  });

  test('leaves the real board and the other pages\' data alone', async ({ page }) => {
    const own = JSON.stringify({ mine: 'untouched' });
    const keys = ['sqcdp_board_v1', 'sqcdp_moc_v1', 'sqcdp_handoff_v1', 'sqcdp_backup_v1'];
    for (const k of keys) await seed(page, k, own);
    await open(page, 'line');
    const b = board(page);
    await b.locator('#sec-p button[data-k]').first().click();
    await page.locator('#skip').click();
    for (const id of ['#btnToday', '[data-edit=stop]', '#btnExport', 'label[for=fileImport]', '#btnBackup', '#btnEmpty', '#btnReset']) await expect(b.locator(id)).toBeHidden();
    const now = await page.evaluate((ks) => ks.map((k) => localStorage.getItem(k)), keys);
    expect(now).toEqual(keys.map(() => own));
  });

  test('the 3D features work on the board under the running line', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = await open(page, 'line');
    const b = board(page), note = b.locator('#feedNote'), key = (k) => b.locator(`#play [data-k=${k}]`), tile = b.locator('.r3-slab.p-d');
    await expect(note).toContainText('Feed last updated');
    await page.locator('#run').click();
    await b.locator('#btn3d').click();
    await expect(key('play')).toBeVisible();
    // The buttons stay the same ones while the line runs, or Safari loses a press on them.
    await key('what').evaluate((n) => { n.same = true; });
    const first = await note.innerText();
    await expect(note).not.toHaveText(first);
    expect(await key('what').evaluate((n) => n.same)).toBe(true);

    // What if: all the days together, and the figures are held while it is open.
    await key('what').click();
    await expect(b.locator('#whatIf')).toContainText('days on this board, put together');
    await expect(b.locator('#wiPick option').first()).toContainText('Feeder jams');   // the biggest loss over these days
    const points = +(await b.locator('#wiPick option').first().innerText()).match(/up to ([\d.]+) points/)[1];
    expect(points).toBeGreaterThan(3);
    await expect(note).toContainText('on hold here until you close What if');
    const held = await note.innerText();
    await page.waitForTimeout(1500);
    expect(await note.innerText()).toBe(held);
    await b.getByRole('button', { name: 'Close What if' }).click();
    await expect(note).not.toContainText('on hold');
    await expect(note).not.toHaveText(held);

    await key('brief').click();
    await expect(b.locator('.br-say')).toContainText('Simulated line');
    await expect(note).toContainText('on hold here until you close the briefing');
    await key('bend').click();
    await expect(note).not.toContainText('on hold');

    // A report uses the line's stations, survives the feed while it is typed, and finds the earlier feeder problem.
    await key('report').click();
    await expect(b.locator('.rep-code')).toHaveText(['Feeder', 'Press', 'Assembly', 'Test', 'Pack']);
    await b.locator('.rep-code').first().click();
    await b.locator('.rep-phone').getByRole('button', { name: 'Jam or short stop' }).click();
    await b.locator('.rep-phone input').pressSequentially('third time today', { delay: 60 });
    await b.locator('.rep-phone').getByRole('button', { name: 'Send report' }).click();
    await expect(tile).toContainText('Feeder: jam or short stop. third time today');
    await b.getByRole('button', { name: 'Raise it as a problem' }).click();
    await expect(b.locator('#seenBox')).toContainText('Feeder jams: parts sticking on the feeder track');
    await b.locator('#dlg').getByRole('button', { name: 'Save' }).click();
    await expect(b.locator('.rep-lead')).toContainText('Raised as a problem on this demo board');

    // Your own board is untouched.
    expect(await page.evaluate(() => localStorage.getItem('sqcdp_board_v1'))).toBeNull();
    expect(errors).toEqual([]);
  });

  test('the week plays back on the board under the line, with the feed on hold, and after the line has moved on', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = await open(page, 'line');
    const b = board(page), note = b.locator('#feedNote'), key = (k) => b.locator(`#play [data-k=${k}]`), oee = b.locator('.r3-slab.p-d .r3-sub');
    await expect(note).toContainText('Feed last updated');
    await b.locator('#btn3d').click();
    await page.locator('#endDay').click();
    await page.locator('#endDay').click();
    await expect(note).toContainText('2 Dec');
    await page.locator('#run').click();
    await key('play').click();
    await expect(b.locator('.pb-day')).toHaveCount(8);
    await key('play').click();   // pause it, and choose the days
    await expect(note).toContainText('on hold here until you go back to today');
    const held = await note.innerText();
    const seen = new Set();
    for (let i = 0; i < 8; i++) {
      await key('d' + i).click();
      await expect(key('d' + i)).toHaveAttribute('aria-pressed', 'true');
      for (const p of ['s', 'q', 'c', 'd', 'p']) await expect(b.locator(`.r3-slab.p-${p}`)).not.toHaveAttribute('data-lv', 'none');   // every day has every letter
      seen.add(await oee.innerText());
    }
    expect(seen.size).toBeGreaterThan(5);   // the days differ
    expect(await note.innerText()).toBe(held);
    await b.getByRole('button', { name: 'Back to today' }).click();
    await expect(note).not.toContainText('on hold');
    await expect(b.locator('.pb-day')).toHaveCount(0);

    // Starting the line again ends a playback.
    await key('play').click();
    await expect(b.locator('.pb-day')).toHaveCount(8);
    await page.locator('#reset').click();
    await expect(b.locator('.pb-day')).toHaveCount(0);
    await expect(note).toContainText('30 Nov');
    expect(errors).toEqual([]);
  });

  test('the demo board opened on its own says it is waiting, and ignores a feed it cannot read', async ({ page }) => {
    await seed(page, 'sqcdp_line_demo_feed', '{"app":"sqcdp-line-demo","days":"x"}');
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', onlySite);
    await page.goto(url('board') + '?feed=demo');
    await expect(page.locator('#feedNote')).toContainText('Waiting for the line');
    await expect(page.locator('.feedbar a[href="line.html"]')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('still runs when the browser blocks storage', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', { get() { throw new Error('storage blocked'); } });
    });
    const errors = await open(page, 'line');
    await expect(board(page).locator('#feedNote')).toContainText('Feed last updated');
    expect(errors).toEqual([]);
  });

  test('every button and link is easy to tap on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, 'line');
    const small = await page.evaluate(() => [...document.querySelectorAll('a, button, select, summary')]
      .filter((e) => e.checkVisibility() && e.getBoundingClientRect().height < 44).map((e) => e.textContent.trim()));
    expect(small).toEqual([]);
  });
});

test.describe('work-with-me.html', () => {
  test('lists the guide, the demo and the tools, and every link is easy to tap', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const errors = await open(page, 'work-with-me');
    const tools = page.locator('ul.tools a');
    await expect(tools).toHaveCount(9);
    await expect(tools.nth(0)).toHaveAttribute('href', 'tool-guide.html');
    await expect(tools.nth(1)).toHaveAttribute('href', 'tool-demo.html');
    await expect(tools.nth(3)).toHaveAttribute('href', 'line.html');
    await expect(page.locator('.hubtop a.hub').first()).toHaveAttribute('href', 'board.html');
    const small = await page.evaluate(() => [...document.querySelectorAll('a, summary')]
      .filter((e) => e.checkVisibility() && e.getBoundingClientRect().height < 44).map((e) => e.textContent.trim()));
    expect(small).toEqual([]);
    expect(errors).toEqual([]);
  });
});

test.describe('saved data that cannot be read', () => {
  const KEYS = { index: 'sqcdp_richard_milburn_v1', board: 'sqcdp_board_v1', moc: 'sqcdp_moc_v1', fmea: 'sqcdp_fmea_v1', fta: 'sqcdp_fta_v1', 'red-x': 'sqcdp_redx_v1', bowtie: 'sqcdp_bowtie_v1', dmaic: 'sqcdp_dmaic_v1', '5s': 'sqcdp_5s_v1', iso9001: 'sqcdp_iso9001_v1' };
  for (const [name, key] of Object.entries(KEYS)) {
    test(`${name}.html: a warning shows, with 44px buttons, and a copy is kept`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await seed(page, key, '{"broken');
      const errors = await open(page, name);
      const warning = page.locator('[id^=rmGuard], #banners').filter({ hasText: /could not be read/ });
      await expect(warning).toBeVisible();
      const heights = await warning.locator('button, a').evaluateAll((n) => n.filter((e) => e.checkVisibility()).map((e) => e.getBoundingClientRect().height));
      expect(heights.length).toBeGreaterThan(0);
      expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => Object.values(localStorage))).toContain('{"broken');
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
      expect(errors).toEqual([]);
    });
  }

  test('the evidence page can download the unreadable copy, and Dismiss closes the warning', async ({ page }) => {
    await seed(page, KEYS.index, '{"broken');
    await open(page, 'index');
    const warning = page.locator('[id^=rmGuard]');
    const [dl] = await Promise.all([page.waitForEvent('download'), warning.getByRole('button', { name: 'Download the unreadable copy' }).click()]);
    expect(fs.readFileSync(await dl.path(), 'utf8')).toBe('{"broken');
    await warning.getByRole('button', { name: 'Dismiss' }).click();
    await expect(warning).toHaveCount(0);
    await expect(page.locator('#root h1').first()).toBeVisible();
  });
});

test.describe('starting an empty board', () => {
  const KEY = 'sqcdp_board_v1';
  const letter = (page, p) => page.locator('#letters .p-' + p);
  async function start(page) {
    const errors = await open(page, 'board');
    page.on('dialog', (d) => d.accept());
    await page.locator('#btnEmpty').click();
    await expect(page.locator('#dlgTitle')).toHaveText('Board details and targets');
    await page.keyboard.press('Escape');
    return errors;
  }

  test('nothing recorded reads as no data, not as good or bad', async ({ page }) => {
    const errors = await start(page);
    for (const p of ['s', 'q', 'c', 'd', 'p']) await expect(letter(page, p).locator('.status.none')).toContainText('No data yet');
    for (const k of ['#kFpy', '#kThr', '#kOtd', '#kOee']) await expect(page.locator(k)).toContainText('No data yet');
    await expect(page.locator('#tCost')).toContainText('No costs yet');
    await expect(page.locator('#tSkills')).toContainText('No skills yet');
    await expect(page.locator('#pieKey')).toContainText('Can train others');
    await expect(page.locator('#lossTree')).not.toContainText('points lost');
    await expect(page.locator('#daysSince')).toHaveText('–');
    await expect(page.locator('#kicker')).toHaveText('Daily visual management');
    const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
    expect([saved.days, saved.cost, saved.suggestions, saved.rca.items, saved.d8.items, saved.ai.items].map((x) => x.length)).toEqual([0, 0, 0, 0, 0, 0]);
    expect(saved.targets.otd).toBe(95);
    expect(saved.meta.line).toBe('');
    await page.locator('#btnMeet').click();
    await expect(page.locator('#meetFacts .m-tile .status.none')).toHaveCount(5);
    await page.locator('#meetNext').click();
    await expect(page.locator('#meetFacts')).toContainText('Nothing is flagged, as there is no data yet');
    expect(errors).toEqual([]);
  });

  test('each measure gets its status once it has figures, and the empty board survives a reload', async ({ page }) => {
    await start(page);
    await page.locator('#cross button').first().click();
    await expect(letter(page, 's').locator('.status.good')).toBeVisible();
    await page.locator('[data-edit=days]').first().click();
    await page.locator('#dlg').getByRole('button', { name: 'Add row' }).click();
    // The first row is for the board's own date, with no made-up target.
    const boardDate = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).meta.date, KEY);
    const cells = page.locator('#dlg tbody tr').first().locator('input');
    await expect(cells.nth(0)).toHaveValue(boardDate);
    await expect(cells.nth(2)).toHaveValue('0');
    for (const [i, v] of [[1, 410], [2, 400], [3, 95], [4, 96], [5, 99], [6, 97], [7, 99]]) await cells.nth(i).fill(String(v));
    await page.locator('#dlgFoot').getByRole('button', { name: 'Save' }).click();
    await expect(letter(page, 'q').locator('.status.good')).toBeVisible();
    await expect(letter(page, 'd').locator('.status.good')).toBeVisible();
    await expect(letter(page, 'c').locator('.status.none')).toBeVisible();
    await page.reload();
    await expect(letter(page, 'q')).toContainText('99.0% FPY');
    await expect(letter(page, 'p')).toContainText('No data yet');
    await expect(page.locator('#banners')).toBeEmpty();
  });

  test('Undo brings the old board back, and saying no changes nothing', async ({ page }) => {
    await open(page, 'board');
    const before = await page.locator('#letters').innerText();
    page.once('dialog', (d) => d.dismiss());
    await page.locator('#btnEmpty').click();
    expect(await page.locator('#letters').innerText()).toBe(before);
    await expect(page.locator('#dlg')).toBeHidden();
    page.once('dialog', (d) => d.accept());
    await page.locator('#btnEmpty').click();
    await page.keyboard.press('Escape');
    await expect(letter(page, 'q')).toContainText('No data yet');
    await page.locator('#btnUndo').click();
    expect(await page.locator('#letters').innerText()).toBe(before);
  });

  test('a new month with an earlier accident still counts the days since', async ({ page }) => {
    await seed(page, KEY, JSON.stringify({ meta: { title: 'Board', date: '2026-12-10' }, days: [], safety: { month: '2026-12', days: {}, accidentDates: ['2026-11-12'], monthly: [] } }));
    await open(page, 'board');
    await expect(letter(page, 's')).toContainText('28 days safe');
    await expect(letter(page, 's').locator('.status.none')).toHaveCount(0);
  });
});

test.describe("today's figures", () => {
  const KEY = 'sqcdp_board_v1';
  const box = (page, name) => page.locator('#dlg').getByLabel(name, { exact: true });
  const save = (page) => page.locator('#dlgFoot').getByRole('button', { name: 'Save' }).click();
  const saved = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
  const COUNTS = { 'Planned running time (minutes)': 480, 'Time stopped (minutes)': 48, 'Ideal rate (units an hour)': 60, 'Unit target': 400, 'Units made': 410, 'Units right first time': 400, 'Orders due': 20, 'Orders shipped on time': 19 };
  async function fill(page, more) { for (const [k, v] of Object.entries(Object.assign({}, COUNTS, more))) await box(page, k).fill(String(v)); }
  async function start(page, date) {
    await seed(page, KEY, JSON.stringify({ meta: { title: 'Board', date }, days: [], safety: { month: date.slice(0, 7), days: {}, accidentDates: [], monthly: [] } }));
    const errors = await open(page, 'board');
    await page.locator('#btnToday').click();
    return errors;
  }
  const today = (page) => page.evaluate(() => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); });

  test('the counts become the percentages, and move the board on to that day', async ({ page }) => {
    const errors = await start(page, '2026-01-05');
    const now = await today(page);
    await expect(box(page, 'Date')).toHaveValue(now);
    await fill(page);
    // 432 of 480 min run; 410 of 432 possible; 400 of 410 right first time.
    await expect(page.locator('#todayLive')).toContainText('OEE 83.4% = availability 90% × performance 94.9% × quality 97.6%');
    await save(page);
    const d = await saved(page);
    expect(d.days).toHaveLength(1);
    expect(d.days[0]).toMatchObject({ date: now, actual: 410, target: 400, avail: 90, perf: 94.9, qual: 97.6, fpy: 97.6, otd: 95 });
    expect(d.meta.date).toBe(now);
    await expect(page.locator('#kOee')).toContainText('83.4%');
    expect(errors).toEqual([]);
  });

  test('counts that cannot be right are not saved', async ({ page }) => {
    await start(page, '2026-01-05');
    const err = page.locator('#todayErr');
    await save(page);
    await expect(err).toHaveText('Enter the planned running time.');
    for (const [change, says] of [[{ 'Time stopped (minutes)': 500 }, 'longer than the planned'], [{ 'Units right first time': 411 }, 'More units are right first time'], [{ 'Orders shipped on time': 21 }, 'More orders are on time'], [{ 'Ideal rate (units an hour)': 50 }, 'could make 360 units']]) {
      await fill(page, change);
      await save(page);
      await expect(err).toContainText(says);
    }
    await expect(page.locator('#dlg')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#letters .p-q')).toContainText('No data yet');
  });

  test('a day can be corrected, and the next day starts from the usual figures', async ({ page }) => {
    await start(page, '2026-01-05');
    const setDate = async (v) => { await box(page, 'Date').fill(v); await box(page, 'Date').dispatchEvent('change'); };
    await setDate('2026-01-06'); await fill(page); await page.locator('#todayCross').selectOption('near'); await save(page);
    expect((await saved(page)).safety.days['6']).toBe('near');
    await page.locator('#btnToday').click();
    await setDate('2026-01-06');
    await expect(box(page, 'Orders shipped on time')).toHaveValue('19');
    await box(page, 'Orders shipped on time').fill('20'); await save(page);
    let d = await saved(page);
    expect(d.days.map((x) => [x.date, x.otd])).toEqual([['2026-01-06', 100]]);
    await page.locator('#btnToday').click();
    await setDate('2026-01-07');
    await expect(box(page, 'Planned running time (minutes)')).toHaveValue('480');
    await expect(box(page, 'Unit target')).toHaveValue('400');
    await expect(box(page, 'Units made')).toHaveValue('');
    // An earlier day is added in its place, and does not move the board date back.
    await setDate('2026-01-02'); await fill(page); await save(page);
    d = await saved(page);
    expect(d.days.map((x) => x.date)).toEqual(['2026-01-02', '2026-01-06']);
    expect(d.meta.date).toBe('2026-01-06');
  });

  test('a day changed by hand in the table does not show its old counts, and a new month says it moves the cross on', async ({ page }) => {
    await seed(page, KEY, JSON.stringify({ meta: { title: 'Board', date: '2026-01-06' }, safety: { month: '2026-01', days: {} },
      days: [{ date: '2026-01-06', actual: 410, target: 400, avail: 80, perf: 94.9, qual: 97.6, fpy: 97.6, otd: 95, counts: { planned: 480, stopped: 48, rate: 60, good: 400, due: 20, ontime: 19 } }] }));
    await open(page, 'board');
    await page.locator('#btnToday').click();
    await box(page, 'Date').fill('2026-01-06'); await box(page, 'Date').dispatchEvent('change');
    await expect(box(page, 'Units made')).toHaveValue('410');
    await expect(page.locator('#todayCross')).toBeVisible();
    await expect(box(page, 'Time stopped (minutes)')).toHaveValue('');
    await box(page, 'Date').fill('2026-02-03'); await box(page, 'Date').dispatchEvent('change');
    await expect(page.locator('#dlg')).toContainText('Saving moves the safety cross on to February 2026. The marks for January 2026 are kept.');
    await page.locator('#dlg').evaluate((d) => d.scrollWidth <= d.clientWidth + 1).then((ok) => expect(ok).toBe(true));
  });
});

test.describe('the safety cross in a new month', () => {
  const KEY = 'sqcdp_board_v1';
  const saved = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
  const save = (page) => page.locator('#dlgFoot').getByRole('button', { name: 'Save' }).click();
  const show = async (page, month) => { await page.locator('[data-edit=safety]').click(); await page.locator('#dlg input[type=month]').fill(month); await save(page); };
  // The accident on 20 January is known only from the mark on the cross.
  const january = (more) => JSON.stringify({ meta: { title: 'Board', date: '2026-01-31' }, days: [], safety: Object.assign({ month: '2026-01', days: { 19: 'near', 20: 'incident', 21: 'ok' }, accidentDates: [], monthly: [] }, more) });

  test('keeps the old marks, and still counts from an accident marked only on the cross', async ({ page }) => {
    await seed(page, KEY, january());
    const errors = await open(page, 'board');
    await page.locator('[data-edit=meta]').click();
    await page.locator('#dlg').getByLabel('Board date').fill('2026-02-10');
    await save(page);
    await expect(page.locator('#safetyMonth')).toHaveText('February 2026');
    await expect(page.locator('#cross .incident, #cross .near')).toHaveCount(0);
    await expect(page.locator('#daysSince')).toHaveText('21');
    await page.reload();
    await expect(page.locator('#daysSince')).toHaveText('21');
    await page.locator('#cross button').nth(1).click();
    await show(page, '2026-01');
    await expect(page.locator('#cross button.incident')).toHaveText(/^20/);
    await show(page, '2026-02');
    await expect(page.locator('#cross button').nth(1)).toHaveClass(/ok/);
    expect(Object.keys((await saved(page)).safety.past)).toEqual(['2026-01']);
    expect(errors).toEqual([]);
  });

  test("today's figures move the cross on, and mark an earlier month without moving it back", async ({ page }) => {
    await seed(page, KEY, january({ events: { month: '2026-01', incident: 1, near: 4, obs: 0 } }));
    await open(page, 'board');
    const add = async (date, mark) => {
      await page.locator('#btnToday').click();
      const box = (n) => page.locator('#dlg').getByLabel(n, { exact: true });
      await box('Date').fill(date); await box('Date').dispatchEvent('change');
      for (const [k, v] of [['Planned running time (minutes)', 480], ['Time stopped (minutes)', 0], ['Ideal rate (units an hour)', 60], ['Unit target', 400], ['Units made', 400], ['Units right first time', 400], ['Orders due', 0], ['Orders shipped on time', 0]]) await box(k).fill(String(v));
      await page.locator('#todayCross').selectOption(mark);
      await save(page);
    };
    await add('2026-02-02', 'ok');
    await expect(page.locator('#safetyMonth')).toHaveText('February 2026');
    await expect(page.locator('#cross button').nth(1)).toHaveClass(/ok/);
    await add('2026-01-28', 'incident');
    await expect(page.locator('#safetyMonth')).toHaveText('February 2026');
    await expect(page.locator('#daysSince')).toHaveText('5');
    const s = (await saved(page)).safety;
    expect(s.past['2026-01'].days).toEqual({ 19: 'near', 20: 'incident', 21: 'ok', 28: 'incident' });
    expect(s.past['2026-01'].events).toBeUndefined();
  });

  test('a damaged record of past months does not stop the board', async ({ page }) => {
    await seed(page, KEY, january({ past: { '2025-12': null, junk: { days: { 1: 'incident' } }, '2025-11': { days: { 5: 'incident' } } } }));
    const errors = await open(page, 'board');
    await expect(page.locator('#daysSince')).toHaveText('11');
    await expect(page.locator('#banners')).toBeEmpty();
    expect(errors).toEqual([]);
  });
});

test.describe('log a stop', () => {
  const KEY = 'sqcdp_board_v1';
  const board = JSON.stringify({ meta: { title: 'Board', date: '2026-12-29' }, days: [], downtime: [{ code: 'M1', reason: 'Mechanical', mins: 20, stops: 2, loss: 'breakdown' }] });
  const saved = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)).downtime, KEY);
  const start = async (page) => { await page.locator('[data-edit=stop]').click(); return page.locator('#dlg'); };

  test('adds the minutes and stops to the reason, and can be undone', async ({ page }) => {
    await seed(page, KEY, board);
    const errors = await open(page, 'board');
    const dlg = await start(page);
    await expect(dlg.getByRole('textbox', { name: 'New reason' })).toBeHidden();
    await dlg.getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('#stopErr')).toHaveText('Enter how many minutes the line was stopped.');
    await expect(dlg.getByLabel('Minutes stopped')).toBeFocused();
    await dlg.getByLabel('Minutes stopped').fill('7.5');
    await dlg.getByLabel('Number of stops').fill('1.5');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('#stopErr')).toContainText('whole number');
    await dlg.getByLabel('Number of stops').fill('3');
    await expect(page.locator('#stopLive')).toHaveText('New total for this reason: 27.5 min over 5 stops.');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await expect(dlg).toBeHidden();
    expect(await saved(page)).toEqual([{ code: 'M1', reason: 'Mechanical', mins: 27.5, stops: 5, loss: 'breakdown' }]);
    await page.locator('#btnUndo').click();
    expect((await saved(page))[0].mins).toBe(20);
    expect(errors).toEqual([]);
  });

  test('takes a new reason, suggests its loss, and never lists a reason twice', async ({ page }) => {
    await seed(page, KEY, board);
    await open(page, 'board');
    let dlg = await start(page);
    await dlg.getByRole('combobox', { name: 'Reason' }).selectOption('new');
    await dlg.getByLabel('Minutes stopped').fill('12');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('#stopErr')).toHaveText('Type the new reason.');
    await dlg.getByRole('textbox', { name: 'New reason' }).fill('Changeover');
    await expect(dlg.getByRole('combobox', { name: 'Loss' })).toHaveValue('setup');
    await dlg.getByRole('button', { name: 'Save' }).click();
    expect((await saved(page))[1]).toEqual({ code: '', reason: 'Changeover', mins: 12, stops: 1, loss: 'setup' });
    await expect(page.locator('#cDt')).toContainText('Changeover');
    dlg = await start(page);
    await dlg.getByRole('combobox', { name: 'Reason' }).selectOption('new');
    await dlg.getByRole('textbox', { name: 'New reason' }).fill('  mechanical ');
    await dlg.getByLabel('Minutes stopped').fill('5');
    await dlg.getByRole('button', { name: 'Save' }).click();
    const rows = await saved(page);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ reason: 'Mechanical', mins: 25, stops: 3 });
  });

  test('works on an empty board on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await seed(page, KEY, JSON.stringify({ meta: { title: 'Board', date: '2026-12-29' }, days: [], downtime: [] }));
    await open(page, 'board');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    const dlg = await start(page);
    await dlg.getByRole('textbox', { name: 'New reason' }).fill('Guard open');
    await dlg.getByLabel('Minutes stopped').fill('4');
    expect(await dlg.evaluate((d) => d.scrollWidth - d.clientWidth)).toBeLessThanOrEqual(0);
    await dlg.getByRole('button', { name: 'Save' }).click();
    expect(await saved(page)).toMatchObject([{ reason: 'Guard open', mins: 4, stops: 1 }]);
  });
});

test.describe('a new breakdown period', () => {
  const KEY = 'sqcdp_board_v1';
  const day = (date, avail) => ({ date, actual: 400, target: 400, avail, perf: 100, qual: 100, otd: 95, fpy: 98 });
  const board = (more) => JSON.stringify(Object.assign({ meta: { title: 'Board', date: '2026-12-22' }, days: [day('2026-12-21', 80), day('2026-12-22', 80), day('2026-12-23', 90)],
    downtime: [{ code: 'M1', reason: 'Mechanical', mins: 20.1, stops: 2, loss: 'breakdown' }, { code: '', reason: 'Cleaning', mins: 10.2, stops: '', loss: 'setup' }] }, more));
  const saved = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);

  test('keeps the old totals with their dates, starts from 0, and can be undone', async ({ page }) => {
    await seed(page, KEY, board());
    const errors = await open(page, 'board');
    await expect(page.locator('#kDt')).toContainText('30.3 min');
    await expect(page.locator('#tPeriods')).toHaveCount(0);
    await page.locator('#dtNew').click();
    const dlg = page.locator('#dlg'), save = dlg.getByRole('button', { name: 'Save' }), last = dlg.getByLabel('Last day');
    await expect(dlg.getByLabel('First day')).toHaveValue('2026-12-21');
    await last.fill('2026-12-20'); await save.click();
    await expect(page.locator('#periodErr')).toHaveText('The last day is before the first day.');
    await last.fill('2026-12-22'); await save.click();
    await expect(dlg).toBeHidden();
    const b = await saved(page);
    expect(b.dtFrom).toBe('2026-12-23');
    expect(b.downtime.map((r) => [r.reason, r.mins, r.stops])).toEqual([['Mechanical', 0, 0], ['Cleaning', 0, '']]);
    expect(b.pastDowntime).toHaveLength(1);
    expect(b.pastDowntime[0]).toMatchObject({ from: '2026-12-21', to: '2026-12-22', rows: [{ reason: 'Mechanical', mins: 20.1, stops: 2 }, { reason: 'Cleaning', mins: 10.2 }] });
    const rows = page.locator('#tPeriods tbody tr');
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(1).locator('td').nth(0)).toHaveText('30.3');
    await expect(rows.nth(1).locator('td').nth(2)).toHaveText('2');
    await expect(rows.nth(1).locator('td').nth(3)).toHaveText('15.2');
    await expect(rows.nth(1)).toContainText('Mechanical (20.1 min)');
    await expect(page.locator('#dtNew')).toHaveCount(0); // nothing to close yet
    await expect(page.locator('#lossNote')).toContainText('average of the 1 day in this period');
    await expect(page.locator('#lossTree .fv').first()).toHaveText('90.0%');
    await expect(page.locator('[data-edit=stop]')).toBeFocused();
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'Remove period' }).click(); // while the new period is still empty
    await expect(page.locator('#tPeriods')).toHaveCount(0);
    await expect(page.locator('[data-edit=stop]')).toBeFocused();
    await page.locator('#btnUndo').click();
    await expect(rows).toHaveCount(2);
    await page.locator('#btnUndo').click();
    await expect(page.locator('#kDt')).toContainText('30.3 min');
    await expect(page.locator('#tPeriods')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('a stop logged later counts in the new period, and an old period can be removed', async ({ page }) => {
    await seed(page, KEY, board({ dtFrom: '2026-12-23', pastDowntime: [{ id: 'p1', from: '', to: '2026-12-22', rows: [{ reason: 'Jam', mins: 50, stops: 5 }] }, null, { to: 'bad' }] }));
    await page.setViewportSize({ width: 390, height: 844 });
    const errors = await open(page, 'board');
    const rows = page.locator('#tPeriods tbody tr');
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(1)).toContainText('Up to 22 Dec 2026');
    await page.locator('[data-edit=stop]').click();
    await page.getByLabel('Minutes stopped').fill('5');
    await page.locator('#dlg').getByRole('button', { name: 'Save' }).click();
    await expect(rows.nth(0).locator('td').nth(0)).toHaveText('35.3');
    await expect(rows.nth(1).locator('td').nth(0)).toHaveText('50');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'Remove period' }).click();
    await expect(page.locator('#tPeriods')).toHaveCount(0);
    expect((await saved(page)).downtime[0].mins).toBe(25.1);
    expect(errors).toEqual([]);
  });
});

test.describe('charts with months of figures', () => {
  const KEY = 'sqcdp_board_v1';
  const pad = (n) => String(n).padStart(2, '0');
  // Monday to Friday from 5 October 2026, for a number of weeks. Units go up by 10 each week.
  const weeks = (n) => { const out = []; for (let i = 0; i < n * 7; i++) { const d = new Date(2026, 9, 5 + i); if (d.getDay() % 6) out.push({ date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, actual: 400 + 10 * Math.floor(i / 7), target: 420, avail: 90, perf: 90, qual: 98, otd: 95, fpy: 98 }); } return out; };
  const board = (days, more) => JSON.stringify(Object.assign({ meta: { title: 'Board', date: days[days.length - 1].date }, days }, more));
  const bars = (page) => page.locator('#cThr rect.hit');

  test('show the latest 14 days, or weekly averages, while the headline stays on the latest day', async ({ page }) => {
    const days = weeks(6);
    days[days.length - 1].actual = 500;
    days[0].otd = 0; // no figure that day, so it is left out of the week
    await seed(page, KEY, board(days, { fixes: [{ id: 'f1', text: 'New guide', date: '2026-10-14', measure: 'actual' }] }));
    const errors = await open(page, 'board');
    await expect(bars(page)).toHaveCount(14);
    await expect(page.locator('#rangeNote')).toContainText('latest 14 of 30 days recorded');
    await expect(page.locator('#cThr .fixmark')).toHaveCount(0); // before the days shown
    await page.locator('[data-range=weeks]').click();
    await expect(page.locator('[data-range=weeks]')).toBeFocused();
    await expect(bars(page)).toHaveCount(6);
    await expect(bars(page).nth(1)).toHaveAttribute('aria-label', '12 Oct: 410 units, target 420');
    await expect(bars(page).nth(5)).toHaveAttribute('aria-label', '9 Nov: 460 units, target 420');
    await expect(page.locator('#cThr .fixmark')).toHaveCount(1);
    await expect(page.locator('#cOtd table tbody tr').first()).toContainText('Week of 5 Oct 2026, average of 5 days95%');
    await expect(page.locator('#cOee table tbody tr').first()).toContainText('79.4%');
    await expect(page.locator('#kThr')).toContainText('Latest day500');
    await expect(page.locator('#letters .p-d')).toContainText('500/420 units');
    await page.locator('[data-range=days]').click();
    await expect(bars(page)).toHaveCount(14);
    expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).days.length, KEY)).toBe(30);
    expect(errors).toEqual([]);
  });

  test('a board with 14 days or fewer shows them all, with no switch', async ({ page }) => {
    await seed(page, KEY, board(weeks(3).slice(0, 14)));
    await open(page, 'board');
    await expect(bars(page)).toHaveCount(14);
    await expect(page.locator('#range')).toBeHidden();
  });

  test('the switch fits a phone, with 44px buttons', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await seed(page, KEY, board(weeks(16)));
    await open(page, 'board');
    for (const v of ['weeks', 'days']) {
      await page.locator(`[data-range=${v}]`).click();
      expect((await page.locator(`[data-range=${v}]`).boundingBox()).height).toBeGreaterThanOrEqual(43.9);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    }
    await page.locator('[data-range=weeks]').click();
    await expect(bars(page)).toHaveCount(13);
  });
});

test.describe('5s.html', () => {
  const data = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('sqcdp_5s_v1')));
  const tile = (page, name) => page.locator('#summary .tile', { hasText: name });
  const pick = (dlg, q, v) => dlg.locator(`input[name="${q}"][value="${v}"]`).check();
  const IDS = ['sort', 'order', 'shine', 'standard', 'sustain'].flatMap((s) => [1, 2, 3, 4, 5].map((n) => s + n));

  test('shows the example scores, change, weakest S and actions', async ({ page }) => {
    const errors = await open(page, '5s');
    await expect(tile(page, 'Latest score')).toContainText('61%');
    await expect(tile(page, 'Change since last audit')).toContainText('+8');
    await expect(tile(page, 'Weakest S')).toContainText('Shine');
    await expect(tile(page, 'Weakest S')).toContainText('40%');
    await expect(tile(page, 'Low scores with no action')).toContainText('1');
    await expect(tile(page, 'Overdue actions')).toContainText('1');
    await expect(page.locator('#tAreas tbody tr')).toHaveCount(3);
    await expect(page.locator('#tAreas tbody tr', { hasText: 'Packing' })).toContainText('overdue');
    await expect(page.locator('#lows')).toContainText('Low last time too');
    expect(errors).toEqual([]);
  });

  test('choosing an area shows its audits, and is not a change to undo', async ({ page }) => {
    await open(page, '5s');
    await page.locator('#tAreas').getByRole('button', { name: /^Station 2/ }).click();
    await expect(tile(page, 'Latest score')).toContainText('79%');
    await expect(page.locator('#tHist tbody tr')).toHaveCount(4);
    await expect(page.locator('#btnUndo')).toBeDisabled();
  });

  test('a safety score of 2 needs an action even though other 2s do not', async ({ page }) => {
    await open(page, '5s');
    await page.locator('#tAreas').getByRole('button', { name: /^Packing/ }).click();
    await expect(page.locator('#lows .low')).toHaveCount(1);
    await expect(page.locator('#lows .low')).toContainText('Safety');
    await expect(page.locator('#lows .low')).toContainText('Repaint the walkway');
  });

  test('a finished audit is scored, N/A is left out, and a low score becomes an action', async ({ page }) => {
    const errors = await open(page, '5s');
    await page.click('#btnAdd');
    const dlg = page.locator('dialog[open]');
    await expect(dlg.getByLabel('Date')).toHaveValue('2026-12-01');
    for (const q of IDS) await pick(dlg, q, q === 'sort2' ? 'na' : q === 'shine3' ? 0 : 4);
    await dlg.locator('#n-shine3').fill('No brush <b>or</b> mop');
    await expect(dlg.locator('#prog')).toContainText('25 of 25 scored');
    await expect(dlg.locator('#prog')).toContainText('96%');
    await dlg.getByRole('button', { name: 'Save' }).click();
    /* 23 questions at 4 and one at 0, out of 24 scored: 92 / 96. */
    await expect(tile(page, 'Latest score')).toContainText('96%');
    await expect(page.locator('#lows .low')).toHaveCount(1);
    await expect(page.locator('#lows')).toContainText('No brush <b>or</b> mop');
    await page.locator('#lows').getByRole('button', { name: /^Add action/ }).click();
    await dlg.getByLabel('Action', { exact: true }).fill('Fit a cleaning station');
    await dlg.getByLabel('Owner').fill('Op C');
    await dlg.getByLabel('Due', { exact: true }).fill('2026-12-15');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await expect(tile(page, 'Low scores with no action')).toContainText('0');
    const a = (await data(page)).actions.slice(-1)[0];
    expect(a).toMatchObject({ area: 'press', q: 'shine3', text: 'Fit a cleaning station', owner: 'Op C', due: '2026-12-15', status: 'open' });
    await page.click('#btnUndo');
    await expect(tile(page, 'Low scores with no action')).toContainText('1');
    expect(errors).toEqual([]);
  });

  test('an unfinished audit is kept but not counted, and can be carried on', async ({ page }) => {
    await open(page, '5s');
    await page.click('#btnAdd');
    const dlg = page.locator('dialog[open]');
    await pick(dlg, 'sort1', 4);
    await dlg.getByRole('button', { name: 'Save' }).click();
    await expect(tile(page, 'Latest score')).toContainText('61%');
    const row = page.locator('#tHist tbody tr').first();
    await expect(row).toContainText('Not finished: 1 of 25');
    await row.getByRole('button', { name: /^Carry on/ }).click();
    await expect(dlg.locator('input[name="sort1"][value="4"]')).toBeChecked();
  });

  test('closing an audit without saving offers it back', async ({ page }) => {
    await open(page, '5s');
    await page.click('#btnAdd');
    await pick(page.locator('dialog[open]'), 'sort1', 3);
    await page.keyboard.press('Escape');
    await page.locator('#lostAudit').getByRole('button', { name: 'Carry on' }).click();
    await expect(page.locator('dialog[open] input[name="sort1"][value="3"]')).toBeChecked();
    await expect(page.locator('#lostAudit')).toHaveCount(0);
  });

  test('refuses a future date, and an action with no wording', async ({ page }) => {
    await open(page, '5s');
    await page.click('#btnAdd');
    const dlg = page.locator('dialog[open]');
    await dlg.getByLabel('Date').fill('2027-01-01');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await expect(dlg).toBeVisible();
    await dlg.getByRole('button', { name: 'Cancel' }).click();
    await page.click('#btnAct');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await expect(dlg).toBeVisible();
  });

  test('an area with audits cannot be removed; a new one can be added', async ({ page }) => {
    await open(page, '5s');
    await page.click('#btnMeta');
    const dlg = page.locator('dialog[open]');
    await expect(dlg.getByRole('button', { name: /^Remove/ })).toHaveCount(0);
    await dlg.getByRole('button', { name: 'Add an area' }).click();
    await dlg.getByLabel('Area name, row 4').fill('Goods in');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await page.locator('#tAreas').getByRole('button', { name: /^Goods in/ }).click();
    await expect(page.locator('#main')).toContainText('No finished audit for this area yet');
  });

  test('a suggestion on the board is sent to the 5S page as an action, once', async ({ page }) => {
    const errors = await open(page, 'board');
    const row = page.locator('#tSugg tbody tr', { hasText: '5S shadow board' });
    await row.getByRole('button', { name: /^Send to 5S/ }).click();
    await expect(page.locator('#sentNote')).toContainText('Open the 5S audit page');
    await expect(row.getByRole('button')).toHaveCount(0);
    await expect(row).toContainText('Sent to 5S');
    await expect(page.locator('#tSugg tbody tr', { hasText: 'In-line labelling' }).getByRole('button')).toHaveCount(0);
    /* Editing the suggestions keeps the mark. */
    await page.locator('[data-edit=suggestions]').click();
    await page.locator('dialog[open]').getByRole('button', { name: 'Save' }).click();
    await expect(row).toContainText('Sent to 5S');
    await settle(page, 'sqcdp_handoff_v1');
    await page.goto(url('5s'));
    const note = page.locator('#handoff');
    await expect(note).toContainText('5S shadow board for tools');
    await note.getByLabel('Area').selectOption({ label: 'Station 2 workbench' });
    await note.getByRole('button', { name: 'Add to the actions' }).click();
    const d = await data(page);
    expect(d.actions.slice(-1)[0]).toMatchObject({ area: 'bench', text: '5S shadow board for tools', owner: 'Op E', due: '2026-12-07', status: 'open' });
    expect(await page.evaluate(() => localStorage.getItem('sqcdp_handoff_v1'))).toBeNull();
    await expect(page.locator('#tAct')).toContainText('5S shadow board for tools');
    expect(errors).toEqual([]);
  });

  test('the audits and actions download as CSV, with formulas made safe', async ({ page }) => {
    await open(page, '5s');
    await page.click('#btnAct');
    const dlg = page.locator('dialog[open]');
    await dlg.getByLabel('Action', { exact: true }).fill('=HYPERLINK("x")');
    await dlg.getByRole('button', { name: 'Save' }).click();
    const get = async (id) => { const [dl] = await Promise.all([page.waitForEvent('download'), page.locator(id).evaluate((b) => b.click())]); return fs.readFileSync(await dl.path(), 'utf8').replace(/^\ufeff/, '').split('\r\n'); };
    const audits = await get('#btnCsv'), actions = await get('#btnCsvAct');
    expect(audits[0]).toBe('Area,Date,Auditor,S,Question,Score (0 to 4),What was seen');
    expect(audits).toHaveLength(1 + 8 * 25);
    expect(actions[0]).toBe('Area,S,Question,Action,Owner,Due,Status,Done on,Sent from');
    expect(actions.join('\n')).toContain('"\'=HYPERLINK(""x"")"');
  });

  test('the audit form fits a phone, with 44px score buttons', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await open(page, '5s');
    await page.click('#btnAdd');
    const bad = await page.$$eval('dialog[open] .q-opts label', (ls) => ls.map((l) => l.getBoundingClientRect()).filter((b) => b.width < 43.9 || b.height < 43.9 || b.right > 360).length);
    expect(bad).toBe(0);
    expect(await page.locator('#dlgBody').evaluate((b) => b.scrollWidth - b.clientWidth)).toBeLessThanOrEqual(0);
  });
});

test.describe('board.html kaizen in six steps', () => {
  const step = (page, n) => page.locator('#kSteps > li').nth(n - 1);

  test('shows the six steps, where the example has got to and its PDCA stage', async ({ page }) => {
    const errors = await open(page, 'board');
    await expect(page.locator('#kSteps > li .nm')).toHaveText([/^Identify/, /^Analyse/, /^Generate/, /^Implement/, /^Standardise/, /^Review/]);
    await expect(page.locator('#kSum')).toHaveText(/^4 of 6 steps done\. Now: Standardise and document\./);
    await expect(page.locator('#kSteps [aria-current=step]')).toHaveCount(1);
    await expect(step(page, 5)).toHaveAttribute('aria-current', 'step');
    await expect(step(page, 4).getByRole('img')).toHaveAttribute('aria-label', 'PDCA cycle: at Act');
    await expect(page.locator('#kText')).toContainText('Changed by Team');
    expect(errors).toEqual([]);
  });

  test('steps are edited, saved, flagged when overdue and undone', async ({ page }) => {
    const errors = await open(page, 'board');
    await page.locator('[data-edit=kaizen]').click();
    const dlg = page.locator('dialog[open]');
    await dlg.getByLabel('Due, step 5').fill('2026-11-01');
    await dlg.getByLabel('PDCA stage, step 4').selectOption('check');
    await dlg.getByLabel('Notes, step 6').fill('Next: <b>the trolley</b>');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('#kSum')).toContainText('1 step overdue');
    await expect(step(page, 4).locator('.pdca .at')).toHaveText('Check');
    await expect(step(page, 6)).toContainText('Next: <b>the trolley</b>');
    await settle(page, 'sqcdp_board_v1');
    await page.reload();
    await expect(page.locator('#kSum')).toContainText('1 step overdue');
    await page.locator('[data-edit=kaizen]').click();
    for (const n of [5, 6]) await dlg.getByLabel(`Status, step ${n}`).selectOption('done');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('#kSum')).toContainText('6 of 6 steps done');
    await expect(page.locator('#kText')).toContainText('Completed by Team');
    await page.click('#btnUndo');
    await expect(page.locator('#kSum')).toContainText('4 of 6 steps done');
    expect(errors).toEqual([]);
  });

  test('a kaizen saved before the steps existed keeps its details and gains no made-up steps', async ({ page }) => {
    await seed(page, 'sqcdp_board_v1', JSON.stringify({ meta: { date: '2026-11-30' }, days: [], kaizen: { title: 'My own kaizen', before: 'Was', after: 'Is', improvement: 'Better.', by: 'Op Z', date: '2026-10-01', beforeImg: '', afterImg: '' } }));
    const errors = await open(page, 'board');
    await expect(page.locator('#kTitle')).toHaveText('My own kaizen');
    await expect(page.locator('#kSteps')).toBeHidden();
    await expect(page.locator('#kSum')).toContainText('have not been filled in');
    await expect(page.locator('#kText')).toContainText('Completed by Op Z');
    const dlg = page.locator('dialog[open]');
    await page.locator('[data-edit=kaizen]').click();
    await dlg.getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('#kSteps')).toBeHidden();
    await page.locator('[data-edit=kaizen]').click();
    await dlg.getByLabel('Status, step 1').selectOption('done');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('#kSum')).toContainText('1 of 6 steps done');
    await expect(page.locator('#kTitle')).toHaveText('My own kaizen');
    expect(errors).toEqual([]);
  });
});

test.describe('board.html past kaizens', () => {
  const rows = (page) => page.locator('#tPast tbody tr');
  const dlg = (page) => page.locator('dialog[open]');

  test('a kaizen is filed, viewed, survives a reload and goes back on the card', async ({ page }) => {
    const errors = await open(page, 'board');
    await expect(rows(page)).toHaveCount(1);
    let asked = '';
    page.once('dialog', (d) => { asked = d.message(); d.dismiss(); });
    await page.click('#kFile');
    expect(asked).toContain('Only 4 of 6 steps are done');
    await expect(rows(page)).toHaveCount(1);
    page.once('dialog', (d) => d.accept());
    await page.click('#kFile');
    await expect(rows(page)).toHaveCount(2);
    await expect(rows(page).first()).toContainText('Workbench 5S at station 2');
    await expect(rows(page).first()).toContainText('4 of 6');
    await expect(page.locator('#kTitle')).toContainText('No kaizen on the card yet');
    await expect(page.locator('#kFile')).toBeDisabled();
    await settle(page, 'sqcdp_board_v1');
    await page.reload();
    await expect(rows(page)).toHaveCount(2);
    await page.getByRole('button', { name: 'View kaizen: Workbench 5S at station 2' }).click();
    await expect(dlg(page).locator('.step')).toHaveCount(6);
    await expect(dlg(page)).toContainText('Shadow board, labelled locations');
    await dlg(page).getByRole('button', { name: 'Put back on the card' }).click();
    await expect(page.locator('#kTitle')).toHaveText('Workbench 5S at station 2');
    await expect(page.locator('#kSum')).toContainText('4 of 6 steps done');
    await expect(rows(page)).toHaveCount(1);
    expect(errors).toEqual([]);
  });

  test('putting one back files the one on the card, and a delete can be undone', async ({ page }) => {
    const errors = await open(page, 'board');
    await rows(page).first().getByRole('button', { name: 'View kaizen' }).click();
    await dlg(page).getByRole('button', { name: 'Put back on the card' }).click();
    await expect(page.locator('#kTitle')).toHaveText('Label rolls kept at the point of use');
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page)).toContainText('Workbench 5S at station 2');
    page.once('dialog', (d) => d.accept());
    await rows(page).first().getByRole('button', { name: 'View kaizen' }).click();
    await dlg(page).getByRole('button', { name: 'Delete' }).click();
    await expect(rows(page)).toContainText('None yet');
    await page.click('#btnUndo');
    await expect(rows(page)).toContainText('Workbench 5S at station 2');
    expect(errors).toEqual([]);
  });

  test('a board saved before the list existed starts with none, and unsafe text stays text', async ({ page }) => {
    await seed(page, 'sqcdp_board_v1', JSON.stringify({ meta: { date: '2026-11-30' }, days: [], kaizen: { title: '<img src=x onerror=alert(1)>', improvement: 'Better.', by: 'Op Z' } }));
    const errors = await open(page, 'board');
    await expect(rows(page)).toContainText('None yet');
    await page.click('#kFile');
    await expect(rows(page)).toContainText('<img src=x onerror=alert(1)>');
    await expect(rows(page)).toContainText('Not recorded');
    expect(errors).toEqual([]);
  });

  test('says so when the browser is too full to save, and clears once it can', async ({ page }) => {
    await open(page, 'board');
    await page.evaluate(() => { window.realSet = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new Error('full'); }; });
    page.on('dialog', (d) => d.accept());
    await page.click('#kFile');
    await expect(page.locator('#unsavedNote')).toContainText('not saved');
    await page.evaluate(() => { Storage.prototype.setItem = window.realSet; });
    await page.click('#btnUndo');
    await expect(page.locator('#unsavedNote')).toHaveCount(0);
  });
});

test.describe('board.html run the meeting', () => {
  const title = (page) => page.locator('#meetTitle');
  const say = (page) => page.locator('#meetSay');
  const next = (page) => page.click('#meetNext');
  const begin = async (page) => { const errors = await open(page, 'board'); await page.click('#btnMeet'); return errors; };
  const add = async (page, text, owner, due) => {
    await page.locator('#meetForm').getByLabel('Action').fill(text);
    await page.locator('#meetForm').getByLabel('Owner').fill(owner);
    await page.locator('#meetForm').getByLabel('Due').fill(due);
  };

  test('goes from the start to the summary, and keeps the actions', async ({ page }) => {
    const errors = await begin(page);
    await expect(page.locator('.m-tile')).toHaveCount(5);
    await expect(page.locator('#meetFacts')).toContainText('Agree the changeover sequence with planning');
    await expect(page.locator('#meetFacts')).toContainText('Cost: Labour: 6.0% over budget');
    await next(page);
    await expect(title(page)).toHaveText('Safety');
    await next(page);
    await expect(title(page)).toHaveText('Safety');
    await expect(say(page)).toContainText('Safety needs action and has no open action yet');
    await add(page, 'Fit a guard <b>at station 4</b>', 'Op B', '2026-12-03');
    await page.keyboard.press('Enter');
    await expect(say(page)).toHaveText('Added for Op B.');
    await expect(page.locator('#meetFacts')).toContainText('Fit a guard <b>at station 4</b>');
    for (const t of ['Quality', 'Cost', 'Delivery']) { await next(page); await expect(title(page)).toHaveText(t); }
    await page.locator('#meet').getByRole('button', { name: 'Mark done: Agree the changeover' }).click();
    await expect(page.locator('#meetFacts')).not.toContainText('Agree the changeover');
    await page.locator('#meetNav').getByRole('button', { name: 'Summary' }).click();
    if (await title(page).textContent() === 'Delivery') await page.locator('#meetNav').getByRole('button', { name: 'Summary' }).click();
    await expect(title(page)).toHaveText('Meeting summary');
    await expect(page.locator('#meetFacts')).toContainText('Fit a guard <b>at station 4</b> (Safety). Op B, by 3 Dec 2026');
    await expect(page.locator('#meetFacts')).toContainText('Agree the changeover sequence with planning for next week (Team leader)');
    await next(page);
    await expect(page.locator('#meet')).toBeHidden();
    await expect(page.locator('#btnMeet')).toBeFocused();
    await settle(page, 'sqcdp_board_v1');
    await page.reload();
    await expect(page.locator('#tActs tbody tr').filter({ hasText: 'Fit a guard' })).toContainText('Op B');
    expect(errors).toEqual([]);
  });

  test('an action needs an owner and a date, and half-typed text is not lost', async ({ page }) => {
    await begin(page); await next(page);
    await page.locator('#meetForm').getByLabel('Action').fill('Check the guard');
    await next(page);
    await expect(title(page)).toHaveText('Safety');
    await expect(page.locator('#meetForm').getByLabel('Action')).toHaveValue('Check the guard');
    await page.setViewportSize({ width: 900, height: 700 });
    await page.waitForTimeout(300);
    await expect(page.locator('#meetForm').getByLabel('Action')).toHaveValue('Check the guard');
    let asked = '';
    page.once('dialog', (d) => { asked = d.message(); d.dismiss(); });
    await page.click('#meetLeave');
    expect(asked).toContain('has not been added');
    await expect(page.locator('#meet')).toBeVisible();
    await add(page, 'Check the guard', 'Op B', '2026-12-03');
    await next(page);
    await expect(title(page)).toHaveText('Quality');
    expect(await page.locator('#tActs tbody tr').filter({ hasText: 'Check the guard' }).count()).toBe(1);
  });

  test('starts a 5 Whys for the letter and carries on where it was', async ({ page }) => {
    const errors = await begin(page);
    await page.locator('#meetNav').getByRole('button', { name: 'Quality' }).click();
    await page.getByRole('button', { name: 'Start a 5 Whys' }).click();
    await expect(page.locator('#dlg').getByLabel('Problem statement')).toHaveValue(/Quality: 97\.2% FPY/);
    await page.locator('#dlg').getByRole('button', { name: 'Save' }).click();
    await expect(title(page)).toHaveText('Quality');
    await expect(page.locator('#meetFacts')).toContainText('Problem has no countermeasure yet: Quality: 97.2% FPY');
    expect(errors).toEqual([]);
  });

  test('times each letter against the minutes chosen', async ({ page }) => {
    await begin(page);
    await page.getByLabel('Minutes for each letter').fill('3');
    await next(page);
    await expect(page.locator('#meetClock')).toHaveText('3:00 left');
    await page.clock.setFixedTime(new Date(NOW.getTime ? NOW.getTime() + 200000 : new Date(NOW).getTime() + 200000));
    await expect(page.locator('#meetClock')).toHaveText('0:20 over');
  });

  test('prints and copies the summary', async ({ page }) => {
    await begin(page);
    await page.locator('#meetNav').getByRole('button', { name: 'Summary' }).click();
    await page.evaluate(() => { window.print = () => {}; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: (t) => { window.copied = t; return Promise.resolve(); } } }); });
    await page.getByRole('button', { name: 'Copy as text' }).click();
    await expect(say(page)).toContainText('Copied');
    expect(await page.evaluate(() => window.copied)).toContain('- Quality: Watch. 97.2% FPY.');
    await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('no')); });
    await page.getByRole('button', { name: 'Copy as text' }).click();
    await expect(page.getByLabel('Meeting summary as text')).toHaveValue(/Still overdue/);
    await page.locator('#meet').getByRole('button', { name: 'Print' }).click();
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('#meetPrint')).toBeVisible();
    await expect(page.locator('.wrap')).toBeHidden();
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await expect(page.locator('#meetPrint')).toBeHidden();
  });

  test('the 3D view opens each letter\'s own charts beside it, and goes back to the board afterwards', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = await open(page, 'board');
    const order = () => page.locator('#board > .pillars > section').evaluateAll((n) => n.map((x) => x.querySelector('h2').textContent));
    const was = await order(), ring = page.locator('#meetRing'), step = (name) => page.locator('#meetNav').getByRole('button', { name }).click();
    await page.click('#btnMeet');
    await expect(ring.locator('.r3-slab')).toHaveCount(5);
    await expect(ring.locator('.r3-open')).toHaveCount(0);
    // The front tile goes to its letter's step.
    await ring.locator('.r3-go[tabindex="0"]').click();
    await expect(title(page)).toHaveText('Safety');
    await expect(title(page)).toBeFocused();
    await add(page, 'Half typed', '', '');
    await ring.locator('#cross button.near').first().click();
    await expect(ring.locator('#cross button.near')).toHaveCount(1);
    await expect(page.locator('#meetForm').getByLabel('Action')).toHaveValue('Half typed');
    await page.locator('#meetForm').getByLabel('Action').fill('');
    await step('Delivery');
    await step('Delivery');
    await expect(title(page)).toHaveText('Delivery');
    await expect(ring.locator('.r3-count')).toHaveText('Chart 1 of 5');
    await expect(ring.getByRole('button', { name: 'Previous chart' })).toBeDisabled();
    for (let i = 0; i < 4; i++) await ring.getByRole('button', { name: 'Next chart' }).click();
    await expect(ring.locator('.r3-count')).toHaveText('Chart 5 of 5');
    await expect(ring.getByRole('button', { name: 'Next chart' })).toBeDisabled();
    await expect(ring.getByRole('button', { name: 'Previous chart' })).toBeFocused();
    await expect(title(page)).toHaveText('Delivery');
    // A link to another letter's chart goes to that letter's step.
    await ring.getByRole('button', { name: 'Previous chart' }).click();
    await ring.getByRole('link', { name: 'See first pass yield' }).first().click();
    await expect(title(page)).toHaveText('Quality');
    // Turned off, the meeting shows its plain picture and the panels are back on the board. The choice is kept.
    await page.click('#meet3d');
    await expect(ring).toBeHidden();
    await expect(page.locator('#meetFacts .m-pic svg')).toBeVisible();
    expect(await order()).toEqual(was);
    await page.reload();
    await page.click('#btnMeet');
    await expect(ring).toBeHidden();
    await page.click('#meet3d');
    await step('Safety');
    await expect(ring.locator('#cross')).toBeVisible();
    // Printing from the browser mid-meeting puts the panels back for the page, then returns them.
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    expect(await order()).toEqual(was);
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await expect(ring.locator('#cross')).toBeVisible();
    page.on('dialog', (d) => d.accept());
    await page.click('#meetLeave');
    await expect(page.locator('#meet')).toBeHidden();
    expect(await order()).toEqual(was);
    await expect(page.locator('#ringWrap')).toBeHidden();
    await expect(page.locator('#letters')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('every step fits a phone, with 44px controls', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });   // the 3D view is measured at rest, not as it turns
    await page.setViewportSize({ width: 390, height: 844 });
    await begin(page);
    for (let i = 0; i < 7; i++) {
      await page.locator('#meetNav button').nth(i).click();
      if (await page.locator('#meetNav [aria-current]').evaluate((n, k) => n.parentNode !== n.closest('ol').children[k], i)) await page.locator('#meetNav button').nth(i).click();
      const bad = await page.evaluate(() => {
        const b = document.querySelector('#meetBody'), out = b.scrollWidth > b.clientWidth ? ['sideways scroll'] : [];
        document.querySelectorAll('#meet button, #meet input').forEach((e) => { const r = e.getBoundingClientRect(); if (!e.closest('[inert]') && r.width && (r.height < 44 || r.width < 44)) out.push(e.textContent || e.type); });
        return out;
      });
      expect(bad, `step ${i}`).toEqual([]);
    }
  });

  test('a board saved before this starts with no actions', async ({ page }) => {
    await seed(page, 'sqcdp_board_v1', JSON.stringify({ meta: { date: '2026-11-30' }, days: [] }));
    const errors = await begin(page);
    await expect(page.locator('#meetFacts')).toContainText('None overdue.');
    await expect(page.locator('#tActs')).not.toContainText('Agree the changeover');
    await expect(page.locator('#actFrom')).not.toContainText('Meeting');
    expect(errors).toEqual([]);
  });
});

test.describe('board.html action list', () => {
  const rows = (page) => page.locator('#tActs tbody tr');
  const TOOLS = {
    sqcdp_5s_v1: { meta: {}, areas: [], audits: [], actions: [{ text: 'Fit a tray <b>x</b>', owner: 'op b', due: '2026-11-27', status: 'progress' }, { text: 'Label the bins', owner: 'Op E', due: '2026-11-20', status: 'done', done: '2026-11-19' }] },
    sqcdp_fmea_v1: { meta: {}, rows: [{ action: 'Add a locating pin', mode: 'Loaded rotated', owner: '', due: '2026-12-18', act: 'open' }, { action: 'Only an idea', act: 'none' }] },
    sqcdp_moc_v1: { meta: {}, changes: [
      { id: 'MOC-009', impacts: { quality: { a: 'yes' } }, actions: [{ text: 'Prove the press depth', owner: 'S. Whitfield', due: '2026-11-25' }] },
      { id: 'MOC-010', approvals: [{ decision: 'rejected' }], actions: [{ text: 'Never needed', owner: 'A', due: '2026-11-01' }] }] },
    sqcdp_iso9001_v1: { meta: {}, answers: {}, actions: [] },
  };
  const withTools = async (page) => { for (const k of Object.keys(TOOLS)) await seed(page, k, JSON.stringify(TOOLS[k])); return open(page, 'board'); };

  test('gathers the other pages\' actions, says what is overdue or has no owner, and leaves their data alone', async ({ page }) => {
    const errors = await withTools(page);
    const row = (t) => rows(page).filter({ hasText: t });
    await expect(row('Fit a tray <b>x</b>')).toContainText('5S audit');
    await expect(row('Fit a tray')).toContainText('27 Nov overdue');
    await expect(row('Add a locating pin (Loaded rotated)')).toContainText('No owner');
    await expect(row('Prove the press depth')).toContainText('Quality');
    await expect(row('Prove the press depth').getByRole('link')).toHaveAttribute('href', 'moc.html#MOC-009');
    for (const t of ['Never needed', 'Only an idea', 'Label the bins']) await expect(row(t)).toHaveCount(0);
    await expect(page.locator('#actNote')).toHaveText('');
    await page.click('[data-acts=done]');
    await expect(row('Label the bins')).toContainText('19 Nov');
    for (const k of Object.keys(TOOLS)) expect(await page.evaluate((x) => JSON.parse(localStorage.getItem(x)), k)).toEqual(TOOLS[k]);
    expect(errors).toEqual([]);
  });

  test('filters by owner whatever the capitals, and the counts follow', async ({ page }) => {
    await withTools(page);
    await page.locator('#actOwner').selectOption('op b');
    // "op b" on the 5S page and "Op B" on a board suggestion and a finished meeting action are one person.
    await expect(rows(page)).toHaveText([/Fit a tray/, /Ergonomic handle/]);
    await expect(page.locator('#actSum')).toContainText('2 open');
    await expect(page.locator('#actSum')).toContainText('1 of 3 finished');
    await page.locator('#actOwner').selectOption('');
    await page.locator('#actFrom').selectOption('Management of Change');
    await expect(rows(page)).toHaveCount(1);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('[data-csv=tActs]').click()]);
    const csv = fs.readFileSync(await dl.path(), 'utf8');
    expect(csv).toContain('Action,From,Measure,Owner,Due');
    expect(csv).toContain('Prove the press depth (MOC-009),Management of Change,Quality,S. Whitfield,25 Nov overdue');
  });

  test('marks a meeting action done, and shows where the others are kept', async ({ page }) => {
    const errors = await open(page, 'board');
    await expect(page.locator('#actNote')).toContainText('5S audit, Process FMEA, Management of Change, ISO 9001 gap check');
    await rows(page).filter({ hasText: 'Agree the changeover' }).getByRole('button').click();
    await expect(rows(page).filter({ hasText: 'Agree the changeover' })).toHaveCount(0);
    await rows(page).filter({ hasText: '8D' }).first().getByRole('button').click();
    await expect(page.locator('#d8')).toBeInViewport();
    expect(errors).toEqual([]);
  });

  test('overdue actions from the other pages come up in the meeting', async ({ page }) => {
    await withTools(page);
    await page.click('#btnMeet');
    await page.locator('#meetNav').getByRole('button', { name: 'Quality' }).click();
    await expect(page.locator('#meetFacts')).toContainText('Management of Change action overdue since 25 Nov: Prove the press depth (MOC-009)');
    await expect(page.locator('#meetFacts')).toContainText('Process FMEA action has no owner: Add a locating pin');
    await page.locator('#meetNav').getByRole('button', { name: 'Summary' }).click();
    await expect(page.locator('#meetFacts')).toContainText('Fit a tray <b>x</b> (5S audit, People). op b, by 27 Nov 2026');
  });

  test('damaged data from another page is ignored', async ({ page }) => {
    await seed(page, 'sqcdp_5s_v1', '{oops');
    await seed(page, 'sqcdp_fmea_v1', JSON.stringify({ meta: {}, rows: [null, 5, { action: { a: 1 }, act: 'open', due: 'soon' }] }));
    const errors = await open(page, 'board');
    await expect(rows(page).filter({ hasText: 'Agree the changeover' })).toHaveCount(1);
    expect(errors).toEqual([]);
  });
});

test.describe('board.html did it work?', () => {
  // Days from 2 November, one a day, with the given first pass yields. The fix goes in on the day marked x.
  const board = (before, after, extra) => {
    const vals = [...before, 90, ...after], day = (i) => new Date(Date.UTC(2026, 10, 2 + i)).toISOString().slice(0, 10);
    return { meta: { date: '2026-11-30' }, days: vals.map((v, i) => ({ date: day(i), actual: 400, target: 400, avail: 90, perf: 90, qual: 97, otd: 95, fpy: v })),
      fixes: [{ id: 'f1', date: day(before.length), measure: 'fpy', text: 'New <b>guide</b>' }].concat(extra || []) };
  };
  const start = async (page, b) => { await seed(page, 'sqcdp_board_v1', JSON.stringify(b)); return open(page, 'board'); };
  const low = [95, 95.4, 94.8, 95.2, 95.1], high = [98, 98.3, 97.8, 98.1];
  for (const [name, before, after, word, figs] of [
    ['a clear gain', low, high, 'Better so far', '+3.0 points'],
    ['a gain that lasts', low, [...high, 98, 98.2], 'Better, and holding', '+3.0 points'],
    ['a gain that is lost', low, [...high, ...high, 95, 94.9, 95], 'Slipped back', 'last 3 days average 95.0%'],
    ['a difference that could be chance', [95, 97, 93, 96], [96, 94, 97, 96], 'No clear change', '+0.5 points'],
    ['a clear drop', high, low, 'Worse since', '−3.0 points'],
    ['too few days after', low, [98, 98], 'Too early to say', 'has 2'],
    ['too few days before', [95, 95], high, 'Cannot compare', 'has 2'],
    ['days not filled in', low, [98, 0, 98, 0], 'Too early to say', 'has 2'],
    ['no variation at all', [95, 95, 95], [96, 96, 96], 'Better so far', '+1.0 points'],
  ]) {
    test(`${name}: ${word}`, async ({ page }) => {
      const errors = await start(page, board(before, after));
      const fx = page.locator('#fixList .fx');
      await expect(fx).toHaveCount(1);
      await expect(fx).toContainText(word);
      await expect(fx).toContainText(figs);
      await expect(fx).toContainText('New <b>guide</b>');
      await expect(page.locator('#cFpy .fixmark text')).toHaveText('1');
      expect(errors).toEqual([]);
    });
  }

  test('says when another fix was made in the same days', async ({ page }) => {
    await start(page, board(low, high, [{ id: 'f2', date: '2026-11-09', measure: 'fpy', text: 'New driver' }]));
    await expect(page.locator('#fixList .fx').first()).toContainText('Fix 2 was made in the same days');
  });

  test('a fix is started from a finished action, edited, kept and deleted', async ({ page }) => {
    const errors = await open(page, 'board');
    const fx = page.locator('#fixList .fx'), dlg = page.locator('#dlg');
    await expect(fx).toHaveCount(2);
    await page.click('[data-acts=done]');
    await page.getByRole('button', { name: 'Did it work? Repaint the walkway line' }).click();
    await expect(dlg.getByLabel('Day it was in place')).toHaveValue('2026-11-26');
    await dlg.getByLabel('Measure it should improve').selectOption('actual');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await expect(fx).toHaveCount(3);
    await expect(page.locator('#cThr .fixmark')).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'See result: Repaint the walkway line' })).toHaveCount(1);
    await page.getByRole('button', { name: 'Edit fix: Repaint' }).click();
    await dlg.getByLabel('Fix', { exact: true }).fill('');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await expect(dlg).toBeVisible();
    await dlg.getByLabel('Fix', { exact: true }).fill('Walkway repainted');
    await dlg.getByRole('button', { name: 'Save' }).click();
    await settle(page, 'sqcdp_board_v1');
    await page.reload();
    await expect(fx.filter({ hasText: 'Walkway repainted' })).toHaveCount(1);
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'Delete fix: Walkway repainted' }).click();
    await expect(fx).toHaveCount(2);
    expect(errors).toEqual([]);
  });

  test('the page is still after a save, so the next tap lands where it was aimed', async ({ page }) => {
    await open(page, 'board');
    await page.click('[data-acts=done]');
    await page.getByRole('button', { name: 'Did it work? Repaint the walkway line' }).click();
    const places = page.evaluate(() => new Promise((done) => {
      const from = scrollY, seen = [];
      const look = () => { if (scrollY !== from && seen[seen.length - 1] !== scrollY) { if (!seen.length) setTimeout(() => done(seen), 700); seen.push(scrollY); } requestAnimationFrame(look); };
      look();
    }));
    await page.locator('#dlg').getByRole('button', { name: 'Save' }).click();
    expect(await places).toHaveLength(1);
    await expect(page.locator('#worked')).toBeInViewport();
  });

  test('the meeting raises a fix that slipped back, and shows one that worked', async ({ page }) => {
    const b = board(low, [...high, ...high, 95, 94.9, 95], [{ id: 'f2', date: '2026-11-06', measure: 'otd', text: 'Delivery fix' }]);
    b.days.forEach((d) => { if (d.date < '2026-11-06') d.otd = 92; });
    await start(page, b);
    await page.click('#btnMeet');
    // Delivery first: the meeting stops once before moving on from a red letter with no open action, but not going back.
    await page.locator('#meetNav').getByRole('button', { name: 'Delivery' }).click();
    await expect(page.locator('#meetFacts li.good').filter({ hasText: 'Delivery fix. On-time delivery 92.0% before, 95.0% after' })).toContainText('Better, and holding');
    await page.locator('#meetNav').getByRole('button', { name: 'Quality' }).click();
    await expect(page.locator('#meetFacts .m-list .bad, #meetFacts li.bad').filter({ hasText: 'Slipped back: New <b>guide</b>' })).toHaveCount(1);
  });

  test('only finished actions that change something offer the check', async ({ page }) => {
    await open(page, 'board');
    await page.click('[data-acts=done]');
    const row = (t) => page.locator('#tActs tbody tr').filter({ hasText: t });
    for (const t of ['D3 Contain it', 'Implement the change', 'In-line labelling']) await expect(row(t).getByRole('button', { name: /^Did it work/ })).toHaveCount(1);
    for (const t of ['D1 Form the team', 'Analyse the current process']) {
      await expect(row(t)).toHaveCount(1);
      await expect(row(t).getByRole('button', { name: /^Did it work/ })).toHaveCount(0);
    }
  });

  test('a board saved before this starts with no fixes', async ({ page }) => {
    await start(page, { meta: { date: '2026-11-30' }, days: [] });
    await expect(page.locator('#fixList')).toContainText('No fixes marked yet');
  });
});

test.describe('board.html money saved', () => {
  const base = { meta: { date: '2026-11-30', currency: '€' }, days: [] };
  const sav = (o) => ({ id: 's' + Math.random(), text: 'Saving', amount: 365, per: 'year', cost: 0, date: '2026-11-20', status: 'confirmed', by: 'Finance', ...o });
  const start = async (page, savings, extra) => { await seed(page, 'sqcdp_board_v1', JSON.stringify({ ...base, ...extra, savings })); return open(page, 'board'); };
  const tile = (page, i) => page.locator('#saveSum > div').nth(i).locator('b');
  for (const [name, o, so] of [
    ['a yearly saving builds up by the day', {}, '€10'],
    ['a monthly saving is twelve a year', { amount: 365, per: 'month' }, '€120'],
    ['a one-off counts in full', { amount: 1500, per: 'once' }, '€1,500'],
    ['it stops after 12 months', { date: '2020-01-01' }, '€365'],
    ['it stops on the day it ended', { end: '2026-11-25' }, '€5'],
    ['one that has not begun counts as nothing', { date: '2026-12-05', cost: 500 }, '€0'],
    ['a one-off not yet made counts as nothing', { date: '2026-12-05', per: 'once' }, '€0'],
  ]) {
    test(name, async ({ page }) => {
      const errors = await start(page, [sav(o)]);
      await expect(tile(page, 0)).toHaveText(so);
      await expect(tile(page, 2)).toHaveText(so);
      expect(errors).toEqual([]);
    });
  }

  test('estimates stay out of the total, and costs come off it', async ({ page }) => {
    await start(page, [sav({ cost: 40 }), sav({ text: 'Guess <b>x</b>', status: 'estimate', amount: 900, per: 'once', cost: 70 }), { text: 'broken', amount: 'lots', date: 'soon' }, null]);
    for (const [i, v] of ['€10', '€40', '−€30', '€900'].entries()) await expect(tile(page, i)).toHaveText(v);
    await expect(page.locator('#saveSum')).toContainText('Not paid back yet');
    await expect(page.locator('#tSave tbody tr')).toHaveCount(2);
    await expect(page.locator('#tSave')).toContainText('Guess <b>x</b>');
  });

  test('the savings download as CSV, with the working-out apart from the name', async ({ page }) => {
    await start(page, [sav({ text: 'New rack', basis: 'Less walking' })]);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('[data-csv=tSave]').click()]);
    const csv = fs.readFileSync(await dl.path(), 'utf8');
    expect(csv).toContain('Saving,Worth,Since,So far,Cost,Status,Did it work?');
    expect(csv).toContain('New rack · Less walking,€365 a year,20 Nov 2026,€10,€0,Confirmed by Finance');
  });

  test('a saving is added from a fix, needs a name to be confirmed, is kept, and can be deleted', async ({ page }) => {
    const errors = await open(page, 'board');
    const rows = page.locator('#tSave tbody tr'), dlg = page.locator('#dlg'), row = rows.filter({ hasText: 'Strip guide' });
    await expect(rows).toHaveCount(2);
    await expect(rows.filter({ hasText: 'torque drivers' })).toContainText('No clear change');
    await expect(page.getByRole('button', { name: 'See saving: Label rolls' })).toHaveCount(1);
    await page.getByRole('button', { name: 'Add saving: Strip guide' }).click();
    await expect(dlg.getByLabel('Saving since')).toHaveValue('2026-11-28');
    await dlg.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(dlg).toBeVisible();
    await dlg.getByLabel('Amount saved').fill('1000');
    await dlg.getByLabel('How often').selectOption('once');
    await dlg.getByLabel('Status').selectOption('confirmed');
    await dlg.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(dlg).toBeVisible();
    await dlg.getByLabel('Confirmed by').fill('Finance');
    await dlg.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(row).toContainText('Too early to say');
    await settle(page, 'sqcdp_board_v1');
    await page.reload();
    await expect(row).toContainText('Confirmed by Finance');
    await row.getByRole('button', { name: 'Edit saving' }).click();
    page.once('dialog', (d) => d.accept());
    await dlg.getByRole('button', { name: 'Delete saving' }).click();
    await expect(rows).toHaveCount(2);
    expect(errors).toEqual([]);
  });

  test('the meeting questions a saving whose fix slipped back, and the summary gives the total', async ({ page }) => {
    const v = [95, 95.4, 94.8, 95.2, 95.1, 90, 98, 98.3, 97.8, 98.1, 95, 94.9, 95];
    const days = v.map((fpy, i) => ({ date: new Date(Date.UTC(2026, 10, 2 + i)).toISOString().slice(0, 10), actual: 400, target: 400, avail: 95, perf: 95, qual: 97, otd: 100, fpy }));
    await start(page, [sav({ ref: 'f1', text: 'New guide', cost: 4 })], { days, fixes: [{ id: 'f1', date: '2026-11-07', measure: 'fpy', text: 'New guide' }] });
    await page.click('#btnMeet');
    // Summary first: the meeting can stop once before moving on from a red letter, but not going back.
    await page.locator('#meetNav').getByRole('button', { name: 'Summary' }).click();
    await expect(page.locator('#meetFacts')).toContainText('€10 confirmed so far, €6 after costs.');
    await page.locator('#meetNav').getByRole('button', { name: 'Cost' }).click();
    await expect(page.locator('#meetFacts')).toContainText('Check the saving from New guide. Did it work? now says: Slipped back');
  });

  test('a board saved before this starts with none, and the summary leaves it out', async ({ page }) => {
    await start(page, undefined);
    await expect(page.locator('#tSave')).toContainText('None yet');
    await page.click('#btnMeet');
    await page.locator('#meetNav').getByRole('button', { name: 'Summary' }).click();
    await expect(page.locator('#meetFacts')).toContainText('Still overdue');
    await expect(page.locator('#meetFacts')).not.toContainText('Money saved');
  });
});

test.describe('demand.html', () => {
  const fill = async (page, top, stations) => {
    page.on('dialog', (d) => d.accept());
    await page.locator('#btnEmpty').click();
    for (const [k, v] of Object.entries(top)) await page.locator('#' + k).fill(v);
    for (let i = 0; i < stations.length; i++) {
      if (i) await page.locator('#btnAdd').click();
      for (const [k, v] of Object.entries(stations[i])) await page.locator(`#${k}-${i}`).fill(v);
    }
  };

  test('takt, cycle and lead time come out right, with a point or a comma', async ({ page }) => {
    const errors = await open(page, 'demand');
    await expect(page.locator('#verdict')).toHaveText('No: 6 short each day');
    await fill(page, { demand: '210', shiftMin: '420', waiting: '840' }, [{ cycle: '120' }]);
    await expect(page.locator('#verdict')).toContainText('Only just');
    await expect(page.locator('#tiles')).toContainText('120 s');
    await expect(page.locator('#tiles')).toContainText('4 working days');
    await page.locator('#cycle-0').fill('100,8'); // 25,200 s ÷ 100.8 s = 250 a day
    await expect(page.locator('#why')).toContainText('can finish 250 good units a day');
    await expect(page.locator('#verdict')).toHaveText('Yes, with 19% to spare');
    await page.locator('#stops-0').fill('10');
    await page.locator('#scrap-0').fill('10'); // 250 × 0.9 × 0.9 = 202.5
    await expect(page.locator('#verdict')).toHaveText('No: 8 short each day');
    await expect(page.locator('#why')).toContainText('stops and scrap use up the difference');
    expect(errors).toEqual([]);
  });

  test('scrap at a later station slows the ones before it', async ({ page }) => {
    await open(page, 'demand');
    await fill(page, { demand: '100', shiftMin: '100' }, [{ name: 'First', cycle: '60' }, { name: 'Last', cycle: '10', scrap: '20' }]);
    await expect(page.locator('#why')).toContainText('can finish 80 good units a day and 100 are needed. First is the slowest station');
    await page.locator('#try-scrap-1').check();
    await expect(page.locator('#after')).toContainText('80 → 90 a day');
    await page.locator('#stops-1').fill('5');
    await expect(page.locator('#why')).not.toContainText('Enter the space between stations');
    await page.locator('#demand').fill('78'); // keeps up on paper, with 2% to spare
    await expect(page.locator('#why')).toContainText('This assumes a stop never holds up the next station. Enter the space between stations to check.');
  });

  test('little space between stations costs output, and more space wins it back', async ({ page }) => {
    const errors = await open(page, 'demand');
    await fill(page, { demand: '5000', shifts: '2', shiftMin: '480', breakMin: '45' }, [{ cycle: '9', stops: '6', scrap: '0.5' }, { cycle: '8.5' }, { cycle: '19', n: '2', stops: '4', scrap: '1' }, { cycle: '9.5', stops: '3' }]);
    const made = async () => Number((await page.locator('#why').innerText()).match(/finish (?:about )?([\d,]+) good/)[1].replace(',', ''));
    await expect(page.locator('#verdict')).toContainText('Only just');
    expect(await made()).toBe(5222);
    await page.locator('#space').fill('5');
    await expect(page.locator('#why')).toHaveText('Enter how long a typical stop lasts, or clear the space between stations.');
    await page.locator('#stopMin').fill('10');
    await expect(page.locator('#why')).toContainText('With room for only 5 units between stations, stops hold up the others and cost about');
    await expect(page.locator('#verdict')).toContainText('No:');
    const tight = await made();
    expect(Math.abs(tight / 4855 - 1)).toBeLessThan(0.02); // a separate unit-by-unit simulation gives 4,855
    await page.locator('#try-space').check();
    await expect(page.locator('#after')).toContainText('Only just');
    await page.locator('#space').fill('100000');
    await expect.poll(made).toBe(5222);
    await page.locator('#space').fill('5');
    await expect.poll(made).toBe(tight); // the same figures always give the same answer
    expect(errors).toEqual([]);
  });

  test('a line with no space and fast units matches the exact formula', async ({ page }) => {
    await open(page, 'demand');
    const kept = (k, p) => page.evaluate(([a, b]) => flow(Array.from({ length: a }, () => ({ c: 1, n: 1, p: b })), 0, 0, 600), [k, p]);
    for (const [k, p] of [[2, 0.05], [4, 0.05], [8, 0.1]]) expect(Math.abs((await kept(k, p)) - 1 / (1 + k * p / (1 - p)) / (1 - p))).toBeLessThan(0.03);
    expect(await kept(3, 0)).toBe(1);
    // thousands of tiny stops in every unit must not freeze the page
    const ms = await page.evaluate(() => { const t = performance.now(); flow([{ c: 20000, n: 1, p: 0.9 }, { c: 20000, n: 1, p: 0.9 }], 0, 1, 6); return performance.now() - t; });
    expect(ms).toBeLessThan(3000);
  });

  test('a wrong or missing figure is named and gives no answer', async ({ page }) => {
    await open(page, 'demand');
    await page.locator('#breakMin').fill('480');
    await expect(page.locator('#why')).toHaveText('Breaks and planned stops must be shorter than the shift.');
    await expect(page.locator('#breakMin')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#results')).toBeHidden();
    await page.locator('#breakMin').fill('');
    await page.locator('#cycle-1').fill('');
    await expect(page.locator('#why')).toHaveText('Enter the cycle time for Weld.');
    await page.locator('#shifts').fill('4');
    await expect(page.locator('#why')).toHaveText('The shifts add up to more than 24 hours.');
  });

  test('ticked changes go to the board as actions, but never the made-up example', async ({ page }) => {
    const errors = await open(page, 'demand');
    await page.locator('#try-stops-1').check();
    await expect(page.locator('#after')).toContainText('204 → 213 a day');
    await expect(page.locator('#btnBoard')).toBeDisabled();
    await page.locator('#demand').fill('212');
    await page.locator('#try-scrap-2').check();
    await page.locator('#btnBoard').click();
    await page.locator('#btnBoard').click();
    const q = await page.evaluate(() => JSON.parse(localStorage.getItem('sqcdp_handoff_v1')));
    expect(q.map((x) => [x.row.ref, x.row.pillar])).toEqual([['demand-stops-weld', 'D'], ['demand-scrap-assemble', 'Q']]);
    await settle(page, 'sqcdp_handoff_v1');
    await page.goto(url('board'));
    await expect(page.locator('#fromHandover')).toContainText('2 items were sent from the demand page');
    await page.locator('#fromHandover').getByRole('button', { name: 'Add to the actions' }).click();
    await expect(page.locator('#tActs')).toContainText('Halve the stops at Weld, from 8% to 4%. 212 a day needed, 204 possible now.');
    expect(errors).toEqual([]);
  });

  test('very fast lines, near misses and several machines read correctly', async ({ page }) => {
    await open(page, 'demand');
    await fill(page, { demand: '100000', shiftMin: '420' }, [{ name: 'Fill', cycle: '0.26' }]); // takt 0.252 s
    await expect(page.locator('#tiles')).toContainText('0.252 s');
    await expect(page.locator('#ideas')).toContainText('from 0.26 to 0.234 seconds');
    await expect(page.locator('#bars')).toContainText('needs to be 0.252 seconds or less');
    await page.locator('#demand').fill('210');
    await page.locator('#cycle-0').fill('120.02');
    await expect(page.locator('#bars')).toContainText('120 s, only just slower than takt');
    await expect(page.locator('#tiles')).toContainText('One good unit is needed every 2 minutes');
    await page.locator('#cycle-0').fill('230');
    await page.locator('#n-0').fill('2');
    await page.locator('#stops-0').fill('10');
    await expect(page.locator('#why')).toContainText('With 2 side by side it could finish one every 115 s, which beats the takt of 120 s');
  });

  test('a figure that could mean two things is queried, not guessed', async ({ page }) => {
    await open(page, 'demand');
    await page.locator('#demand').fill('1.500');
    await expect(page.locator('#why')).toHaveText('“1.500” could mean 1.5 or 1500. Type the one you mean.');
    await page.locator('#demand').fill('1,500');
    await page.locator('#cycle-0').fill('1,234');
    await expect(page.locator('#why')).toHaveText('“1,234” could mean 1.234 or 1234. Type the one you mean.');
    await page.locator('#cycle-0').fill('1.234');
    await expect(page.locator('#why')).toContainText('1,500 are needed');
  });

  test('a long station name fits a small phone', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await open(page, 'demand');
    await page.locator('#name-1').fill('W'.repeat(60));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });

  test('figures are kept, and damaged or hostile saved data still opens', async ({ page }) => {
    const errors = await open(page, 'demand');
    await page.locator('#demand').fill('190');
    await page.locator('#name-0').fill('<img src=x onerror=alert(1)>');
    await settle(page, 'sqcdp_demand_v1');
    await page.reload();
    await expect(page.locator('#demand')).toHaveValue('190');
    await expect(page.locator('#bars')).toContainText('<img src=x');
    for (const v of ['{', 'null', '{"stations":[null,5]}', '{"stations":[{"cycle":{}}],"demand":[]}']) {
      await page.evaluate((x) => localStorage.setItem('sqcdp_demand_v1', x), v);
      await page.reload();
      await expect(page.locator('#verdict')).not.toBeEmpty();
    }
    expect(errors).toEqual([]);
  });

  test('on a phone the answer stays in view while typing', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, 'demand');
    await page.locator('#demand').fill('150');
    await expect(page.locator('#peek')).toBeVisible();
    await expect(page.locator('#peek')).toContainText('Yes, with');
    await page.locator('#peek').click();
    await expect(page.locator('#verdict')).toBeInViewport();
    await expect(page.locator('#peek')).toBeHidden();
    await page.evaluate(() => scrollTo(0, 0));
    await expect(page.locator('#peek')).toBeVisible();
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); // straight past the result
    await expect(page.locator('#peek')).toBeHidden();
  });
});

test.describe('watermelon.html', () => {
  const states = (page) => page.$$eval('#checks li', (l) => Object.fromEntries(l.map((n) => [n.dataset.check, n.className])));
  const openIn = async (page, lang) => { const errors = await open(page, 'watermelon'); await page.locator('#lang').selectOption(lang); return errors; };
  const paste = async (page, lines, target) => { await page.locator('#data').fill(lines.join('\n')); await page.locator('#target').fill(String(target)); };

  test('the two examples give their results', async ({ page }) => {
    await openIn(page, 'en');
    await expect(page.locator('#verdict')).toHaveText('Green outside, maybe red inside');
    expect(await states(page)).toEqual({ hug: 'flag', round: 'clear', copy: 'flag', green: 'clear', blank: 'flag' });
    await page.locator('#exH').click();
    await expect(page.locator('#verdict')).toHaveText('Nothing odd in these figures');
    expect(new Set(Object.values(await states(page)))).toEqual(new Set(['clear']));
  });

  test('every language has every word, gives the same result and fits a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    const errors = await open(page, 'watermelon');
    expect(await page.evaluate(() => Object.keys(WORDS).filter((l) => WORDS[l].length !== KEYS.length || !NAMES[l] || WORDS[l].some((w, i) => !w && !(l === 'en' && KEYS[i] === 'trans'))))).toEqual([]);
    for (const l of await page.evaluate(() => Object.keys(NAMES))) {
      await page.locator('#lang').selectOption(l);
      await page.locator('#exW').click();
      expect(await states(page), l).toEqual({ hug: 'flag', round: 'clear', copy: 'flag', green: 'clear', blank: 'flag' });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), l).toBeLessThanOrEqual(0);
      await expect(page.locator('html')).toHaveAttribute('dir', l === 'ar' ? 'rtl' : 'ltr');
    }
    expect(errors).toEqual([]);
  });

  test('reads numbers as each country writes them', async ({ page }) => {
    await open(page, 'watermelon');
    const got = await page.evaluate(() => [['1.234,5', '980,0'], ['1,234.5', '980.0'], ['1 234,5', '980'], ['١٬٢٣٤٫٥', '٩٨٠'], ['१,२३४.५', '९८०'], ['1,234', '980'], ['95,1 %', '96'], ['Date\tOTD', '1/12\t95.1', '2/12\t', '3/12\t96', ''], ['95.1 96 97']].map((l) => parse(l.join('\n')).values));
    expect(got).toEqual([[1234.5, 980], [1234.5, 980], [1234.5, 980], [1234.5, 980], [1234.5, 980], [1234, 980], [95.1, 96], [95.1, null, 96], [95.1, 96, 97]]);
  });

  test('finds rounding, an easy target and lower-is-better nudging, and asks for enough figures', async ({ page }) => {
    await openIn(page, 'en');
    await paste(page, [95, 96], 95);
    await expect(page.locator('#verdict')).toContainText('at least 20 figures');
    await expect(page.locator('#checks')).toBeHidden();
    await paste(page, Array.from({ length: 40 }, (_, i) => 400 + 5 * ((i * 7) % 11) + (i % 4 ? 0 : (i / 4) % 5)), 300);
    expect(await states(page)).toMatchObject({ round: 'flag', green: 'flag', blank: 'clear' });
    const mirrored = await page.evaluate(() => { example(true); return parse(document.querySelector('#data').value).values.map((x) => (x === null ? '' : (190 - x).toFixed(1))); });
    await page.locator('#better').selectOption('l');
    await paste(page, mirrored, 95);
    expect(await states(page)).toMatchObject({ hug: 'flag', copy: 'flag', blank: 'flag' });
    await expect(page.locator('#made')).toBeHidden();
  });

  test('seldom warns about honest figures, including percentages of a fixed count', async ({ page }) => {
    await open(page, 'watermelon');
    const rates = await page.evaluate(() => {
      let s = 7; const R = () => { s = (s + 0x6D2B79F5) | 0; let x = Math.imul(s ^ (s >>> 15), s | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
      const N = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(2 * Math.PI * R()), r1 = (x) => Math.round(x * 10) / 10;
      const good = (n, p) => { let k = 0; for (let i = 0; i < n; i++) if (R() < p) k++; return k; };
      const kinds = { normal: [() => r1(95 + 2 * N()), 95], skewed: [() => Math.round(Math.exp(3.3 + 0.6 * N())), 25, true], of300: [() => r1(good(300, 0.95) / 3), 95], mixed: [() => { const n = R() < 0.5 ? 240 : 300; return r1(good(n, 0.95) / n * 100); }, 95] };
      return Object.fromEntries(Object.entries(kinds).map(([k, [f, t, low]]) => {
        let bad = 0; for (let i = 0; i < 200; i++) { const c = analyse(Array.from({ length: 60 }, f), t, low).checks; if ([c.hug, c.round, c.copy].some((x) => x.state === 'flag')) bad++; }
        return [k, bad / 200];
      }));
    });
    for (const [k, v] of Object.entries(rates)) expect(v, k).toBeLessThan(0.08);
  });

  test('reads the board without changing it, and stores nothing', async ({ page }) => {
    const board = JSON.stringify({ meta: {}, targets: { fpy: 98, otd: 95, oee: 85 }, days: Array.from({ length: 24 }, (_, i) => ({ date: `2026-11-${String(24 - i).padStart(2, '0')}`, fpy: 97 + (i % 5) / 2, otd: 90 + i / 2, avail: 90, perf: 90, qual: 99 })) });
    await seed(page, 'sqcdp_board_v1', board);
    await openIn(page, 'en');
    const keys = await page.evaluate(() => Object.keys(localStorage).sort());
    await page.locator('#fromBoard').selectOption({ label: 'OTD (24)' });
    await expect(page.locator('#target')).toHaveValue('95');
    await expect(page.locator('#data')).toHaveValue(/^101\.5\n101\n/);
    await expect(page.locator('#facts')).toContainText('24');
    expect(await page.evaluate(() => localStorage.getItem('sqcdp_board_v1'))).toBe(board);
    expect(await page.evaluate(() => Object.keys(localStorage).sort())).toEqual(keys);
  });
});

test.describe('handover.html', () => {
  const tap = async (page, part, ...names) => { for (const n of names) await page.locator(`[data-part=${part}]`).getByRole('button', { name: n, exact: true }).click(); };
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const start = async (page) => { const errors = await open(page, 'handover'); await button(page, 'English').click(); return errors; };
  const fillItem = async (page) => {
    await button(page, '+ Add something').click();
    await tap(page, 'place', 'Machine'); await page.locator('#num').fill('3-b');
    await tap(page, 'state', 'Stopped'); await tap(page, 'prob', 'Breakdown', 'Oil leak'); await tap(page, 'risk', 'Guard is off or open');
    await tap(page, 'tried', 'Called maintenance'); await tap(page, 'next', 'Do not start it');
  };
  const MINS = Math.floor(NOW / 60000);
  const RISKY = { place: 1, label: '3B', state: 14, prob: [29], risk: [51, 58], tried: [75], next: [80, 81] }, FINE = { place: 5, label: '2', state: 11, prob: [21], risk: [50], tried: [72], next: [82] };
  const codeOf = (page, items, mins) => page.evaluate(([i, m]) => window.handover.encode(i, m), [items, mins]);
  const receive = async (page, code) => { await page.evaluate((c) => { location.hash = 'h=' + c; }, code); };

  test('a handover is written, scanned, read in another language and read back', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const errors = await start(page);
    await fillItem(page); await button(page, 'Save').click();
    await expect(page.locator('.item h2')).toHaveText('Machine 3B');
    await button(page, 'Show the code').click();
    await expect(page.locator('#qr svg path')).toHaveAttribute('d', /^M0 0/);
    const code = await page.evaluate((m) => window.handover.encode(JSON.parse(localStorage.getItem('sqcdp_handover_draft_v1')), m), MINS);
    const other = await page.context().newPage();
    await open(other, 'handover'); await receive(other, code); await button(other, 'Polski').click();
    await expect(other.locator('.item')).toContainText('Osłona zdjęta lub otwarta');
    await expect(other.locator('.item')).toContainText('Guard is off or open');
    await expect(other.locator('#draftNote')).toBeVisible();
    await expect(other.locator('#end')).toBeHidden();
    await button(other, 'Mam pytanie').click();
    await expect(other.locator('.item')).toContainText('Zapytaj teraz');
    await expect(other.locator('#end')).toBeHidden();
    await button(other, 'Rozumiem').click();
    const four = await other.locator('.code').textContent();
    expect(four).toMatch(/^\d{4}$/);
    await page.locator('#receipt').fill(four);
    await expect(page.locator('#matched')).toHaveText('Matches: they have read every item.');
    await page.locator('#receipt').fill(String((+four + 1) % 10000).padStart(4, '0'));
    await expect(page.locator('#matched')).toContainText('Does not match');
    expect(errors).toEqual([]);
  });

  test('every question needs an answer, and answers that disagree are refused', async ({ page }) => {
    await start(page);
    await fillItem(page);
    await tap(page, 'risk', 'Guard is off or open'); await button(page, 'Save').click();
    await expect(page.locator('#say')).toHaveText('Answer every question first.');
    await tap(page, 'risk', 'Hot surface', 'Nothing unsafe that I know of');
    await expect(page.locator('[data-part=risk] [aria-pressed=true]')).toHaveCount(1);
    await tap(page, 'state', 'Running'); await button(page, 'Save').click();
    await expect(page.locator('#say')).toContainText('These answers do not agree');
    await tap(page, 'state', 'Stopped'); await button(page, 'Save').click();
    await expect(page.locator('.item')).toHaveCount(1);
  });

  test('damaged, unknown and old codes are not trusted', async ({ page }) => {
    const errors = await start(page);
    const good = await codeOf(page, [RISKY], MINS);
    for (let i = 0; i < good.length; i++) { // any one changed character is noticed
      const c = good.slice(0, i) + (good[i] === '1' ? '2' : '1') + good.slice(i + 1);
      expect(await page.evaluate((x) => window.handover.decode(x), c), c).toBeNull();
    }
    for (const c of ['', 'x', good.slice(0, -4), '<img src=x onerror=alert(1)>', await codeOf(page, [{ ...RISKY, state: 11 }], MINS), await codeOf(page, [{ ...RISKY, label: '<B>' }], MINS)]) {
      await receive(page, c);
      await expect(page.locator('#view'), c).toContainText('This code is damaged');
      await expect(page.locator('.item')).toHaveCount(0);
    }
    await receive(page, await codeOf(page, [FINE, { ...RISKY, risk: [51, 69] }], MINS));
    await expect(page.locator('#view')).toContainText('old phrase list');
    await expect(page.locator('.item')).toHaveCount(0);
    await receive(page, await codeOf(page, [FINE], MINS - 17 * 60));
    await expect(page.locator('#old')).toBeVisible();
    await receive(page, await codeOf(page, [FINE, RISKY], MINS - 60));
    await expect(page.locator('#old')).toHaveCount(0);
    await expect(page.locator('.item h2').first()).toHaveText('Machine 3B'); // dangers first
    expect(errors).toEqual([]);
  });

  test('every phrase is in every language, no two phrases read the same, and unchecked languages say so', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await start(page);
    const { P, T } = await page.evaluate(() => ({ P: window.handover.P, T: window.handover.T }));
    for (const w of [...Object.values(P), ...Object.values(T)]) { expect(w).toHaveLength(4); expect(w.every((x) => x.trim())).toBe(true); }
    for (const [a, b] of [[1, 6], [11, 14], [20, 39], [50, 61], [70, 76], [80, 89]]) for (let l = 0; l < 4; l++) {
      const words = Object.keys(P).filter((n) => n >= a && n <= b).map((n) => P[n][l]);
      expect(new Set(words).size, words.join(', ')).toBeGreaterThanOrEqual(words.length - (a === 1 ? 1 : 0)); // Polish and others may share a word for area and line
    }
    await receive(page, await codeOf(page, [RISKY, FINE], MINS));
    for (const [l, draft] of [['English', false], ['Polski', true], ['Română', true], ['Español', true]]) {
      await button(page, l).click();
      await expect(page.locator('#draftNote')).toBeVisible({ visible: draft });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), l).toBeLessThanOrEqual(0);
    }
  });

  test('items carry into the next handover, and a damaged draft is dropped', async ({ page }) => {
    await seed(page, 'sqcdp_handover_draft_v1', JSON.stringify([FINE, { place: 1 }, null, { ...RISKY, state: 11 }]));
    await start(page);
    await expect(page.locator('.item')).toHaveCount(1);
    await receive(page, await codeOf(page, [FINE, RISKY], MINS));
    await button(page, 'Start my handover with these').click();
    await expect(page.locator('.item')).toHaveCount(2);
    expect(await page.evaluate(() => location.hash)).toBe('');
  });

  test('items sent to the board become actions once', async ({ page }) => {
    await start(page);
    await receive(page, await codeOf(page, [FINE, RISKY], MINS));
    await button(page, 'Send to the production board').click();
    await button(page, 'Send to the production board').click();
    await expect(page.locator('#say')).toContainText('Sent.');
    await settle(page, 'sqcdp_handoff_v1');
    await page.goto(url('board'));
    await expect(page.locator('#fromHandover')).toContainText('2 items were sent from a shift handover');
    await page.locator('#fromHandover').getByRole('button', { name: 'Add to the actions' }).click();
    const added = await page.evaluate(() => JSON.parse(localStorage.getItem('sqcdp_board_v1')).actions.filter((a) => a.ref));
    expect(added.map((a) => [a.pillar, a.status, a.text])).toEqual([['D', 'open', 'Conveyor 2: It keeps jamming. Next: Check it every hour'],
      ['S', 'open', 'Machine 3B: Maintenance not finished; Guard is off or open; It could move or release pressure without warning. Next: Do not start it; Wait for maintenance']]);
    expect(await page.evaluate(() => localStorage.getItem('sqcdp_handoff_v1'))).toBeNull();
  });

  test('opens with no signal once it has been opened with one', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Checked in one browser: it needs a web server and an offline copy');
    const server = require('http').createServer((q, r) => {
      const f = path.join(ROOT, path.basename(q.url.split('?')[0])), v = path.join(ROOT, 'vendor', path.basename(f)), file = fs.existsSync(f) && fs.statSync(f).isFile() ? f : v;
      if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'content-type': file.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8' }); r.end(fs.readFileSync(file));
    });
    await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
    const base = `http://127.0.0.1:${server.address().port}/handover.html`;
    try {
      await page.route(/github\.io/, (r) => r.abort());
      await page.goto(base);
      await expect(page.locator('#offline')).toBeVisible();
    } finally { server.closeAllConnections(); await new Promise((ok) => server.close(ok)); }
    const code = await codeOf(page, [RISKY], Math.floor(Date.now() / 60000));
    const other = await page.context().newPage();
    await other.goto(`${base}#h=${code}`);
    await expect(other.locator('.item')).toHaveCount(1);
  });
});

test.describe('strategy.html', () => {
  const start = async (page) => { page.on('dialog', (d) => d.accept()); await page.locator('#btnEmpty').click(); };
  const own = (more) => JSON.stringify({ v: 1, made: false, vision: 'V', mission: 'M', objectives: [{ id: 'o1', text: 'On time', owner: 'Bea', due: '2028-12-31', since: '2026-11-20', what: 'Late orders', unit: '', from: '20', goal: '0', now: '19', nowOn: '2026-11-20', reviews: [] }],
    projects: [{ id: 'p1', obj: 'o1', text: 'Faster changeovers', owner: 'Ann', due: '2027-03-01', m: 'oee', other: '', status: 'doing' }], ...more });
  const board = (more) => JSON.stringify({ version: 1, meta: { line: 'Line 9', date: '2026-12-01', minQualified: 1 }, targets: { oee: 85, otd: 95, fpy: 98, accidents: 0 },
    days: [{ date: '2026-11-30', actual: 100, target: 100, avail: 80, perf: 90, qual: 100, otd: 80, fpy: 97.5 }, { date: '2026-11-29', otd: 99 }], safety: { month: '2026-12', days: { 1: 'ok' }, monthly: [] }, cost: [], skills: {}, ...more });

  test('the example shows one missing link of each kind, and the board is not changed', async ({ page }) => {
    const errors = await open(page, 'strategy');
    await expect(page.locator('#verdict')).toHaveText('5 to sort out');
    await expect(page.locator('#gaps li')).toContainText(['the project meant to fix it has not started', 'is behind plan: £10,900, when the plan expects about £9,876 by now', 'has no project', 'needs an owner', 'serves no objective']);
    await expect(page.locator('#gaps')).not.toContainText('reviewed');
    await page.locator('#gaps li').nth(3).getByRole('button').click();
    await expect(page.locator('#owner-ex-p4')).toBeFocused();
    await page.keyboard.type('Ann');
    await expect(page.locator('#verdict')).toHaveText('4 to sort out');
    expect(await page.evaluate(() => localStorage.getItem('sqcdp_board_v1'))).toBeNull();
    expect(errors).toEqual([]);
  });

  test('its example figures and limits are the same as the board\'s', async ({ page }) => {
    await open(page, 'board');
    await expect(page.locator('#letters')).toContainText('+3.9% vs budget');
    await expect(page.locator('#letters')).toContainText('OEE 77.7%');
    await expect(page.locator('#letters')).toContainText('97.2% FPY');
    await expect(page.locator('#letters')).toContainText('7/7 tasks covered');
    const src = fs.readFileSync(path.join(ROOT, 'board.html'), 'utf8'), cut = (a, b) => src.slice(src.indexOf(a), src.indexOf(b, src.indexOf(a)));
    const ex = await page.evaluate((code) => new Function(code)(), `${cut('function pad(', 'function parseISO')}${cut('function clone(', '\n')}\nfunction blankKaizen() {}\n${cut('var EXAMPLE_LINE', '/* ---------- storage')}\nreturn JSON.stringify(example());`);
    await page.goto(url('strategy'));
    const [mine, theirs] = await page.evaluate((x) => [EXAMPLE_FIGS, figures(JSON.parse(x)).F], ex);
    expect(mine).toEqual(theirs);
  });

  test('live figures come from the latest day on the board, and a problem nobody is working on is named', async ({ page }) => {
    await seed(page, 'sqcdp_board_v1', board());
    await seed(page, 'sqcdp_strategy_v1', own());
    const errors = await open(page, 'strategy');
    await expect(page.locator('#from')).toHaveText('Read from your board, Line 9. Daily figures up to 30 Nov 2026.');
    await expect(page.locator('#live-p1')).toHaveText('OEE 72% (target 85%): off target');
    await expect(page.locator('#gaps li')).toHaveCount(1); // OEE has a project under way
    await expect(page.locator('#gaps')).toContainText('On-time delivery is off target, and no project is working on it.');
    await page.locator('#gaps').getByRole('button').click();
    await page.keyboard.type('Plan with customers');
    const p = await page.evaluate(() => S.projects[1]);
    expect([p.obj, p.m, p.text]).toEqual(['o1', 'otd', 'Plan with customers']);
    await expect(page.locator('#gaps')).toContainText('has not started');
    await page.locator(`#status-${p.id}`).selectOption('done');
    await expect(page.locator('#gaps')).toContainText('One has finished, but the measure is still off.');
    expect(errors).toEqual([]);
  });

  test('nothing recorded on the board is not shown as a figure', async ({ page }) => {
    await seed(page, 'sqcdp_board_v1', board({ days: [], safety: { month: '2026-12', days: {}, monthly: [] } }));
    await seed(page, 'sqcdp_strategy_v1', own());
    await open(page, 'strategy');
    expect(await page.evaluate(() => Object.keys(NOW.F))).toEqual([]);
    await expect(page.locator('#live-p1')).toHaveText('OEE: no figure on the board yet');
    await expect(page.locator('#verdict')).toHaveText('None found');
    await expect(page.locator('#why')).not.toContainText('off target');
  });

  test('a strategy can be built from empty', async ({ page }) => {
    const errors = await open(page, 'strategy');
    await start(page);
    await expect(page.locator('#verdict')).toHaveText('Nothing here yet');
    await expect(page.locator('#from')).toContainText('no saved figures');
    await page.getByLabel('Objective 1: what must we achieve?').fill('Safer work');
    await expect(page.locator('#gaps')).toContainText('“Safer work” has no project');
    await page.getByRole('button', { name: '+ Add a project' }).click();
    await page.keyboard.type('Guards');
    await expect(page.locator('#gaps')).toContainText('“Guards” needs an owner, a measure and an end date.');
    await page.getByLabel('Owner', { exact: true }).fill('Ann');
    await page.getByLabel('End date', { exact: true }).fill('2026-11-30');
    await page.getByRole('combobox', { name: 'Measure it should move' }).selectOption('other');
    await expect(page.locator('#gaps')).toContainText('needs a measure');
    await page.getByLabel('What is the measure?').fill('Guards fitted');
    await expect(page.locator('#gaps')).toContainText('is past its end date, 30 Nov 2026');
    await page.getByLabel('End date', { exact: true }).fill('2027-01-30');
    await expect(page.locator('#gaps')).toContainText('“Safer work” needs an owner, an end date, a result to aim for and its latest figure.');
    await page.getByLabel('Who answers for it?').fill('Bea');
    await page.getByLabel('By when?').fill('2027-12-01');
    await page.getByText('How we will know').click();
    await page.getByLabel('What will you count?').fill('Unsafe guards');
    await page.getByLabel('Starting figure').fill('10');
    await page.getByLabel('Target figure').fill('0');
    await page.getByLabel('Latest figure', { exact: true }).fill('10');
    await expect(page.locator('.obj .live').first()).toHaveText('Now 10 (1 Dec 2026): on plan');
    await expect(page.locator('#verdict')).toHaveText('None found');
    await page.getByRole('button', { name: 'Remove objective 1' }).click();
    await expect(page.locator('#looseList')).toContainText('Guards');
    expect(errors).toEqual([]);
  });

  test('a review needs a decision and a reason, keeps the figures, and sends its action to the board', async ({ page }) => {
    await seed(page, 'sqcdp_board_v1', board());
    await seed(page, 'sqcdp_strategy_v1', own({ objectives: [{ id: 'o1', text: 'On time', since: '2026-09-01', reviews: [] }] }));
    const errors = await open(page, 'strategy');
    await expect(page.locator('#gaps')).toContainText('“On time” has never been reviewed.');
    await page.locator('#rev-o1').click();
    const saveIt = page.getByRole('button', { name: 'Save this review' });
    await saveIt.click();
    await expect(page.locator('#say-o1')).toContainText('Choose keep going');
    await page.getByLabel('Stop it').check();
    await saveIt.click();
    await expect(page.locator('#say-o1')).toHaveText('Give the reason first.');
    await page.getByLabel('Why?').fill('Not worth it');
    await page.getByLabel('Action for the board (optional)').fill('Tell the team');
    await page.getByLabel('Who will do it?').fill('Bob');
    await saveIt.click();
    await expect(page.locator('#rev-o1')).toHaveText('Monthly review: stop it, 1 Dec 2026');
    await expect(page.locator('#card-o1')).toContainText('OEE 72% (target 85%)');
    await expect(page.locator('#gaps')).toContainText('was stopped, but a project under it is still open');
    await expect(page.locator('#gaps')).not.toContainText('never been reviewed');
    const q = await page.evaluate(() => JSON.parse(localStorage.getItem('sqcdp_handoff_v1')));
    expect(q.map((x) => [x.to, x.from, x.row.pillar, x.row.owner])).toEqual([['board', 'strategy', 'D', 'Bob']]);
    await settle(page, 'sqcdp_handoff_v1');
    await page.goto(url('board'));
    await expect(page.locator('#fromHandover')).toContainText('1 item was sent from the strategy page');
    await page.locator('#fromHandover').getByRole('button', { name: 'Add to the actions' }).click();
    await expect(page.locator('#tActs')).toContainText('Tell the team. For the objective: On time');
    expect(errors).toEqual([]);
  });

  test('the made-up example never sends an action', async ({ page }) => {
    await open(page, 'strategy');
    await page.locator('#rev-ex-o1').click();
    await page.locator('#keep-ex-o1').check();
    await page.locator('#why-ex-o1').fill('Fine');
    await page.locator('#act-ex-o1').fill('Do it');
    await page.locator('#card-ex-o1').getByRole('button', { name: 'Save this review' }).click();
    await expect(page.locator('#say-ex-o1')).toContainText('was not sent to the board');
    expect(await page.evaluate(() => localStorage.getItem('sqcdp_handoff_v1'))).toBeNull();
  });

  test('work is kept, and damaged or hostile saved data still opens', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    const errors = await open(page, 'strategy');
    await page.locator('#text-ex-o1').fill('<img src=x onerror=alert(1)>' + 'W'.repeat(80));
    await page.locator('#head-ex-p1').click();
    await page.locator('#name-ex-p1').fill('P'.repeat(120));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await settle(page, 'sqcdp_strategy_v1');
    await page.reload();
    await expect(page.locator('#text-ex-o1')).toHaveValue(/^<img src=x/);
    for (const v of ['{', 'null', '{"objectives":[null,{"id":{}}],"projects":[5,{"obj":"zz","due":"x","m":"toString","status":9}]}', '{"objectives":[{"id":"a","reviews":[{"date":"2026-13-45","call":"keep"},{"date":"2026-01-01","call":"toString"}]},{"id":"a"}],"projects":[]}']) {
      await page.evaluate((x) => { localStorage.setItem('sqcdp_strategy_v1', x); localStorage.setItem('sqcdp_board_v1', '{"days":[{"date":5}],"safety":{"days":null},"skills":{"tasks":["a"],"people":["b"]},"cost":[null]}'); }, v);
      await page.reload();
      await expect(page.locator('#verdict')).not.toBeEmpty();
    }
    expect(errors).toEqual([]);
  });

  test('it prints as a one-page summary, not as the boxes', async ({ page }) => {
    const errors = await open(page, 'strategy');
    await page.evaluate(() => { window.print = () => { window.printed = true; }; });
    await page.locator('#btnPrint').click();
    expect(await page.evaluate(() => window.printed)).toBe(true);
    await expect(page.locator('#sheet')).toBeHidden();
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('#sheet')).toBeVisible();
    await expect(page.locator('#chain')).toBeHidden();
    await expect(page.locator('#sheet')).toContainText('Made-up example');
    await expect(page.locator('#sheet')).toContainText('To sort out: 5');
    await expect(page.locator('#sheet tbody').first().locator('tr')).toHaveCount(3);
    await expect(page.locator('#sheet')).toContainText('OEE 77.7% (target 85%): off target');
    // a longer plan: 5 objectives and 15 projects still fit the printed width and height
    const tall = await page.evaluate(() => {
      S.objectives.push({ ...blankObj(), id: 'n5', text: 'Use less energy for every unit we make', by: '2028', since: day(), reviews: [] });
      for (let i = 0; i < 10; i++) S.projects.push({ ...blankProj(), id: 'n' + (i + 10), obj: S.objectives[i % 5].id, text: 'Another project with a fairly long name', owner: 'Maintenance lead', due: day(50), m: 'oee', other: '', status: 'doing' });
      dispatchEvent(new Event('beforeprint'));
      const x = document.querySelector('#sheet'); x.style.width = '186mm';
      return x.offsetHeight / 96 * 25.4;
    });
    expect(tall).toBeLessThanOrEqual(252);
    expect(errors).toEqual([]);
  });

  test('nine pictures are filled from the plan, and a big plan or a bare one still fits inside them', async ({ page }) => {
    const errors = await open(page, 'strategy');
    await expect(page.locator('#chips button')).toHaveCount(9);
    await expect(page.locator('#pic svg')).toContainText('STRATEGY DEPLOYMENT FRAMEWORK');
    await expect(page.locator('#pic svg')).toContainText('Halve the cost of poor quality');
    await page.getByRole('button', { name: 'Objectives and projects' }).click();
    await expect(page.locator('#pic svg')).toContainText('3 of 4 objectives have an open project.');
    await page.locator('#text-ex-o2').fill('Halve all scrap');
    await expect(page.locator('#pic svg')).toContainText('2. Halve all scrap');
    // words outside the picture, or outside the panel edge, in every layout
    const outside = () => page.evaluate(() => PICS.flatMap(([id]) => {
      PIC = id; drawPic();
      const svg = document.querySelector('#pic svg'), h = +svg.getAttribute('height');
      return [...svg.querySelectorAll('text')].filter((t) => { const b = t.getBBox(); return b.x < 38 || b.x + b.width > 1042 || b.y < 0 || b.y + b.height > h; }).map((t) => id + ': ' + t.textContent);
    }));
    expect(await outside()).toEqual([]);
    await page.evaluate(() => {
      S.vision = S.mission = 'We will be the packing site that every customer in the region recommends to others. '.repeat(3).slice(0, 300);
      S.objectives = Array.from({ length: 8 }, (_, i) => ({ ...blankObj(), owner: 'Director of operations and improvement ' + i, due: '2030-12-31', what: 'A result with quite a long name to count every month', from: '1000000', goal: '1', now: '999999', unit: 'units a week', id: 'b' + i, text: i ? 'A long objective that goes on for rather more words than it needs to, number ' + i : 'W'.repeat(200), by: 'By the end of the financial year 203' + i, since: day(), reviews: [] }));
      S.projects = Array.from({ length: 40 }, (_, i) => ({ ...blankProj(), id: 'q' + i, obj: i % 9 === 8 ? '' : 'b' + (i % 9), text: 'A project with quite a long name to describe it, number ' + i, owner: 'Continuous improvement manager ' + i, cost: '123456789', save: '987654321', got: '1', due: day(i), m: MEAS[i % 7][0], other: '', status: 'doing' }));
      NOW = readBoard();
    });
    expect(await outside()).toEqual([]);
    await page.evaluate(() => { S.vision = 'V'; S.mission = ''; S.objectives = []; S.projects = []; S.made = false; NOW = readBoard(); });
    expect(await outside()).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('changes to the example are not cleared without asking', async ({ page }) => {
    const errors = await open(page, 'strategy');
    const asked = [];
    page.on('dialog', (d) => { asked.push(d.message()); d.dismiss(); });
    await page.locator('#text-ex-o2').fill('My own objective');
    await page.getByRole('button', { name: 'Start empty' }).click();
    expect(asked).toEqual(['Clear the example, and the changes you made to it?']);
    await expect(page.locator('#text-ex-o2')).toHaveValue('My own objective');
    await page.locator('#text-ex-o2').fill('Halve the cost of poor quality');
    await page.getByRole('button', { name: 'Start empty' }).click(); // back as it came, so nothing to lose
    await expect(page.locator('#verdict')).toHaveText('Nothing here yet');
    expect(asked.length).toBe(1);
    expect(errors).toEqual([]);
  });

  test('the pictures put problems first, and claim nothing about an empty plan', async ({ page }) => {
    const errors = await open(page, 'strategy');
    const read = (id) => page.evaluate((i) => { NOW = readBoard(); PIC = i; drawPic(); return [...document.querySelectorAll('#pic text')].map((t) => t.textContent).join(' '); }, id);
    await page.evaluate(() => { MEAS.forEach((m, i) => S.projects.push({ ...blankProj(), id: 'z' + i, obj: 'ex-o1', text: 'P' + i, owner: 'A', due: day(9), m: m[0], other: '', status: 'doing' })); });
    const check = (await read('cycle')).split('Check the figures')[1].split('Review and improve')[0];
    expect(check).toContain('OEE');
    expect(check).toContain('Accidents');
    await page.evaluate(() => { S = example(); S.objectives[3].reviews = [{ date: day(), call: 'stop', why: 'x', act: '', figs: '' }]; });
    const stopped = await read('versus');
    expect(stopped).toContain('Stopped, so none is needed');
    expect(stopped).toContain('3 of 3 objectives have an open project.');
    await page.evaluate(() => { S = empty(); S.vision = 'V'; });
    expect(await read('planvs')).not.toContain('Every ');
    expect(await read('versus')).not.toContain('Every ');
    expect(errors).toEqual([]);
  });

  test('a picture can be saved as an image, and printed on white', async ({ page }) => {
    const errors = await open(page, 'strategy');
    await page.getByRole('button', { name: 'Pyramid' }).click();
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save as an image' }).click()]);
    expect(file.suggestedFilename()).toBe('strategy-pyramid-2026-12-01.png');
    const png = fs.readFileSync(await file.path());
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    expect(png.readUInt32BE(16)).toBe(2160); // twice the drawn width
    await page.evaluate(() => { window.print = () => { dispatchEvent(new Event('beforeprint')); }; });
    await page.getByRole('button', { name: 'Print this picture' }).click();
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('#sheet svg')).toBeVisible();
    await expect(page.locator('#sheet svg rect').first()).toHaveAttribute('fill', '#ffffff');
    await page.evaluate(() => { dispatchEvent(new Event('afterprint')); dispatchEvent(new Event('beforeprint')); });
    await expect(page.locator('#sheet table').first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('an objective is compared with a straight line to its target, up or down', async ({ page }) => {
    await open(page, 'strategy');
    const say = (o) => page.evaluate((x) => { const r = result({ unit: '', what: '', since: '2026-06-01', due: '2027-06-01', ...x }); return r && r.say; }, o); // half way on 1 Dec 2026
    expect(await say({ from: '100', goal: '0', now: '49' })).toBe('on plan');
    expect(await say({ from: '100', goal: '0', now: '55' })).toBe('close to plan');
    expect(await say({ from: '100', goal: '0', now: '70' })).toBe('behind plan');
    expect(await say({ from: '0', goal: '100', now: '30' })).toBe('behind plan');
    expect(await say({ from: '0', goal: '100', now: '100' })).toBe('target met');
    expect(await say({ from: '0', goal: '100', now: '99', due: '2026-11-30' })).toBe('behind plan'); // too late to be close
    expect(await say({ from: '0', goal: '0', now: '0' })).toBe('target met');
    expect(await say({ from: '0', goal: '0', now: '1' })).toBe('behind plan');
    expect(await say({ from: '', goal: '5', now: '1' })).toBe('not enough to say');
    expect(await say({ from: '1', goal: '5', now: '1', due: '' })).toBe('not enough to say');
    expect(await say({ from: '1', goal: '', now: '1' })).toBeNull();
  });

  test('risk without a next step, and too many projects for one person, are named; a review updates the figure', async ({ page }) => {
    const p = (i, more) => ({ id: 'p' + i, obj: 'o1', text: 'Job ' + i, owner: i % 2 ? 'Ann' : 'ann ', due: '2027-03-01', m: 'other', other: 'x', status: 'doing', next: '', ...more });
    await seed(page, 'sqcdp_strategy_v1', own({ projects: [p(1, { status: 'risk' }), p(2), p(3), p(4)] }));
    const errors = await open(page, 'strategy');
    await expect(page.locator('#gaps li')).toContainText(['“Job 1” is at risk and has no next step.', 'Ann owns 4 open projects. Is that too many for one person?']);
    await page.locator('#gaps li').first().getByRole('button').click();
    await page.keyboard.type('Ask for a fitter');
    await page.locator('#head-p4').click();
    await page.locator('#status-p4').selectOption('done');
    await expect(page.locator('#verdict')).toHaveText('None found');
    await page.locator('#rev-o1').click();
    await page.locator('#keep-o1').check();
    await page.locator('#fig-o1').fill('12');
    await page.locator('#why-o1').fill('Working');
    await page.getByRole('button', { name: 'Save this review' }).click();
    await expect(page.locator('#card-o1 .past')).toContainText('Late orders: 12, target 0 (on plan)');
    await expect(page.locator('#now-o1')).toHaveValue('12');
    expect(errors).toEqual([]);
  });

  test('a plan can be passed on as a file, with the figures it was saved with', async ({ page }) => {
    await seed(page, 'sqcdp_board_v1', board());
    await seed(page, 'sqcdp_strategy_v1', own({ org: 'Acme Ltd' }));
    const errors = await open(page, 'strategy');
    await expect(page.locator('#pic svg')).toContainText('Acme Ltd');
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save as a file' }).click()]);
    const plan = fs.readFileSync(await file.path());
    page.on('dialog', (d) => d.accept());
    // a colleague's browser: another line's board, and the example on the page
    await page.evaluate((b) => { localStorage.setItem('sqcdp_board_v1', b); S = example(); drawInputs(); draw(); }, board({ meta: { line: 'Line 2' } }));
    await page.locator('#file').setInputFiles({ name: 'notes.json', mimeType: 'application/json', buffer: Buffer.from('{"plan":1}') });
    await expect(page.locator('#fileSay')).toHaveText('That is not a plan saved from this page, so nothing was changed.');
    await expect(page.locator('#text-ex-o1')).toBeVisible();
    await page.locator('#file').setInputFiles({ name: 'plan.json', mimeType: 'application/json', buffer: plan });
    await expect(page.locator('#text-o1')).toHaveValue('On time');
    await expect(page.locator('#org')).toHaveValue('Acme Ltd');
    await expect(page.locator('#from')).toHaveText('Figures saved with the plan on 1 Dec 2026, from Line 9. They do not update here.');
    await expect(page.locator('#live-p1')).toContainText('OEE 72%');
    await page.getByRole('button', { name: "Read this browser's board instead" }).click();
    await expect(page.locator('#from')).toContainText('Read from your board, Line 2');
    expect(errors).toEqual([]);
  });

  test('a new plan is not nagged for a review on its first day, and trouble and old figures show in the pictures and the text', async ({ page }) => {
    await seed(page, 'sqcdp_board_v1', board());
    const p = (id, more) => ({ id, obj: 'o1', text: id, owner: 'Ann', due: '2027-03-01', m: 'oee', other: '', status: 'doing', next: 'n', ...more });
    await seed(page, 'sqcdp_strategy_v1', own({ objectives: [{ id: 'o1', text: 'On time', owner: 'Bea', due: '2028-12-31', since: '2026-01-01', added: '2026-12-01', what: 'Late orders', from: '20', goal: '0', now: '5', reviews: [{ date: '2026-12-01', call: 'keep', why: 'Good', act: 'Tell the team', figs: '' }] },
      { id: 'o2', text: 'New one', owner: 'Bea', due: '2028-12-31', since: '2026-01-01', added: '2026-12-01', what: 'x', from: '20', goal: '0', now: '5', reviews: [] }], projects: [p('Van', { status: 'risk' }), p('Guards', { due: '2026-11-01' }), p('Oven', { obj: 'o2' })] }));
    await page.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: (t) => { window.copied = t; return Promise.resolve(); } } }); });
    const errors = await open(page, 'strategy');
    await expect(page.locator('#gaps')).not.toContainText('reviewed');
    const pic = await page.evaluate(() => [...document.querySelectorAll('#pic text')].map((t) => t.textContent).join(' '));
    expect(pic).toContain('At risk: Van (Ann, by 1 Mar 2027)');
    expect(pic).toContain('Late: Guards (Ann, by 1 Nov 2026)');
    expect(pic).toContain('Board figures up to 30 Nov 2026');
    await page.getByRole('button', { name: 'Copy as text' }).click();
    expect(await page.evaluate(() => window.copied)).toContain('keep going. Good. Action: Tell the team');
    expect(errors).toEqual([]);
  });

  test('the demo video is there, and is not downloaded until it is played', async ({ page }) => {
    // Counted at the server: WebKit reports a request for the video on load, but does not send it.
    sent.length = 0;
    const errors = await open(page, 'strategy');
    const video = page.locator('#demo video');
    await expect(video).toBeHidden();
    await page.getByText('Watch the demo').click();
    await expect(video).toBeVisible();
    await page.getByText('Read what it says').click();
    await expect(page.locator('#demo')).toContainText('Priya answers for it');
    await page.waitForTimeout(500);
    expect(sent).toContain('strategy.html');
    expect(sent).not.toContain('strategy-demo.mp4');
    await video.evaluate((v) => { v.play().catch(() => {}); });
    await expect.poll(() => sent).toContain('strategy-demo.mp4');
    for (const k of ['src', 'poster']) expect(fs.existsSync(path.join(ROOT, await video.getAttribute(k)))).toBe(true);
    await page.setViewportSize({ width: 320, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    expect(errors).toEqual([]);
  });

  test('costs and savings add up, and nothing is claimed that the figures do not show', async ({ page }) => {
    const p = (id, more) => ({ id, obj: 'o1', text: id, owner: 'Ann', due: '2027-03-01', m: 'oee', other: '', status: 'doing', next: '', cost: '', save: '', got: '', ...more });
    await seed(page, 'sqcdp_strategy_v1', own({ projects: [p('Van', { cost: '6000', save: '12000', got: '3000' }), p('Guards', { cost: '1500' }), p('Oven', { cost: '9999', save: '9999', status: 'stop' }), p('Plain', { owner: 'Bob' })] }));
    const errors = await open(page, 'strategy');
    await expect(page.locator('#sums b')).toHaveText(['£7,500', '£12,000', '£3,000']); // the stopped one is left out
    await expect(page.locator('#moneySay')).toHaveText('Together it pays back in about 8 months. 1 of 3 projects has no figures yet.');
    await expect(page.locator('#moneyList li')).toContainText(['Costs £6,000, saves £12,000 a year if it works, £3,000 a year confirmed, pays back in about 6 months.', 'Costs £1,500, no saving expected.']);
    await page.locator('#head-Plain').click();
    await page.locator('#save-Plain').fill('4000');
    await expect(page.locator('#moneySay')).toHaveText('No payback is given, because 1 project has a saving but no cost.');
    await page.locator('#cost-Plain').fill('0');
    await expect(page.locator('#moneyList')).toContainText('Costs £0, saves £4,000 a year if it works, nothing to pay back.');
    await page.locator('#cost-Plain').fill('-5'); // a minus cost is not a cost
    await expect(page.locator('#moneySay')).toContainText('No payback is given');
    await page.locator('#cost-Plain').fill('100');
    await page.locator('#status-Plain').selectOption('done');
    await expect(page.locator('#gaps')).toContainText('“Plain” has finished, but nobody has confirmed its saving.');
    await page.locator('#cur').selectOption('€');
    await expect(page.locator('#sums b').first()).toHaveText('€7,600');
    await page.getByRole('button', { name: 'Costs and savings' }).click();
    await expect(page.locator('#pic svg')).toContainText('€16,000');
    await settle(page, 'sqcdp_strategy_v1');
    expect(await page.evaluate(() => { const x = load(); return [x.cur, x.projects[3].cost, x.projects[0].got]; })).toEqual(['€', '100', '3000']);
    const back = (c, s) => page.evaluate(([a, b]) => payback(a, b), [c, s]);
    expect([await back(100, 0), await back(1, 1200), await back(100, 1200), await back(30000, 10000)]).toEqual(['does not pay back', 'pays back in under a month', 'pays back in about a month', 'pays back in about 3 years']);
    expect(errors).toEqual([]);
  });

  test('a date typed as words in an early version is kept', async ({ page }) => {
    await seed(page, 'sqcdp_strategy_v1', own({ objectives: [{ id: 'a', text: 'A', by: 'End of 2028', reviews: [] }, { id: 'b', text: 'B', by: 'Every year', reviews: [] }] }));
    await open(page, 'strategy');
    await expect(page.locator('#odue-a')).toHaveValue('2028-12-31');
    await expect(page.locator('#was-a')).toBeHidden();
    await expect(page.locator('#was-b')).toHaveText('You wrote: Every year');
  });

  test('the board\'s backup includes it', async ({ page }) => {
    await seed(page, 'sqcdp_strategy_v1', own());
    await open(page, 'board');
    await page.getByRole('button', { name: 'Back up everything' }).first().click();
    await expect(page.locator('#dlg')).toContainText('Strategy to shop floor');
  });
});

test.describe('iso9001.html', () => {
  const KEY = 'sqcdp_iso9001_v1';
  const data = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
  const tile = (page, name) => page.locator('#summary .tile', { hasText: name });
  const pick = (page, q, v) => page.locator(`dialog[open] input[name="${q}"][value="${v}"]`).check();
  const saveDlg = (page) => page.locator('dialog[open]').getByRole('button', { name: 'Save' }).click();
  const own = (o) => JSON.stringify({ version: 1, meta: { title: 'Mine' }, answers: {}, actions: [], ...o });

  test('shows the example figures, and counts questions not checked against the score', async ({ page }) => {
    const errors = await open(page, 'iso9001');
    await expect(tile(page, 'Met').first()).toContainText('57%');
    await expect(tile(page, 'Met').first()).toContainText('29 of 51 that apply');
    await expect(tile(page, 'Met').first()).toContainText('2 not checked yet');
    await expect(tile(page, 'Changed since 2015')).toContainText('2 of 14');
    await expect(tile(page, 'Gaps with no open action').locator('.val')).toHaveText('16');
    await expect(tile(page, 'Overdue actions').locator('.val')).toHaveText('1');
    await expect(page.locator('#tCl tbody tr')).toHaveCount(7);
    await expect(page.locator('#pdca .stage')).toHaveCount(4);
    await expect(page.locator('#newList li')).toHaveCount(14);
    await expect(page.locator('#gaps .low')).toHaveCount(20);
    await page.locator('#onlyNew').check();
    await expect(page.locator('#gaps .low')).toHaveCount(12);
    expect(errors).toEqual([]);
  });

  test('a blank check: an answer becomes a gap, then an action, and Undo steps back', async ({ page }) => {
    const errors = await open(page, 'iso9001');
    await page.locator('#fileMenu summary').click();
    await page.click('#btnBlank');
    await expect(tile(page, 'Met').first()).toContainText('0 of 52');
    await page.click('#btnAdd');
    await expect(page.locator('#dlgTitle')).toHaveText('Clause 4: Context of the organisation');
    await pick(page, '4.1a', 'met');
    await pick(page, '4.1b', 'not');
    await page.locator('#n-4\\.1b').fill('Not <b>discussed</b>');
    await expect(page.locator('#prog')).toHaveText('2 of 7 answered in this clause');
    await saveDlg(page);
    // 1 of 52: questions not checked still count.
    await expect(tile(page, 'Met').first()).toContainText('2%');
    await expect(tile(page, 'Met, no evidence noted').locator('.val')).toHaveText('1');
    await expect(page.locator('#gaps .low')).toHaveCount(1);
    await expect(page.locator('#gaps')).toContainText('Not <b>discussed</b>');
    await page.locator('#gaps').getByRole('button', { name: /^Add action/ }).click();
    const dlg = page.locator('dialog[open]');
    await saveDlg(page);
    await expect(dlg).toBeVisible(); // An action needs wording.
    await dlg.getByLabel('Action', { exact: true }).fill('Put it on the agenda');
    await dlg.getByLabel('Owner', { exact: true }).fill('Ann');
    await saveDlg(page);
    await expect(tile(page, 'Gaps with no open action').locator('.val')).toHaveText('0');
    const d = await data(page);
    expect(d.answers['4.1b']).toEqual({ v: 'not', note: 'Not <b>discussed</b>', at: '2026-12-01' });
    expect(d.actions[0]).toMatchObject({ q: '4.1b', text: 'Put it on the agenda', owner: 'Ann', status: 'open' });
    await page.click('#btnUndo');
    await expect(tile(page, 'Gaps with no open action').locator('.val')).toHaveText('1');
    expect(errors).toEqual([]);
  });

  test('N/A needs a reason, and is left out of the figures', async ({ page }) => {
    await seed(page, KEY, own());
    await open(page, 'iso9001');
    await page.click('#cl8');
    await pick(page, '8.3a', 'na');
    await saveDlg(page);
    await expect(page.locator('dialog[open]')).toBeVisible();
    await page.locator('#n-8\\.3a').fill('No design work');
    await saveDlg(page);
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    await expect(tile(page, 'Met').first()).toContainText('0 of 51');
  });

  test('a finished action does not close its gap until the question is checked again', async ({ page }) => {
    await seed(page, KEY, own({ answers: { '8.4b': { v: 'part', note: 'Skipped', at: '2026-11-01' } }, actions: [{ id: 'a', q: '8.4b', text: 'Fix it', owner: '', due: '2026-11-20', status: 'done', done: '2026-11-19' }] }));
    await open(page, 'iso9001');
    await expect(page.locator('#gaps')).toContainText('Action done 19 Nov: Fix it');
    await expect(tile(page, 'Gaps with no open action').locator('.val')).toHaveText('1');
    await page.locator('#gaps').getByRole('button', { name: /^Check again/ }).click();
    await expect(page.locator('dialog[open] input[name="8.4b"][value="part"]')).toBeFocused();
    await pick(page, '8.4b', 'met');
    await saveDlg(page);
    await expect(page.locator('#gaps .low')).toHaveCount(0);
  });

  test('closing a clause without saving offers the changes back', async ({ page }) => {
    await seed(page, KEY, own());
    await open(page, 'iso9001');
    await page.click('#cl5');
    await pick(page, '5.1b', 'part');
    await page.keyboard.press('Escape');
    await page.locator('#lostWork').getByRole('button', { name: 'Carry on' }).click();
    await expect(page.locator('dialog[open] input[name="5.1b"][value="part"]')).toBeChecked();
    await saveDlg(page);
    await expect(page.locator('#lostWork')).toHaveCount(0);
    expect((await data(page)).answers['5.1b'].v).toBe('part');
  });

  test('each part of the cycle has its own colour, and each answer has its own', async ({ page }) => {
    await open(page, 'iso9001');
    const bg = (loc) => loc.evaluate((e) => getComputedStyle(e).backgroundColor);
    const clause = (n) => bg(page.locator('#tCl .cno', { hasText: new RegExp(`^${n}$`) }));
    const [c4, c6, c7, c8, c9, c10] = await Promise.all([4, 6, 7, 8, 9, 10].map(clause));
    expect([c6, c8]).toEqual([c4, c7]);
    expect(new Set([c4, c7, c9, c10]).size).toBe(4);
    expect(await bg(page.locator('#gaps .cno', { hasText: '4.1' }))).toBe(c4);
    await page.click('#cl4');
    const seen = new Set();
    for (const v of ['met', 'part', 'not', 'na']) {
      await pick(page, '4.1a', v);
      seen.add(await bg(page.locator(`dialog[open] label:has(input[name="4.1a"][value="${v}"])`)));
    }
    expect(seen.size).toBe(4);
  });

  test('odd saved answers are read as not checked, not as an error', async ({ page }) => {
    await seed(page, KEY, own({ answers: { '4.1a': 5, '4.1b': { v: 'constructor' }, '4.3a': null, zz: { v: 'met' } }, actions: [{ id: 'a', q: 'zz', text: { a: 1 } }] }));
    const errors = await open(page, 'iso9001');
    await expect(tile(page, 'Met').first()).toContainText('0 of 52');
    await expect(page.locator('#tAct tbody tr')).toContainText('General');
    expect(errors).toEqual([]);
  });

  test('its actions show in the board\'s action list, under Quality', async ({ page }) => {
    await seed(page, KEY, own({ actions: [{ id: 'a', q: '4.1b', text: 'Agree the climate decision', owner: 'Ann', due: '2026-11-20', status: 'open' }] }));
    await open(page, 'board');
    const row = page.locator('#tActs tbody tr', { hasText: 'Agree the climate decision' });
    await expect(row).toContainText('ISO 9001 gap check');
    await expect(row).toContainText('Quality');
    await expect(row).toContainText('20 Nov overdue');
    await expect(row.getByRole('link')).toHaveAttribute('href', 'iso9001.html');
  });
});

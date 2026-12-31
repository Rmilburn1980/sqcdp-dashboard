// The pages are single files on purpose, so each carries its own copy of the
// shared helpers, styles and dialog. These tests fail when one copy drifts
// from the others, so a fix made on one page is made on all of them.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PAGES = ['board', 'fmea', 'fta', 'red-x', 'bowtie', 'dmaic', 'moc', '5s', 'iso9001'];
const SRC = Object.fromEntries(PAGES.map((p) => [p, fs.readFileSync(path.join(ROOT, `${p}.html`), 'utf8')]));

// Helpers every page shares. Page-specific functions (example, load, render, ...) are left out.
const SHARED_FUNCTIONS = ['$', 'el', 'sv', 'num', 'pad', 'iso', 'parseISO', 'fmtDay', 'fmtDate', 'fmtShort', 'fmtN', 'clone',
  'banner', 'save', 'download', 'showTip', 'hideTip', 'statusEl', 'vsTarget', 'ticks', 'commit', 'snapshot', 'syncUndo', 'remember', 'undo', 'accept', 'startUp', 'openDialog', 'field', 'inp'];
// CSS rules that differ on purpose (each page's summary has its own number of tiles).
const CSS_ALLOWED_TO_DIFFER = new Set(['.summary', '.tile', '.tile .val']);

function functionSource(src, name) {
  const re = new RegExp(`^function ${name.replace(/\$/g, '\\$')}\\s*\\(`, 'm');
  const m = re.exec(src);
  if (!m) return null;
  let i = src.indexOf('{', m.index), depth = 0;
  for (; i < src.length; i++) {
    const c = src[i];
    if (c === '"' || c === "'") { const q = c; for (i++; i < src.length && src[i] !== q; i++) if (src[i] === '\\') i++; continue; }
    if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return src.slice(m.index, i + 1);
  }
  return null;
}

function cssRules(src) {
  const css = src.slice(src.indexOf('<style>') + 7, src.indexOf('</style>'))
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/@media[^{]*\{(?:[^{}]*\{[^}]*\})*\s*\}/g, '');
  const out = {};
  css.replace(/([^{}]+)\{([^}]*)\}/g, (_, sel, body) => {
    sel = sel.trim().replace(/\s+/g, ' ');
    (out[sel] = out[sel] || []).push(body.trim().replace(/\s+/g, ' '));
  });
  for (const k of Object.keys(out)) out[k] = out[k].join(' ; ');
  return out;
}

function groupBy(entries) {
  const groups = {};
  for (const [page, value] of entries) (groups[value] = groups[value] || []).push(page);
  return Object.values(groups);
}

test('shared helper functions are the same on every page', () => {
  const drift = [];
  for (const name of SHARED_FUNCTIONS) {
    const copies = PAGES.map((p) => [p, functionSource(SRC[p], name)]).filter(([, s]) => s !== null);
    expect(copies.length, `${name} should be on at least two pages`).toBeGreaterThan(1);
    const groups = groupBy(copies);
    if (groups.length > 1) drift.push(`${name}: ${groups.map((g) => g.join('+')).join(' | ')}`);
  }
  expect(drift, 'Make the same change on every page that has the function').toEqual([]);
});

// tableCsv holds regular expressions with quote marks, which functionSource cannot walk, so it is
// compared from its first line to the line that returns the CSV.
test('the table CSV helper is the same on every page that has it', () => {
  const copies = PAGES.map((p) => {
    const i = SRC[p].indexOf('function tableCsv(t) {');
    if (i < 0) return null;
    const end = '  return lines.join("\\r\\n") + "\\r\\n";\n}';
    const j = SRC[p].indexOf(end, i);
    return [p, j < 0 ? 'unterminated' : SRC[p].slice(i, j + end.length)];
  }).filter(Boolean);
  expect(copies.length).toBeGreaterThan(1);
  const groups = groupBy(copies);
  expect(groups.length, groups.map((g) => g.join('+')).join(' | ')).toBe(1);
});

test('shared CSS rules are the same on every page that has them', () => {
  const rules = Object.fromEntries(PAGES.map((p) => [p, cssRules(SRC[p])]));
  const counts = {};
  for (const p of PAGES) for (const sel of Object.keys(rules[p])) counts[sel] = (counts[sel] || 0) + 1;
  const drift = [];
  for (const [sel, n] of Object.entries(counts)) {
    if (n < 4 || CSS_ALLOWED_TO_DIFFER.has(sel)) continue;
    const groups = groupBy(PAGES.filter((p) => sel in rules[p]).map((p) => [p, rules[p][sel]]));
    if (groups.length > 1) drift.push(`${sel}: ${groups.map((g) => g.join('+')).join(' | ')}`);
  }
  expect(drift, 'Make the same change on every page that has the rule, or list it as allowed to differ').toEqual([]);
});

test('the edit dialog markup is the same on every page', () => {
  const dialog = (s) => { const i = s.indexOf('<dialog'); return s.slice(i, s.indexOf('</dialog>', i)); };
  const groups = groupBy(PAGES.map((p) => [p, dialog(SRC[p])]));
  expect(groups.length, groups.map((g) => g.join('+')).join(' | ')).toBe(1);
});

test('links and pictures in the README and the guides point to files and headings that exist', () => {
  const root = ROOT;
  const files = ['README.md', ...fs.readdirSync(path.join(root, 'docs')).filter((f) => f.endsWith('.md')).map((f) => 'docs/' + f)];
  const slugs = (f) => [...fs.readFileSync(f, 'utf8').matchAll(/^#+ (.+)$/gm)].map((m) => m[1].toLowerCase().replace(/[^\w\s-]/g, '').trim().replace(/\s/g, '-'));
  const LIVE = 'https://rmilburn1980.github.io/sqcdp-dashboard/';
  const bad = [];
  for (const f of files) {
    for (const [, link] of fs.readFileSync(path.join(root, f), 'utf8').matchAll(/\]\(([^)\s]+)\)/g)) {
      const live = link.startsWith(LIVE);
      if (/^https?:/.test(link) && !live) continue;
      const [file, hash] = (live ? link.slice(LIVE.length) : link).split('#');
      const target = live ? path.join(root, file || 'index.html') : file ? path.resolve(root, path.dirname(f), file) : path.join(root, f);
      if (!fs.existsSync(target)) bad.push(`${f}: ${link}`);
      else if (hash && target.endsWith('.md') && !slugs(target).includes(hash)) bad.push(`${f}: ${link} (no such heading)`);
    }
  }
  expect(files.length).toBeGreaterThan(8);
  expect(bad).toEqual([]);
});

test('the light colours are the same on all seven problem-solving and risk tools', () => {
  const blocks = ['fmea', 'fta', 'red-x', 'bowtie', 'dmaic', 'moc', '5s'].map((p) => {
    const m = SRC[p].match(/<style id="light">[\s\S]*?<\/style>/);
    expect(m, `${p}.html should have the light colours`).not.toBeNull();
    return [p, m[0]];
  });
  expect(groupBy(blocks), 'Make the same change on all seven').toHaveLength(1);
});

test('the light colours are the same on all eight flow, handover and guide pages', () => {
  const parts = ['demand', 'watermelon', 'strategy', 'handover', 'line', 'tool-guide', 'tool-demo', 'work-with-me'].map((p) => {
    const m = fs.readFileSync(path.join(ROOT, `${p}.html`), 'utf8').match(/<style id="light">[\s\S]*?<\/style>/);
    expect(m, `${p}.html should have the light colours`).not.toBeNull();
    return [p, m[0]];
  });
  expect(groupBy(parts), 'Make the same change on all eight').toHaveLength(1);
});

test('every page has a side bar, and it is the same on all but the board, with its own page marked', () => {
  const pages = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html'));
  expect(pages.length).toBeGreaterThanOrEqual(18);
  const board = SRC.board.match(/<nav id="side"[\s\S]*?<\/nav>/)[0];
  for (const g of pages.filter((f) => f !== 'board.html')) expect(board, `All tools on the board should list ${g}`).toContain(`href="${g}"`);
  const parts = pages.filter((f) => f !== 'board.html').map((f) => {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    const get = (re) => { const m = src.match(re); expect(m, `${f} ${re}`).not.toBeNull(); return m[0]; };
    const nav = get(/<nav id="tools"[\s\S]*?<\/nav>/);
    expect(nav.match(/href="([^"]+)" aria-current="page"/)[1]).toBe(f);
    for (const g of pages) expect(nav, `the bar should list ${g}`).toContain(`href="${g}"`);
    return [f, get(/<style id="toolsStyle">[\s\S]*?<\/style>/) + nav.replace(' aria-current="page"', '') + get(/<script id="toolsScript">[\s\S]*?<\/script>/)];
  });
  expect(groupBy(parts), 'Make the same change on every page').toHaveLength(1);
});

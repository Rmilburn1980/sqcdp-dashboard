// Runs the built server the way Claude does and checks its answers against the figures the pages show for their examples.
import { test, before, after, mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { backup, connect, exampleData, tmp } from './helpers.mjs';
import { loadBackup } from '../src/backup.js';
import * as view from '../src/views.js';

let dir, s, DATA;
before(async () => {
  DATA = await exampleData();
  DATA.sqcdp_richard_milburn_v1 = { Q: { fpy: [{ ts: '2026-11-01', label: 'Upload 1', rows: [{ wk: 'Wk1', fpy: 50 }] }, { ts: '2026-11-08', label: 'Upload 2', rows: [{ wk: 'Wk1', fpy: 60 }, { wk: 'Wk2', fpy: 92 }] }] } };
  dir = tmp();
  fs.writeFileSync(path.join(dir, 'sqcdp-backup-2026-11-30.json'), backup(DATA));
  s = await connect(dir);
});
after(() => s.close());
/* Views with the clock set, for figures that depend on today's date. */
async function on(day, run) {
  process.env.SQCDP_BACKUP = dir; mock.timers.enable({ apis: ['Date'], now: new Date(`${day}T09:00:00`) });
  try { return run((await loadBackup()).pages); } finally { mock.timers.reset(); delete process.env.SQCDP_BACKUP; }
}
const ok = async (name, args) => { const r = await s.call(name, args); assert.equal(r.error, false, r.text); assert.deepEqual(JSON.parse(r.text), r.data); return r.data; };

test('every tool is read-only, described and answers', async () => {
  const { tools } = await s.client.listTools();
  assert.equal(tools.length, 11);
  for (const t of tools) { assert.equal(t.annotations.readOnlyHint, true); assert.ok(t.description.length > 40); assert.doesNotMatch((await s.call(t.name, t.name === 'sqcdp_board' ? { section: 'cost' } : t.name === 'sqcdp_search' ? { query: 'torque' } : {})).text, /undefined|NaN/); }
});

test('board: OEE, losses, cost, safety and skills', async () => {
  const p = await ok('sqcdp_board', { section: 'performance' });
  assert.equal(p.daily.length, 8);
  assert.equal(p.oee_percent.latest, 77.7);   // 88 × 92 × 96
  assert.equal(p.first_pass_yield_percent.latest, 97.2);
  assert.equal((await ok('sqcdp_board', { section: 'performance', from: '2026-11-29' })).daily.length, 2);
  const l = await ok('sqcdp_board', { section: 'losses' });
  assert.deepEqual([l.six_big_losses[0].loss, l.six_big_losses[0].minutes, l.six_big_losses[0].stops], ['Equipment failure', 67, 5]);
  assert.equal(l.not_classified.minutes, 2);
  const c = await ok('sqcdp_board', { section: 'cost' });
  assert.deepEqual([c.total.variance, c.total.variance_percent], [3490, 3.9]);
  const sf = await ok('sqcdp_board', { section: 'safety' });
  assert.deepEqual([sf.last_accident.date, sf.last_accident.days_since, sf.last_accident.longest_run_days], ['2026-11-12', 18, 77]);
  const sk = await ok('sqcdp_board', { section: 'skills' });
  assert.deepEqual(sk.tasks.filter((t) => !t.enough_cover).map((t) => t.task), []);
  for (const section of ['suggestions', 'problem_solving', 'ai_initiatives']) await ok('sqcdp_board', { section });
});

test('the other pages give their headline figures', async () => {
  const f = await ok('sqcdp_fmea');
  assert.deepEqual([f.items[0].failure_mode, f.items[0].rpn], ['Joint under-torqued', 315]);
  assert.equal(f.totals.failure_modes, 7);
  const r = await ok('sqcdp_red_x');
  assert.equal(r.red_x_candidate, 'Housing bore diameter'); assert.equal(r.multi_vari.largest_family, 'Part to part'); assert.equal(r.b_vs_c.confidence_percent, 95);
  const d = await ok('sqcdp_dmaic');
  assert.equal(d.current_phase, 'Control'); assert.equal(d.result.goal_met, true); assert.equal(d.result.baseline_mean, 4.7); assert.equal(d.result.test.real_change, true);
  const b = await ok('sqcdp_bowtie', { only: 'needs_attention' });
  assert.equal(b.totals.barriers, 16);
  const t = await ok('sqcdp_fault_tree');
  assert.equal(t.method, 'exact'); assert.ok(t.probability > 0 && t.probability < 0.01); assert.match(t.contributors[0].event, /B5/);
  const e = await ok('sqcdp_evidence', { dataset: 'fpy' });
  assert.deepEqual(e.items.map((x) => x.fpy), [60, 92]);
});

test('changes: the same totals and next steps as the register on 1 December 2026', async () => {
  const r = await on('2026-12-01', (p) => view.changes(p.moc));
  assert.deepEqual(r.totals, { 'Open changes': 6, 'Awaiting approval': 2, Overdue: 2, 'Temporary ending soon': 0, 'Closed in 90 days': 1 });
  const step = (id) => r.items.find((c) => c.id === id).next_step;
  assert.equal(step('MOC-004'), 'Approve after the fact by 4 Dec');
  assert.match(step('MOC-006'), /^Train operators on all 3 shifts, overdue since 25 Nov/);
  assert.match(step('MOC-007'), /^Past its end date \(28 Nov\)/);
  const one = await ok('sqcdp_changes', { id: 'moc-006' });
  assert.equal(one.approvals.length, 5);
  assert.match((await s.call('sqcdp_changes', { id: 'MOC-999' })).text, /no change MOC-999.*MOC-001/);
});

test('open actions: one list, oldest first, without listing an action twice', async () => {
  const a = await on('2026-12-01', (p) => view.openActions(p));
  assert.deepEqual(new Set(a.items.map((x) => x.source)), new Set(['board', 'fmea', 'moc', 'bowtie', 'dmaic']));
  const due = a.items.map((x) => x.due || '9999'); assert.deepEqual(due, due.slice().sort());
  assert.equal(a.items.filter((x) => /Train operators on all 3 shifts/.test(x.action)).length, 1);
  assert.ok(a.items.some((x) => x.overdue && /^D7/.test(x.action)));
  assert.ok(!a.items.some((x) => /MOC-001|MOC-002/.test(x.ref)));   // rejected and closed
  const q = await on('2026-12-01', (p) => view.openActions(p, { owner: 'QUALITY', overdue_only: true }));
  assert.ok(q.items.length && q.items.every((x) => /quality/i.test(x.owner) && x.due < '2026-12-01'));
});

test('pages of results join up', async () => {
  const all = await ok('sqcdp_open_actions', { limit: 200 }), first = await ok('sqcdp_open_actions', { limit: 5 }), next = await ok('sqcdp_open_actions', { limit: 5, offset: first.next_offset });
  assert.deepEqual([...first.items, ...next.items], all.items.slice(0, 10));
  assert.equal(first.matching, all.items.length);
});

test('search finds text on more than one page', async () => {
  const r = await ok('sqcdp_search', { query: 'guide rail' });
  assert.ok(new Set(r.items.map((x) => x.page)).size > 1);
  assert.equal((await ok('sqcdp_search', { query: 'zzzz' })).matching, 0);
});

test('bad arguments are refused with a reason', async () => {
  assert.equal((await s.call('sqcdp_board', { section: 'weather' })).error, true);
  assert.match((await s.call('sqcdp_board', { section: 'cost', from: '2026-11-01' })).text, /only work with section "performance"/);
});

test('which file is read, and what is said when it cannot be', async () => {
  const d = tmp(), put = (name, text) => fs.writeFileSync(path.join(d, name), text), c = await connect(d);
  const board = (line) => ({ sqcdp_board_v1: { meta: { line, date: '2026-12-01' }, days: [] } });
  try {
    assert.match((await c.call('sqcdp_overview')).text, /No SQCDP backup file was found.*Back up everything/);
    put('sqcdp-backup-2026-12-01.json', backup(board('Newest')));
    put('sqcdp-backup-2026-11-01.json', backup(board('Old')));   // written later, but dated earlier
    put('notes.json', '{}');
    let r = (await c.call('sqcdp_overview')).data;
    assert.equal(r.pages.board.line, 'Newest');
    // The board's auto-save, on the same day as a backup made by hand: the one written last is read.
    put('sqcdp-backup-2026-12-01-auto.json', backup(board('Auto-saved')));
    fs.utimesSync(path.join(d, 'sqcdp-backup-2026-12-01-auto.json'), new Date(), new Date(Date.now() + 5000));
    assert.equal((await c.call('sqcdp_overview')).data.pages.board.line, 'Auto-saved');
    // A nearly empty board reports nothing recorded: not the example's figures, and not zeros.
    assert.equal(r.pages.board.oee_percent.latest, null); assert.equal(r.pages.board.days_since_last_accident, null); assert.equal(r.open_actions.open, 0);
    for (const section of Object.keys(view.BOARD)) assert.equal((await c.call('sqcdp_board', { section })).error, false, section);
    assert.match((await c.call('sqcdp_fmea')).text, /has no Process FMEA data/);
    put('sqcdp-backup-2026-12-02.json', '{"app":"sqcdp-ba');
    assert.match((await c.call('sqcdp_overview')).text, /damaged or only partly downloaded/);
    put('sqcdp-backup-2026-12-03.json', backup({}, { version: 2 }));
    assert.match((await c.call('sqcdp_overview')).text, /newer version/);
    put('sqcdp-backup-2026-12-04.json', backup({ ...board('Here'), sqcdp_fmea_v1: { rows: 1 } }, { saved: '2020-01-01T00:00:00Z' }));
    r = (await c.call('sqcdp_overview')).data;
    assert.deepEqual(r.pages_that_cannot_be_read, ['Process FMEA']); assert.match(r.backup.warning, /days old/);
    assert.match((await c.call('sqcdp_fmea')).text, /damaged/);
  } finally { await c.close(); }
});

test('a missing daily figure is not recorded, not zero, and photos are left out', async () => {
  const d = tmp(), c0 = structuredClone(DATA.sqcdp_board_v1);
  c0.days.at(-1).qual = ''; c0.kaizen.beforeImg = `data:image/png;base64,${'torque'.repeat(99)}`;
  const f = path.join(d, 'my board.json'); fs.writeFileSync(f, backup({ sqcdp_board_v1: c0 }));
  const c = await connect(f);
  try {
    const p = (await c.call('sqcdp_board', { section: 'performance' })).data;
    assert.equal(p.daily.at(-1).oee, null); assert.equal(p.oee_percent.days_recorded, 7);
    assert.doesNotMatch((await c.call('sqcdp_search', { query: 'torque' })).text, /base64/);
  } finally { await c.close(); }
});

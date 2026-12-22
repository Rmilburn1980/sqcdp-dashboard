# Management of Change register: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A new single-file page, `moc.html`. It is a working Management of Change register for one keeper. It works out each change's stage, blocks go-live until approvals and pre-start actions are done, and is linked into the tool guide, the demo and every tool page.

**Architecture:** One HTML file like `fmea.html`: its `<style>`, `<dialog>`, shared helpers and File and data menu are copied verbatim, then page code is added. State lives in `localStorage["sqcdp_moc_v1"]`. A change's stage and its "What's next" line are worked out from its fields by pure functions; nothing stores a stage. High-risk changes send a row to the FMEA through the existing `sqcdp_handoff_v1` queue.

**Tech Stack:** Plain HTML, CSS and ES5-style JS (as in the other pages), Playwright tests (`npm test`).

**Spec:** `docs/superpowers/specs/2026-12-21-moc-register-design.md`

## Global Constraints

- One file, no build step, no libraries, no network calls. Storage key `sqcdp_moc_v1`; unreadable data is kept as `sqcdp_moc_v1-unreadable-<time>`, as on the FMEA page.
- Every function named in `SHARED_FUNCTIONS` (tests/shared-code.spec.js) is copied **byte for byte** from `fmea.html`. Shared CSS rules and the `<dialog>` markup are identical too. Page-only CSS uses new selectors; only `.summary`, `.tile` and `.tile .val` may differ.
- The shared header (board first, portfolio hub second), 12px minimum text, 44px minimum targets, phone cards at ≤700px, no sideways page scroll at 390px, print styles, and reduced motion respected.
- Red (`status bad`) means **overdue only**. Risk is shown as bold text: "High", "Medium" or "Low".
- Copy style: plain British English, sentence case, no claims of compliance. The About section's Limits say the page supports the site's own MOC procedure and does not replace it.
- Tests run with the clock frozen at **2026-12-01T09:00:00Z**; the example data is dated around it (see Task 1).

## Data model (used by every task)

```
S = { version: 1,
  meta: { site: "Example plant", keeper: "Quality lead", nextId: 9,
          approvers: ["Production", "Quality", "Engineering/Maintenance", "Health and safety"] },
  changes: [C] }
C = { id: "MOC-006", title, desc, reason, type, area,
  kind: "permanent" | "temporary" | "emergency", end: "YYYY-MM-DD" (temporary only),
  raisedBy, raised: "YYYY-MM-DD", owner, wanted: "YYYY-MM-DD",
  impacts: { safety|quality|delivery|cost|people|environment|customer|compliance: { a: "" | "yes" | "no" | "unsure", note } },
  risk: "" | "H" | "M" | "L", customer: false, customerNote: "", fmeaSent: "",
  approvals: [{ role, name, decision: "" | "approved" | "conditions" | "rejected", conditions, date }],
  actions: [{ text, owner, due, pre: true|false, done: "" | "YYYY-MM-DD" }],
  check: { by, date }, live: "", withdrawn: "", withdrawnWhy: "",
  review: { due: "", worked: "" | "yes" | "partly" | "no", lessons: "", date: "" },
  reversed: "", madePermanent: "" (id of the linked change) }
```

TYPES: `["Process", "Equipment", "Material/supplier", "Product/design", "Software/controls", "People/organisation", "Facility"]`.
IMPACTS: the eight keys above, labelled "Safety", "Quality", "Delivery", "Cost", "People", "Environment", "Customer", "Compliance".

**Stage rules: `stageOf(c) -> string`**, checked in this order:
1. `withdrawn` → `"withdrawn"`
2. any approval `rejected` → `"rejected"`
3. `review.worked` set, and for temporary changes also `reversed` or `madePermanent` set → `"closed"`
4. `live` set → `"live"`
5. not every impact answered, or no `risk` → `"raised"`
6. `approvals` empty → `"assessed"`
7. any approval not approved (`approved` or `conditions`) → `"await"`
8. else → `"approved"`

STAGE labels: raised "Raised", assessed "Assessed", await "Awaiting approval", approved "Approved", live "Live", closed "Closed", rejected "Rejected", withdrawn "Withdrawn".

**`nextStep(c, today) -> { text: string, late: boolean, due: "YYYY-MM-DD" | "" }`** (dates in text are `fmtShort`, e.g. "18 Dec"):
- raised: "Assess the impact and risk"
- assessed: "Choose who must approve"
- await: "Waiting on " + roles not yet approved joined with ", " and " and " + " approval"
- approved: the first overdue pre-start action → `"<text>, overdue since <due>"`, late. Else, if any pre-start actions are open → `"<n> pre-start action(s) open; next: <text> by <due>"`. Else → "Ready for the pre-start check".
- live, checked in order:
  - emergency with approvals not all approved → "Approve after the fact by <live+7>" (late if past)
  - temporary, not reversed or made permanent, past `end` → "Past its end date (<end>): reverse it or make it permanent" (late)
  - an overdue open action → as for approved (late)
  - otherwise → "Close-out review due <review.due or live+30>" (late if past)
- closed: "Closed <review.date>: worked" / "partly worked" / "did not work"
- rejected: "Rejected by <role> on <date>"
- withdrawn: "Withdrawn <date>"

**`goLiveMissing(c) -> string[]`**: one line for each approval not given (skipped for emergency changes) and one for each open pre-start action ("<text> (overdue since <due>)" or "(due <due>)"). An empty list means the change can be marked Live.

## Review Focus

1. **A change with no actions and no approvals.** It must not show as Approved and must not be markable Live. Rule 6 makes it "assessed"; test in Task 2.
2. **A temporary change with no end date.** Stops the change from being raised as temporary ("Give the end date"). Test in Task 4.
3. **Withdrawing or rejecting a live emergency change.** Its stage must change and it must leave the Awaiting approval tile. Test in Task 3.
4. **A backup from an older version or another page** (missing `impacts` or `actions`). It is filled with defaults on load (`normalise(c)`), so it renders and is not refused. Test in Task 1.
5. **An action with no due date.** It is never overdue and is listed as "no date"; nextStep does not print "undefined". Test in Task 2.

---

### Task 1: Page shell, storage and example data

**Files:**
- Create: `moc.html`
- Modify: `tests/shared-code.spec.js:9` (add `'moc'` to PAGES)
- Modify: `tests/pages.spec.js:12-13` (`EDITABLE = ['board', ...TOOLS, 'moc']`; PAGES gains it through EDITABLE)

**Interfaces:**
- Produces: `KEY`, `S`, `example() -> state`, `normalise(c) -> C`, `load()`, `save()`, `render()` (calls `renderSummary`, `renderRegister`, which are stubs here), `commit()`, the File and data handlers (`#btnExport`, `#fileImport`, `#btnCsv`, `#btnPrint`, `#btnReset`), `TYPES`, `IMPACTS`, `STAGE`.

- [ ] **Step 1: Add `'moc'` to the two test lists and add this test to tests/pages.spec.js:**

```js
test.describe('moc.html', () => {
  test('fills in missing parts of an older backup instead of refusing it', async ({ page }) => {
    const errors = await open(page, 'moc');
    const old = { version: 1, meta: {}, changes: [{ id: 'MOC-001', title: 'Old change', kind: 'permanent' }] };
    await page.locator('#fileImport').setInputFiles({ name: 'old.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(old)) });
    await expect(page.locator('#reg')).toContainText('Old change');
    await expect(page.locator('#reg')).toContainText('Assess the impact and risk');
    expect(errors).toEqual([]);
  });
});
```

- [ ] **Step 2: Run `npx playwright test -g "moc" --trace off`.** Expected: FAIL (moc.html does not exist).
- [ ] **Step 3: Build the shell of `moc.html`.** Copy `fmea.html`'s head (title "Management of Change", with matching description and og tags), `<style>`, hub header, skip link, toolbar layout, File and data menu, `<dialog>` markup, the `#tip` div and the shared helpers. Toolbar buttons: `#btnAdd` "Raise a change" (primary), `#btnMeta` "Register details and approvers", `#btnUndo`. File menu labels: "Download the register (CSV)", "Print the register", "Print a blank change request" (`#btnBlank`). Import refusal text: "That file is not change register data exported from this page, so nothing was changed." Kicker "Change control · Example line". `example()` holds exactly these changes, at the test clock 2026-12-01:
  - MOC-001 "Remove the second visual check at packing": rejected by Quality, 2026-10-02
  - MOC-002 "Change the gauge supplier for final inspection": live 2026-09-15; review 2026-10-20, worked "yes"
  - MOC-003 "Move from 3 shifts to 2 long shifts on line 2": all impacts answered, risk M, no approvals
  - MOC-004 "PLC software update on the press line guarding": emergency, live 2026-11-27, Production approved, Health and safety blank
  - MOC-005 "Press 2 die change to the new tool design": risk H, 4 approvers with 2 approved
  - MOC-006 "New torque tool supplier for the assembly line": risk H, customer true (PPAP), all 4 approved plus Customer. Pre-start actions: "Train operators on all 3 shifts" (due 2026-11-25, open), "Add the new tools to the calibration plan" (due 2026-12-04, open), and two done
  - MOC-007 "Temporary manual torque check while the station 4 sensor is replaced": temporary, end 2026-11-28, live 2026-11-10
  - MOC-008 "Add a second label printer at packing": raised 2026-11-30, required fields only
- [ ] **Step 4: Run `npx playwright test -g "moc|shared" --trace off`.** Expected: the new test still fails only on the "What's next" text (Task 2). The load, fit, import refusal, blocked storage, dialog Cancel, shared helper, CSS and dialog-markup tests pass.
- [ ] **Step 5: Commit** "MOC register: page shell, storage and example data".

### Task 2: Stage, What's next and go-live rules

**Files:** Modify `moc.html` (a `/* ---------- stages ---------- */` block). Test: `tests/pages.spec.js` (inside `describe('moc.html')`).

**Interfaces:**
- Produces: `stageOf(c) -> string`, `nextStep(c, today: Date) -> {text, late, due}`, `goLiveMissing(c) -> string[]`, `addDays(isoStr, n) -> isoStr`, all exactly as in the Data model section.

- [ ] **Step 1: Write the failing test.** It checks the register's What's next cell for each example change (row located by its ID text):

```js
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
test('an action with no due date is never overdue', async ({ page }) => {
  await open(page, 'moc');
  // via the UI: open MOC-006, edit the overdue action's due date to empty, save
  // expect: row text 'Train operators on all 3 shifts' without 'overdue', no 'undefined' on the page
});
```

(Write the second test fully through the Actions edit form from Task 4. Until Task 4 exists, mark it `test.fixme` and remove the `fixme` in Task 4, Step 4.)

- [ ] **Step 2: Run** `npx playwright test -g "moc.html" --trace off`. Expected: FAIL (the cells are empty).
- [ ] **Step 3: Implement** `stageOf`, `nextStep`, `goLiveMissing` and `addDays`. `renderRegister` (minimal for now) writes the What's next cell as `statusEl("bad", text)` when `late`, and plain text otherwise.
- [ ] **Step 4: Run.** Expected: PASS; the Task 1 import test passes too.
- [ ] **Step 5: Commit** "MOC register: stage and what's next rules".

### Task 3: Summary tiles, register, filters and the group-by-stage view

**Files:** Modify `moc.html`. Test: `tests/pages.spec.js`.

**Interfaces:**
- Consumes: `stageOf`, `nextStep`.
- Produces: `renderSummary()`, `renderRegister()`, `VIEW` ("list" | "stage"), `FILTER = { tile: "" | "open" | "await" | "overdue" | "temp" | "closed", type: "", flagged: false }`, `csv() -> string`.

Tiles (name, value, sub): **Open changes** (stages raised to live), **Awaiting approval** (stage await, plus live emergency changes whose approvals are not all given), **Overdue** (`nextStep().late`), **Temporary ending soon** (temporary and live, not reversed or made permanent, `end` ≤ today+14), **Closed in 90 days** (`review.date` ≥ today−90). Each tile is a `<button class="tile" aria-pressed>` that sets `FILTER.tile`. An active tile filter shows "Showing: <tile name> · Show all" above the register. Register columns: ID, Change, Type, Kind, Risk, Stage, Owner, What's next, Open (button `aria-label="Open <id>: <title>"`). Default order is late first, then by `nextStep().due`, then by ID. Filters: Type select (`#fType`), "Only overdue" (`#fLate`), and the view toggle (`.viewtog` buttons List / Group by stage). Phones (≤700px) show `<ol class="moc-cards">` instead of the table. CSV columns: `ID,Change,Type,Kind,Risk,Stage,Owner,What's next,Raised,Live,Closed`. The file is `moc-register-<iso(today)>.csv`, and cells go through the same formula guard as the other pages' `csvCell`.

- [ ] **Step 1: Write the failing tests:**

```js
test('summary tiles count the example and filter the register', async ({ page }) => {
  await open(page, 'moc');
  const tile = (n) => page.locator('.summary .tile', { hasText: n });
  await expect(tile('Open changes').locator('.val')).toHaveText('6');
  await expect(tile('Awaiting approval').locator('.val')).toHaveText('2');
  await expect(tile('Overdue').locator('.val')).toHaveText('2');
  await expect(tile('Temporary ending soon').locator('.val')).toHaveText('1');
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
test('withdrawing a live emergency change takes it off Awaiting approval', async ({ page }) => { /* via Task 4's Withdraw; fixme until then */ });
```

and add `['moc', 'regTable', 'moc-register-2026-12-01.csv', "ID,Change,Type,Kind,Risk,Stage,Owner,What's next,Raised,Live,Closed", 'MOC-006,New torque tool supplier']` to the CSV `CASES` (give the CSV button `data-csv="regTable"`). Under the frozen clock the register is sorted late first, and MOC-006's due date (25 Nov) comes before MOC-007's (28 Nov).

- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** the tiles, register, filters, view toggle, phone cards and CSV.
- [ ] **Step 4: Run** `npx playwright test -g "moc|CSV" --trace off`, including the 390px fit test. Expected: PASS.
- [ ] **Step 5: Commit** "MOC register: summary tiles, register, filters and stage view".

### Task 4: Change detail, editing, raising, go-live and Undo

**Files:** Modify `moc.html`. Test: `tests/pages.spec.js`.

**Interfaces:**
- Consumes: `openDialog(title, body, onOK)`, `field`, `inp`, `commit`, `goLiveMissing`, `nextStep`.
- Produces: `openChange(id)` (a view dialog), `editSection(id, section)` with section `"raise" | "assess" | "approve" | "actions" | "close"`, `raiseChange()`, `markLive(id)`, `withdraw(id)`, `deleteChange(id)`.

The view dialog shows a "Next step:" line (`nextStep().text`, red when late), a step strip (Raise, Assess, Approve, Actions, Pre-start check, Close-out, each with a short status), then one section per stage with an Edit button. Pre-start section: when `goLiveMissing` is not empty, show "Can't go live yet. Still to do:" with the list and a disabled `Mark Live`. Otherwise show a "Checked by" field and an enabled `Mark Live`, which sets `check.{by,date}`, `live = today`, and `review.due = live+30` if empty. The Actions editor has quick-add buttons for "Update work instruction or SOP", "Train operators", "Update PFMEA and control plan", "Update drawing or BOM", "Update maintenance plan" and "Risk assessment". The Approve editor starts with the roles from `meta.approvers`, plus "Customer" when `customer` is ticked. Close-out on a temporary change has "Reversed on" and "Make permanent". Make permanent raises a new linked change (with a copied title and description, kind permanent, and `madePermanent` set on the old change). Raise form required fields: title, type, reason, owner, wanted date, and end date when kind is temporary ("Give the end date of the temporary change."). New IDs come from `meta.nextId`, zero-padded to 3 digits. `#btnMeta` opens Register details: site, keeper, and the approver roles list (one per line, at least one). Every edit goes through `commit()`, so Undo covers it.

- [ ] **Step 1: Write the failing tests:**

```js
test('a change cannot go live until approvals and pre-start actions are done', async ({ page }) => {
  await open(page, 'moc');
  await page.getByRole('button', { name: /^Open MOC-006/ }).click();
  const dlg = page.locator('dialog[open]');
  await expect(dlg).toContainText("Can't go live yet");
  await expect(dlg).toContainText('Train operators on all 3 shifts (overdue since 25 Nov)');
  await expect(dlg.getByRole('button', { name: 'Mark Live' })).toBeDisabled();
  // tick both open actions done in Actions > Edit, then:
  await expect(dlg.getByRole('button', { name: 'Mark Live' })).toBeEnabled();
});
test('raising a temporary change needs its end date; Undo removes the new change', async ({ page }) => {
  await open(page, 'moc');
  await page.locator('#btnAdd').click();
  // fill title, type, reason, owner, wanted; kind = temporary; OK → validity message 'Give the end date of the temporary change.'
  // fill end date; OK → register has 9 rows, new row 'MOC-009' with 'Assess the impact and risk'
  await page.locator('#btnUndo').click();
  await expect(page.locator('#regTable tbody tr')).toHaveCount(8);
});
```

Then remove `fixme` from the Task 2 no-due-date test and the Task 3 withdraw test, and write both out in full.

- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** `openChange`, the section editors, `raiseChange`, `markLive`, `withdraw` (with a reason) and `deleteChange` (behind confirm). Wire the register's Open buttons and `#btnAdd`.
- [ ] **Step 4: Run** `npx playwright test -g "moc" --trace off`. Expected: PASS, including the dialog Cancel test from Task 1.
- [ ] **Step 5: Commit** "MOC register: change detail, raising, go-live check and undo".

### Task 5: Send to the FMEA, Print this change, blank request form

**Files:** Modify `moc.html` and `fmea.html:873` (`FROM` gains `moc: "a change request"`). Test: `tests/pages.spec.js` (in `describe('sending rows to the FMEA')`).

**Interfaces:**
- Consumes: the `sqcdp_handoff_v1` item shape `{ id, from, source, sent, row: { step, func, mode, effect, cause, prev, det, action, owner, due } }`, which the FMEA reads (no `to`, so it goes to the FMEA).
- Produces: `sendToFmea(c)` (prefills step = area, mode = "Change: " + title, effect = the "yes" impact notes joined with "; ", action = the open PFMEA action's text if there is one, owner = c.owner), and sets `c.fmeaSent = today`; `printChange(id)`; `printBlank()`.

The "Send to the FMEA" button shows in the Assess section when risk is H, or safety or customer is "yes". It reads "Sent <date>" after sending. Print uses a `body.print-one` class that hides everything except `#printArea`, filled with the change record (or the blank form: every Raise field as a labelled empty line, plus "Received by the MOC keeper on ____"), then calls `window.print()` and clears it afterwards.

- [ ] **Step 1: Write the failing test.** Send MOC-005 to the FMEA, open fmea.html, expect the banner text `from a change request`, add it, and expect the worksheet to contain `Change: Press 2 die change to the new tool design`. Use `settle(page, 'sqcdp_handoff_v1')` before navigating. A second test: click `#btnBlank` with `window.print` stubbed, and expect `#printArea` to contain "Received by the MOC keeper".
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx playwright test -g "moc|FMEA" --trace off`. Expected: PASS.
- [ ] **Step 5: Commit** "MOC register: send to the FMEA and printable records".

### Task 6: Link it in: related tools, index, tool guide, demo, README

**Files:**
- Modify: `tests/pages.spec.js:11` (`TOOLS` gains `'moc'`, and EDITABLE goes back to `['board', ...TOOLS]`); demo leaf count 18 → 19 and the test title "nineteen"; the tool-guide test adds `await page.getByRole('button', { name: /^Make a change safely/ }).click(); await expect(answer.locator('a.btn')).toHaveAttribute('href', 'moc.html');`
- Modify: the Related tools `<ul>` in `board.html`, `fmea.html`, `fta.html`, `red-x.html`, `bowtie.html` and `dmaic.html` (add the `moc.html` item: "Management of Change: change control for a new machine, material, method, supplier or shift pattern, from request to close-out."). On `dmaic.html`, add "the Control phase's new method goes live through a change request".
- Modify: `moc.html` Related tools (board, FMEA, bowtie, DMAIC, FTA, Red X, tool guide).
- Modify: `index.html:4952` (add a "Management of Change" link after DMAIC).
- Modify: `tool-guide.html`: a Q1 option `data-a="change"` "Make a change safely" with the small text "A new machine, material, method, supplier or shift pattern, and nothing must be missed"; `DIRECT.change = 'moc'`; a `TOOLS.moc` entry (name "Management of Change", href `moc.html`, plus why, how and next); a glance card; and the chain item "Management of Change → Process FMEA: a high-risk change sends a row to be rated".
- Modify: `tool-demo.html`: `Q1` gains `['change', 'Make a change safely']`; `T.moc` is `['Management of Change', 'change', '', S + 'moc.html', why, works with]`; add a sketch `moc` (six stage boxes with the 5th red, labelled "blocked"); "eighteen" becomes "nineteen" in the meta description and the `#mh` heading. The 14 examples stay as they are.
- Modify: `README.md`: a "Management of Change" section after "Production board" with `docs/moc-screenshot.png`; tool-guide counts "18 answers. Ten point" become "19 answers. Eleven point", naming the MOC page; the demo's "all eighteen answers" becomes "all nineteen"; add moc to the list of pages with CSV buttons.
- Create: `docs/moc-screenshot.png` (1280px wide, deviceScaleFactor 2, the top of the page with the register).

- [ ] **Step 1: Update the tests as above.** Run `npx playwright test --trace off`. Expected: FAIL on the Related tools, index, tool-guide and demo tests.
- [ ] **Step 2: Make the page edits listed above.**
- [ ] **Step 3: Run the full suite** `npx playwright test --trace off`. Expected: all pass.
- [ ] **Step 4: Take the screenshot and check it by eye.** Write the README section, then run the local-links tests again.
- [ ] **Step 5: Commit** "Link the Management of Change register into the guide, demo and every tool page", then push.

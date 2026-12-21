# Management of Change (MOC) register: design

Date: 2026-12-21 · Status: approved 2026-12-21, with the five changes from the mockup review

## Intent and the why

A working change control register to take into a client business (small and
mid-sized manufacturers) and leave behind, like the board and the FMEA. It is
used every day by the site's MOC keeper (a quality, CI or engineering lead).
It is not a portfolio showcase. It succeeds when every change to a process,
machine, material, product, software or team is raised, assessed for risk,
approved, prepared and checked before it goes live, then closed out. Temporary
changes must be reversed on time.

## Goals

- One register for every change, with its stage and what is holding it up.
- Raise → Assess → Approve → Actions → Pre-start check → Live → Close-out,
  all on one detail view per change, each stage with a status.
- The page will not mark a change Live until every required approval is
  given and every pre-start action is done. It says which ones are missing.
- Overdue items surface first: actions past due, temporary changes past their
  end date, close-out reviews past due.
- A printable change record for audits, and the register as CSV.

## Non-goals

- No server, no logins, no several people editing at once (decided: one
  keeper). Others hand requests to the keeper on paper or by email.
- No electronic signatures. Approvals record name, decision and date as typed
  by the keeper.
- Not a document control system. It records which documents must be updated,
  not the documents themselves.

## Anti-goals

- A form so long the keeper stops using it. Only the title, type, reason,
  owner and requested date are required to raise a change.
- Letting a change look Live while approvals or pre-start actions are open.
- Claiming compliance. The page supports a site's own MOC procedure and does
  not replace it (same wording style as the other pages' Limits).

## Constraints (from the repo)

- A single HTML file, `moc.html`, with no build step and no libraries, saved in
  localStorage under `sqcdp_moc_v1`.
- It carries its own copies of the shared helpers, CSS, dialog, Undo (last 20
  changes), unreadable-data banner and File and data menu. It is added to
  `PAGES` in `tests/shared-code.spec.js` and `TOOLS` in `tests/pages.spec.js`
  so drift is caught.
- The shared header (board first, portfolio hub second), 12px minimum text,
  44px targets, phone cards instead of wide tables, print styles, and reduced
  motion respected.

## Approaches considered

1. **Register with a detail view, plus a "group by stage" toggle (picked).**
   This is the same pattern as the FMEA worksheet and the 8D tracker. It is
   familiar, prints well as an audit record and scales to long registers. The
   toggle gives a stage-by-stage view for the weekly MOC meeting.
2. Board of stage columns (kanban). Good on a meeting screen. It is weaker
   for audit printouts and long registers, and the columns stack on phones
   anyway.
3. A step-by-step wizard and a register. Friendly for occasional users, but
   slow for the keeper and awkward when editing later.

## Decided by the user

- Purpose: a working tool to take into a client business.
- Sharing: one keeper, browser storage, no server.
- Layout: register with a detail view and a group-by-stage toggle.

## Design

**Summary tiles:** open changes · awaiting approval · overdue (actions,
reviews, temporary changes past their end date) · temporary changes ending in
the next 14 days · closed in the last 90 days.

**Register:** columns are ID (MOC-001…), title, type, permanent, temporary or
emergency, risk, stage, owner, and **What's next**: one plain line per change
saying what it waits on and when, e.g. "Training on 3 shifts, overdue since
18 Dec" or "Waiting on Quality and H&S approval". It replaces separate next-due
and flags columns. Overdue text is red; risk is bold text with no red (red
means overdue only). **Clicking a summary tile filters the register** to the
changes behind it (shown as an active filter that can be cleared).
Filters cover stage, type and "only overdue or blocked". Sort by next due
(default), ID or risk. "Group by stage" lists the changes under a heading for
each stage, with counts. Phones show cards.

**Detail view (dialog, as on the other pages):** a "Next step" line under the
title (the same text as What's next), then a step strip showing each stage's
status, then one section per stage:
- *Raise:* title, description, reason, type (process, equipment,
  material/supplier, product/design, software/controls, people/organisation,
  facility), area/line, permanent/temporary (end date)/emergency (approved
  after the fact, with a review due within 7 days), raised by, owner,
  requested go-live date.
- *Assess:* impact checklist across safety, quality, delivery, cost, people,
  environment, customer and compliance (yes/no/unsure, with a note each), an
  overall risk of Low, Medium or High, and suggested approvers. High risk, or
  any "yes" on safety or customer, recommends an FMEA or bowtie review. "Send
  to the FMEA" adds a row through the existing `sqcdp_handoff_v1` queue, as
  the 8D D7 step does. Customer approval is a yes/no flag with a note (for
  example PPAP).
- *Approve:* required approver roles (from a list set in Register details;
  defaults are Production, Quality, Engineering/Maintenance, H&S, and
  Customer when flagged). Each has name, decision (approved, approved with
  conditions, rejected) and date. Any rejection moves the change to Rejected.
- *Actions:* description, owner, due date, status, and a "needed before go-live"
  tick. Typical items are offered as quick-add buttons: update work
  instruction or SOP, train operators, update PFMEA or control plan, update
  drawing or BOM, update maintenance plan, risk assessment.
- *Pre-start check:* a list made from the pre-start actions, plus checked by
  and date. "Mark Live" stays disabled until it passes, and says what is missing.
- *Close-out:* review due date (default 30 days after go-live), did it work
  (yes, partly, no), lessons, and for temporary changes the date reversed or
  made permanent (which raises a new linked change).

**Stages:** Raised → Assessed → Awaiting approval → Approved, actions open →
Live → Closed, plus Rejected and Withdrawn. Each change's stage is worked out
from its fields, not set by hand, apart from Withdraw. That keeps the "can't
go live" rule true.

**File and data:** save and load a backup (JSON), download the register (CSV),
print the register, "Print this change" from the detail view, **"Print a blank
change request"** (a paper form with the Raise fields, for people who hand
requests to the keeper), and replace
with the example. Undo works as on the other pages.

**Example data:** six or seven illustrative changes on the board's example
line, at every stage: new torque tool supplier, press die change, temporary
manual check while a sensor is replaced (one overdue), shift pattern change,
PLC software update, and one rejected.

## Integration

- Related tools panel on `moc.html`: FMEA, bowtie, DMAIC, board and tool guide.
  `moc.html` is also added to the Related tools panels of the board and each
  tool page.
- Tool guide: a new first-question answer, "Make a change safely" (a direct
  answer like OEE), pointing to `moc.html`. Also an "Every tool at a glance"
  entry, and the hand-offs added to "Tools that work together" (DMAIC Control
  and 8D D7 to MOC, MOC to FMEA). The demo's map of answers gains the new
  answer, and the counts in the README and the demo text go from 18 to 19.
- The README gets a section with a screenshot, `docs/moc-screenshot.png`.
- The new hand-off source name is added to the FMEA page's `FROM` map
  (`moc: "a change request"`).

## Changes agreed after the mockup review

1. One "What's next" line replaces the flags and next-due columns.
2. Red is kept for overdue only; risk is plain bold text.
3. Summary tiles filter the register.
4. A "Next step" line at the top of the detail view.
5. A printable blank change request form.

## My calls (approved with the design)

- Stage worked out from the fields rather than picked by hand.
- Emergency changes allowed, with approval after the fact and a 7-day review.
- Default approver roles and the 30-day close-out review.
- The tool guide gains a 19th answer (a new first-question option).
- Customer approval is a flag and a note, not a PPAP workflow.

## Left to the builder

The exact wording, tile styling within the shared CSS, the field order inside
each section, the example text, and the test cases (at least: blocked go-live,
emergency change, temporary change past its end date, FMEA hand-off, CSV
columns, phone cards, Undo, and refusal of an unreadable backup).

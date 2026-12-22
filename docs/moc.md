# Management of Change

[Open the page](https://rmilburn1980.github.io/sqcdp-dashboard/moc.html) · [Back to the README](../README.md)

[![Management of Change register with summary tiles for open, awaiting approval, overdue, temporary and recently closed changes, and a table of changes with their risk, stage and what happens next](moc-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/moc.html)

[`moc.html`](../moc.html) is a management of change (MOC) register for one site. A change to a process, machine, material, software or the organisation is raised, assessed for its impact and risk, approved by the people it affects, prepared for, put live and then reviewed to see whether it worked.

The register shows one row per change with its type, kind, risk, stage, owner and the one thing holding it up, and it can be grouped by stage. Summary tiles count the open changes, the changes awaiting approval (including a live change whose approvals are not all given), the overdue ones, the temporary changes ending in the next 14 days and those closed in the last 90 days; red marks only what is overdue.

The register can be filtered by stage and type or to only the overdue or blocked changes, and sorted by next due, ID or risk; a printed register says which filters were on.

The kind of a change cannot be changed once it is live, and a change cannot be closed while an approval or an action is still open, or a temporary change made permanent while an approval or a pre-start action is; a closed change that later has one missing, such as an approver added after closing or a change loaded from a backup, is shown in red with what is missing.

Opening a change shows its stages in order: the request, an impact question for each of safety, quality, delivery, cost, people, environment, customer and compliance, a risk rating (High, Medium or Low), the approvals, pre-start actions, a go-live check, and a close-out review. The go-live check lists every approval not yet given and every open pre-start action, and the change can only be marked Live once the list is empty. A change marked as needing customer approval needs that approval too.

Changing the risk, an impact answer, the description, the kind or the end date after an approval asks first, then clears the approvals so they are given again. A live change that is rejected stays Live, in red, until the date it was reversed is recorded, and a live change can only be withdrawn with that date.

A temporary change has an end date and must be reversed or made permanent, and it stays open until the permanent change is live; an emergency change goes live first and is approved after the fact, within 7 days.

A change can also arrive from an 8D or an AI initiative on the board. The page offers to add it as Raised, with nothing assessed or approved, and the change says where it came from. A link ending in a change's number, such as `moc.html#MOC-009`, opens that change.

A change rated High risk, or with a safety or customer impact, can be sent to the process FMEA, where its row waits to be added and rated.

The page prints one change, a blank change request form, or the whole register, and exports the register as CSV. Data is saved in the browser; the File and data menu saves a backup as JSON, loads one, or replaces the register with the example, and Undo steps back through the last changes.

One person keeps the register, and it is saved only in the browser, with no sign-in, no shared access and no change history. It supports a site's own MOC procedure and does not replace it: keep the controlled records in your quality system and follow its approval rules. The changes it opens with match the example line on the board, and the names, dates and ratings are illustrative.

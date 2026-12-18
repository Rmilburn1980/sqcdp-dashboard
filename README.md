# SQCDP Interview Evidence Dashboard

[![SQCDP interview evidence dashboard scorecard: my overall rating, a pillar balance radar and a card for each pillar](docs/screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/)

[Try it live](https://rmilburn1980.github.io/sqcdp-dashboard/) · [Production board](https://rmilburn1980.github.io/sqcdp-dashboard/board.html) · [Portfolio hub](https://rmilburn1980.github.io/)

Live: https://rmilburn1980.github.io/sqcdp-dashboard/

Interview evidence organised on the SQCDP framework: Safety, Quality, Cost, Delivery and People. Each pillar has headline figures, a short narrative of what I did, and the actions still open. A scorecard radar compares the pillars.

A "Responsible AI and data" section maps the page to the 4D AI Fluency framework (Delegation, Description, Discernment and Diligence). The page makes no AI calls; the mapping shows the data habits that framework asks for.

[![Responsible AI and data section: a table mapping Delegation, Description, Discernment and Diligence to where the dashboard shows each one](docs/4d-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/#rm-4d-h)

At the foot of the page, a "Problem-solving and risk tools" list links to the process FMEA, fault tree analysis, Red X search, bowtie and DMAIC project pages in this repository, and to a "Which tool should I use?" guide.

## Which tool should I use?

[`tool-guide.html`](tool-guide.html) helps pick the right problem-solving tool for the problem. Two quick questions (what you need to do, then what the problem is like) point to one page: the board's OEE loss tree, Pareto, fishbone and 5 Whys, or 8D tracker, or the Red X, DMAIC, FMEA, fault tree or bowtie page. Each answer says why that tool fits, how to start and what it works well with. Below the questions, "Tools that work together" lists the hand-offs between pages (the OEE loss tree to the Pareto and a fishbone, Pareto to fishbone and 5 Whys, 8D step D7 to the FMEA, Red X to the FMEA and DMAIC, FMEA causes to the fault tree), and "Every tool at a glance" gives each tool with when to use it, which also works without JavaScript and in print. It is linked from the Related tools panel of the board and every tool page. The page saves no data.

It is a single HTML page with no build step and no server. Data stays in your browser.

The board and every tool page share the same working parts. Undo (or Ctrl+Z) steps back through the last 20 changes made since the page was opened, including an import or a reset to the example. A file that a page cannot show is refused without saving anything, and data saved in the browser that cannot be shown is kept aside while the example opens instead. Each results table on the tool pages (the fault tree's cut sets and basic events, the bowtie barrier register, the DMAIC control plan and the Red X paired comparisons) has a CSV button that downloads it as shown, for a spreadsheet; the FMEA exports its whole worksheet as CSV.

## About the figures

The figures in this project are my own. They come from my CV, an export of the SafetyQube incident log (April 2025 to March 2026) and my line performance tracker (August 2023 to July 2025). Where a figure rests on my own records and has not been independently checked, the page says so. Person-level skills detail is illustrative and names are anonymised. Nothing here is a statement that any process, site or person is safe or compliant.

Part of my portfolio: https://rmilburn1980.github.io/

## Production board

[![SQCDP production board with status summary, safety cross, monthly accidents and near misses, trend charts and the OEE loss tree](docs/board-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/board.html)

[`board.html`](board.html) is a daily SQCDP production board for a line: a status summary for Safety, Quality, Cost, Delivery and People, then a safety cross, first pass yield, cost against budget, throughput, on-time delivery, OEE (availability × performance × quality), an OEE loss tree, a downtime Pareto, a skill matrix, suggestions and a kaizen before-and-after. The panels follow the same order, S to P, and each tile in the status summary links to its panels. A tile leads with the figure that sets its status: Delivery shows on-time delivery, throughput or OEE, whichever is furthest from its target. A problem-solving panel takes each problem through a fishbone (possible causes under People, Machine, Method, Material, Measurement and Environment, with the likely ones marked) and the 5 Whys to a root cause and a countermeasure with an owner and due date. An 8D tracker takes bigger problems, such as customer complaints, through the eight disciplines (D1 to D8), each step with a status, owner, due date and notes; its D4 root-cause step links to a fishbone and 5 Whys record, and its D7 step can send a row to the process FMEA, pre-filled with the root cause and the corrective action. Every panel has an Edit button; the safety cross days and skill levels change when you select them. The safety cross can also be filled from an incident system's CSV export, such as SafetyQube's list of incidents: Edit on the safety cross, then Import incident export (CSV). You choose the month, and which departments count on the cross and which on the monthly trend (for example, only the line's own department on the trend); the choices are remembered for the next import; each day is marked with its most serious event (an accident as an incident, a hazard or near miss as a near miss), and the date of the last accident before that month is filled in. The same import fills an "Accidents and near misses by month" panel: bar charts of each month's accidents and near misses (months with none show as 0), with the last 12 months' totals and the last 3 months' accidents against the 3 before. At the top of the panel, a days since last accident counter counts to the board date from the most recent accident the board knows of (accident dates from the export, incidents on the cross, or the date of the last incident before the cross's month), with that date and the longest run without one; it warns when the records end before the board date or the monthly figures show a later accident. The cross's days since last recordable incident uses the same count, with the record (the longest run between known accidents) and how many days are left to beat it, and the near miss record: the most near misses reported in a month, against this month's count. The Safety summary counts this month's incidents and near misses as events, from the incident export or the monthly figures, and says days when it only has the days marked on the cross. It also shows small bars of the last 12 months' near misses, with the target line, and of safety observations where they are recorded, each with the latest month and the average. The month with the most near misses reported is marked on the near miss chart and named beside it as the near miss record. The longest run of months in a row without an accident is shaded on the accident chart and named beside it, with the current run. The panel's side column shows days since the last accident, the last 12 months' totals and the targets met; the records, the longest runs and the last 3 months against the 3 before are under "More safety records", which opens when the board is printed. Targets set in Board details and targets are drawn as dashed lines, with how many of the last 12 months met each: accidents at most so many a month (0 allowed), near misses reported at least so many a month, and safety observations at least so many a month (shown on the Safety summary's observation bars and as months met in the panel). Safety observations are counted too, beside the charts and in the data table, where the export or the monthly figures record them; an export with no observation type leaves them as not recorded rather than 0. Its Edit button lets you type or correct the monthly figures by hand, or import a monthly sheet from Excel or CSV, such as the data behind a chart: a column of months with counts beside it. You choose whether each column counts accidents, near misses or safety observations (a heading, or a file name with "near miss" or "hazard" in it, sets the starting choice), so an accident chart and a near miss chart can be imported one after the other; months the sheet does not cover are kept, and a figure it does not have is shown as a dash, not recorded, rather than 0. Only the dates, event types and departments are read from the file; names are not kept. Data is saved in your browser and can be exported and imported as JSON. The data it opens with is illustrative.

The OEE loss tree splits the gap behind the OEE score into the six big losses: equipment failure and set-up under availability, idling and minor stops and reduced speed under performance, process defects and start-up yield under quality. Each row of the breakdown log has its minutes, how many times it stopped the line, and which loss it is, and the tree adds them up beside each factor's average for the period; rows saved before the loss field existed are placed by their reason's wording, and any that cannot be placed are named. The breakdown Pareto ranks by minutes or by stops, so many short stops show even when one long failure has the most minutes. Below the tree, "From score to action" takes the team through five steps: verify the measurement boundary, split the score, rank the losses, observe at the work, and remove the mechanism, with a countermeasure direction for the top loss and a button that starts a fishbone and 5 Whys for it.

[![OEE loss tree: availability, performance and quality each split into two big losses, with minutes and stops, and five steps from score to action](docs/loss-tree-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/board.html#loss)

[![Problem-solving panel with a fishbone diagram and 5 Whys chain, and an 8D tracker with eight step tiles](docs/board-problem-solving-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/board.html#rca)

The Related tools panel at the foot of the board links each panel to a fuller tool in the portfolio, and to the problem-solving and risk pages in this repository: the process FMEA, fault tree analysis, Red X search, DMAIC project and bowtie.

[![Related tools panel linking the board to the management operating system, the incident log, SPC, OEE, daily management, skills and kaizen tools, and the FMEA, fault tree, Red X, DMAIC and bowtie pages](docs/board-related-tools-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/board.html#h-related)

### Prototype and route to a site rollout

The board is a working single-user prototype. It shows how the SQCDP status rules, the safety cross, the skill matrix and the trend charts fit together, and it is usable as it stands for one line run from one browser. These are its limits and the steps that would take it to a site rollout.

**Limits now:** data is kept in one browser and entered by hand, it covers one line, and there is no sign-in or change history. The safety cross is a visual aid, not an incident record.

**Route to a site rollout:**

1. **Shared data.** Move storage to SharePoint or a small database so every screen shows the same board and nothing is lost when a browser is cleared.
2. **Feeds from existing systems.** Pull output, OEE and downtime from MES or ERP, and cost from finance, so nobody retypes figures that already exist. Each feed has a named owner who checks automated figures before they reach the board. Any tool that reads or summarises the figures, AI included, supports the meeting but does not make safety decisions or sign anything off. This is [Diligence in the 4D framework](https://rmilburn1980.github.io/sqcdp-dashboard/#rm-4d-h).
3. **Several lines and a site roll-up.** One board per line feeding an area and site view, to support tiered daily meetings.
4. **Sign-in and audit trail.** Record who changed what and when, and link the safety cross to the site's incident reporting system rather than replacing it.
5. **Data protection.** Keep skill matrix names and kaizen photos on company-controlled storage under the site's data protection rules.

**AI and data governance:** these apply once feeds or AI tools reach the board. They put Diligence from the [4D framework](https://rmilburn1980.github.io/sqcdp-dashboard/#rm-4d-h) into the design.

- **People make the decisions.** AI or automated tools may fetch, check or summarise figures, but status calls, safety decisions and sign-off stay with named people (step 2).
- **Automated figures are marked.** The board shows which figures came from a feed or tool and when, so the meeting knows what it is looking at.
- **Assessed before use.** Any AI tool goes through the site's risk assessment and change control before it touches the board, with its limits written down.
- **Included in investigations.** If an automated figure or an AI output plays a part in an incident, the investigation covers it like any other cause.
- **Trained to challenge.** Team leaders are shown how to question an automated figure and how to report one that looks wrong.

The same summary is on the page itself, under "About this board".

## Process FMEA

[![Process FMEA with summary tiles, a chart of the highest RPNs against the action threshold, and the worksheet with each row's RPN and Action Priority](docs/fmea-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/fmea.html)

[`fmea.html`](fmea.html) is a process FMEA (failure mode and effects analysis) worksheet for the same example line. Each row is a process step, how it could fail, the effect and the cause, with the current prevention and detection controls. Severity, occurrence and detection are rated 1 to 10 from a plain-language guide, and the RPN (S × O × D) is worked out. Rows at or above the action threshold (100 by default), and any with a severity of 9 or 10, are flagged for action. Each action has an owner, due date and status, and the row is re-rated once the action is done. The page sorts and filters the worksheet, charts the highest risks, and exports JSON or CSV. Every row also shows its Action Priority (High, Medium or Low) from the PFMEA table in the AIAG and VDA FMEA Handbook (2019), which ranks severity first, then occurrence, then detection, instead of multiplying them. The FMEA details dialog switches between flagging rows by the RPN threshold and severity rule, or by Action Priority High, with Medium rows marked for review. Rows can also arrive from other pages: step D7 of an 8D on the board and the strongest clue of a Red X search each send a row, which waits in the browser until the FMEA page offers to add it to the worksheet, unrated, for the team to rate. Each such row shows where it was sent from, in the worksheet and the CSV. In the other direction, a row's cause can be sent to the fault tree from its Edit dialog, where it is added as a basic event, with no probability until the team enters one. An open action counts as overdue once today is past its due date. The example data is illustrative and matches the board's examples.

The Related tools panel at the foot of the page links the FMEA to the board, where step D7 of an 8D updates it, and to the other problem-solving and risk pages: fault tree analysis, DMAIC project, bowtie and Red X search. It also links to the portfolio's SPC control chart, as evidence for an occurrence rating, and to the incident and near-miss log.

[![Related tools panel linking the FMEA to the SQCDP production board, fault tree analysis, DMAIC project, bowtie, Red X search, the SPC control chart and the incident and near-miss log](docs/fmea-related-tools-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/fmea.html#h-related)

## Fault tree analysis

[![Fault tree analysis with summary tiles and a tree of AND, OR and 2-out-of-3 voting gates from the top event down to basic events, three of them in a common-cause group](docs/fta-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/fta.html)

[`fta.html`](fta.html) is a fault tree analysis. It starts from one outcome to prevent, the top event, and breaks it down through AND and OR gates to basic events, each with a probability and a note of where the figure comes from. The page draws the tree, works out the minimal cut sets (the smallest combinations of basic events that cause the top event), flags single-point failures, and gives the top event probability, worked out exactly from the cut sets on the assumption that the basic events are independent, for trees of any number of basic events unless the cut sets overlap too much to finish in the browser (then it shows an upper bound and says so). A basic event's probability can be entered directly or worked out from a constant failure rate per hour and an exposure time, as 1 − e^(−rate × time). It also shows each basic event's share of the risk. A voting gate covers k-out-of-n logic, such as two of three sensors failing in a two-out-of-three trip. A common-cause group puts identical parts under the beta-factor model: they share one common-cause failure, beta times the highest member probability, and each keeps the rest as an independent failure. In the example, the three pressure transducers' common-cause failure (1 × 10⁻³) outweighs all three independent pairs together (2.4 × 10⁻⁴). Select any event in the tree, or in the List view that phones open on, to edit it, add inputs under it or delete it; Undo takes a deletion back. Data is saved in the browser, and the File and data menu saves and loads a JSON backup, saving yours first before anything replaces it. The example follows the FMEA's under-pressed bearing, and its probabilities are illustrative. It is a prototype for learning and discussion, not a safety case.

The Related tools panel at the foot of the page links the fault tree to the process FMEA, which rates each failure mode on its own, and to the board, the bowtie, Red X search and the DMAIC project, where a fault tree fits in Analyse. It also links to the portfolio's SPC control chart, as evidence for a basic event's probability.

[![Related tools panel linking the fault tree to the process FMEA, the SQCDP production board, bowtie, Red X search, DMAIC project and the SPC control chart](docs/fta-related-tools-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/fta.html#h-related)

## Red X search

[![Red X search with summary tiles, the Green Y and an Isoplot of 30 bearings measured twice, followed by a multi-vari chart, the families of variation, paired comparisons with end counts and a B vs C check](docs/red-x-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/red-x.html)

[`red-x.html`](red-x.html) works through a Red X style search for the main cause of a quality problem, in the way of the Shainin System. It starts by defining the Green Y, the output to fix, with its target and limits. An Isoplot then checks the measurement can be trusted: each part is measured twice, the readings are plotted against each other, and the spread along the 45° line (the parts, ΔP) should be at least 6 times the spread across it (the measurement, ΔM). A multi-vari chart of consecutive parts taken at several times splits the variation into within part, part to part and time to time, and shows which family is largest. Paired comparisons then rank candidate causes measured on good and bad parts with Tukey's end-count test (6 gives 90% confidence, 7 gives 95%, 10 gives 99% and 13 gives 99.9%). Finally, a B vs C test checks the fix: if every part made the new way beats every part made the current way, the confidence is 1 minus 1 over the number of possible rankings. Send to the FMEA then passes the strongest clue to the process FMEA as a new row, with the confirmed fix as the action. Every section can be edited, and data is saved in the browser with JSON export and import. The example follows the under-pressed bearing from the FMEA and fault tree, and its readings are illustrative. Red X® and the Shainin System™ are trademarks of Shainin LLC; this page is an independent learning tool and is not made, approved or endorsed by them.

The strongest clue can be sent to the process FMEA as a cause, and to the DMAIC page as checklist items: the Red X for Analyse and, once B vs C confirms the fix, the B vs C result for Improve. Each waits in the browser until the other page offers to add it.

[![Isoplot of 30 bearings measured twice: the points sit in a narrow band along the 45° line, ΔP 0.148 mm against ΔM 0.013 mm, a ratio of 11.0, so the measurement can be trusted for the search](docs/red-x-isoplot-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/red-x.html#h-iso)

The Related tools panel at the foot of the page links the search to the process FMEA, where a confirmed Red X belongs in the causes and controls, and to the DMAIC project, where a Red X search fits in Analyse and the B vs C test in Improve. It also links to the board, fault tree analysis, the bowtie and the portfolio's SPC control chart, for keeping watch on the Green Y once the fix is in.

[![Related tools panel linking the Red X search to the SQCDP production board, process FMEA, fault tree analysis, DMAIC project, bowtie and the SPC control chart](docs/red-x-related-tools-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/red-x.html#h-related)

## Bowtie

[![Bowtie with summary tiles and a diagram of threats, prevention barriers, the top event, mitigation barriers and consequences](docs/bowtie-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/bowtie.html)

[`bowtie.html`](bowtie.html) is a bowtie for one serious event. The hazard and the top event, the moment control is lost, sit in the middle. Threats on the left lead to the top event through prevention barriers, and consequences on the right follow it through mitigation barriers. Each barrier has a type, an owner, a last-check date and a status (effective, degraded, or failed or not in place). Escalation factors, the conditions that could defeat a barrier, have controls of their own. The page flags any path with fewer effective barriers than the minimum (2 by default), any path that only reaches it by counting degraded barriers or relies on human action alone, and any escalation factor with no effective control. Select any box in the diagram to see its details and edit it; a path table and a barrier register give the same information in text. Each consequence is also rated for severity and likelihood on 1 to 5 scales, before any barrier and as the barriers stand today, and placed on a 5×5 risk matrix: Low 1 to 4, Medium 5 to 9, High 10 to 16 and Very high 20 to 25. A residual risk of High or above is flagged, and so is a rating that relies on a mitigation barrier that is degraded or failed. Data is saved in the browser and can be exported and imported as JSON. The example is the bearing press at station 20 from the other pages; it is illustrative and is not a machinery risk assessment.

[![Risk matrix for the three consequences: crush injury falls from High 16 before barriers to Medium 6 today, tooling damage from Medium 8 to Medium 6 with one barrier not fully effective, and a line stop from Medium 8 to Low 4](docs/bowtie-risk-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/bowtie.html#h-risk)

The Related tools panel at the foot of the page links the bowtie to the board, whose safety cross records the near misses and injuries a weak path lets through, and to fault tree analysis, which puts numbers on the left-hand side. It also links to the process FMEA, which rates every failure mode rather than one serious event, to Red X search, and to the DMAIC project, where a bowtie checks the barriers in Improve and Control.

[![Related tools panel linking the bowtie to the SQCDP production board, fault tree analysis, process FMEA, Red X search and DMAIC project](docs/bowtie-related-tools-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/bowtie.html#h-related)

## DMAIC project

[![DMAIC project with summary tiles, the five phases and their tollgates, and the Control phase checklist](docs/dmaic-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/dmaic.html)

[`dmaic.html`](dmaic.html) tracks an improvement project through the five DMAIC phases: Define, Measure, Analyse, Improve and Control. Each phase has an editable checklist of the usual deliverables, linked to the tools on this site that fit each step, and a tollgate status, date and notes. The page holds the project charter, a run chart of the CTQ measure before and after the change with the mean of each period, and a control plan for holding the gain. Welch's t-test compares the baseline with the results after the change and gives a p-value and a 95% confidence interval for the change in the mean. The page notes that the test assumes independent results, which weekly process data often are not. Data is saved in the browser and can be exported and imported as JSON. The example follows the under-pressed bearing from the other pages, and its figures are illustrative.

A capability card checks whether the process can meet its specification. For a measured characteristic, entered as subgroups before and after the change, it works out Cp and Cpk from the spread within subgroups (average range over d2), Pp and Ppk from the overall spread, and the expected parts per million out of specification, and compares Cpk with a target (1.33 by default). An Anderson-Darling test checks whether the measurements look normal, as the Cpk and parts-per-million figures assume, and the card warns when the measurements after the change do not (p below 0.05). Alongside, it records the gauge R&R result for the measurement and applies the AIAG MSA guidelines: up to 10% of tolerance acceptable, 10 to 30% depending on the use, over 30% not acceptable, and at least 5 distinct categories. In the example, the bearing press depth goes from Cpk 1.00 to 1.53.

[![Capability and measurement system card: Cp, Cpk, Pp and Ppk for bearing press depth before and after the change, an Anderson-Darling normality check, normal curves against the specification limits, and the gauge R&R result](docs/dmaic-capability-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/dmaic.html#h-cap)

The Related tools panel at the foot of the page links the project to the tools for each phase: the board, where the problem shows up first; Red X search, to find the main cause in Analyse and confirm the fix with B vs C in Improve; fault tree analysis, in Analyse, for a serious failure with more than one route; the process FMEA, to assess the risk of the change and update the controls in Improve and Control; the bowtie, in Improve and Control, for the barriers around a safety hazard; and the portfolio's SPC control chart, to keep watch on the process once the gain is made.

[![Related tools panel linking the DMAIC project to the SQCDP production board, Red X search, fault tree analysis, process FMEA, bowtie and the SPC control chart](docs/dmaic-related-tools-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/dmaic.html#h-related)

## Tests

The pages need no build step, but the repository has browser tests that run on every pull request. They open each page in headless Chromium and check that it loads without errors, fits a 390px phone screen without scrolling sideways, rejects a bad import without touching saved data, still loads when the browser blocks storage, and keeps its links and Related tools panel complete. They also check that each tool page still shows its example's headline figures, so a change to a calculation is noticed. Because each page is a single file with its own copy of the shared helpers, styles and dialog, a further check fails when one copy drifts from the others, so a fix made on one page is made on all of them.

To run them locally (Node.js 18 or later):

```
npm ci
npx playwright install chromium
npm test
```

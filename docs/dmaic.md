# DMAIC project

[Open the page](https://rmilburn1980.github.io/sqcdp-dashboard/dmaic.html) · [Back to the README](../README.md)

[![DMAIC project with summary tiles, the five phases and their tollgates, and the Control phase checklist](dmaic-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/dmaic.html)

[`dmaic.html`](../dmaic.html) tracks an improvement project through the five DMAIC phases: Define, Measure, Analyse, Improve and Control. Each phase has an editable checklist of the usual deliverables, linked to the tools on this site that fit each step, and a tollgate status, date and notes.

The page holds the project charter, a run chart of the CTQ measure before and after the change with the mean of each period, and a control plan for holding the gain. Welch's t-test compares the baseline with the results after the change and gives a p-value and a 95% confidence interval for the change in the mean. The page notes that the test assumes independent results, which weekly process data often are not.

Data is saved in the browser; the File and data menu saves a backup as JSON, loads one, prints, or replaces the project with the example, saving a backup first. Deleting a control plan row happens at once, with Undo.

On a phone the tollgates stack as one list, the control plan rows become cards and the statistics tables fit the screen.

The example follows the under-pressed bearing from the other pages, and its figures are illustrative.

A capability card checks whether the process can meet its specification. For a measured characteristic, entered as subgroups before and after the change, it works out Cp and Cpk from the spread within subgroups (average range over d2), Pp and Ppk from the overall spread, and the expected parts per million out of specification, and compares Cpk with a target (1.33 by default).

An Anderson-Darling test checks whether the measurements look normal, as the Cpk and parts-per-million figures assume, and the card warns when the measurements after the change do not (p below 0.05).

Alongside, it records the gauge R&R result for the measurement and applies the AIAG MSA guidelines: up to 10% of tolerance acceptable, 10 to 30% depending on the use, over 30% not acceptable, and at least 5 distinct categories. In the example, the bearing press depth goes from Cpk 1.00 to 1.53.

[![Capability and measurement system card: Cp, Cpk, Pp and Ppk for bearing press depth before and after the change, an Anderson-Darling normality check, normal curves against the specification limits, and the gauge R&R result](dmaic-capability-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/dmaic.html#h-cap)

The Related tools panel at the foot of the page links the project to the tools for each phase: the board, where the problem shows up first; Red X search, to find the main cause in Analyse and confirm the fix with B vs C in Improve; fault tree analysis, in Analyse, for a serious failure with more than one route; the process FMEA, to assess the risk of the change and update the controls in Improve and Control; the bowtie, in Improve and Control, for the barriers around a safety hazard; and the portfolio's SPC control chart, to keep watch on the process once the gain is made.

[![Related tools panel linking the DMAIC project to the SQCDP production board, Red X search, fault tree analysis, process FMEA, bowtie and the SPC control chart](dmaic-related-tools-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/dmaic.html#h-related)

**Raise a change:** the control plan has a button that sends a change request to [Management of Change](moc.md) in the same browser, filled in from the charter and the Improve notes.

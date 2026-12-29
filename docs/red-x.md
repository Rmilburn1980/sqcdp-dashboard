# Red X search

[Open the page](https://rmilburn1980.github.io/sqcdp-dashboard/red-x.html) · [Back to the README](../README.md)

[![Red X search with summary tiles, the Green Y and an Isoplot of 30 bearings measured twice, followed by a multi-vari chart, the families of variation, paired comparisons with end counts and a B vs C check](red-x-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/red-x.html)

[`red-x.html`](../red-x.html) works through a Red X style search for the main cause of a quality problem, in the way of the Shainin System. It starts by defining the Green Y, the output to fix, with its target and limits.

An Isoplot then checks the measurement can be trusted: each part is measured twice, the readings are plotted against each other, and the spread along the 45° line (the parts, ΔP) should be at least 6 times the spread across it (the measurement, ΔM).

A multi-vari chart of consecutive parts taken at several times splits the variation into within part, part to part and time to time, and shows which family is largest.

Paired comparisons then rank candidate causes measured on good and bad parts with Tukey's end-count test (6 gives 90% confidence, 7 gives 95%, 10 gives 99% and 13 gives 99.9%).

Finally, a B vs C test checks the fix: if every part made the new way beats every part made the current way, the confidence is 1 minus 1 over the number of possible rankings. Send to the FMEA then passes the strongest clue to the process FMEA as a new row, with the confirmed fix as the action.

Every section can be edited, and data is saved in the browser; the File and data menu saves and loads a JSON backup, saving yours first before anything replaces it. On phones each paired comparison is a card with its end count and confidence, the clues first.

Readings can be typed with a decimal comma when there is a space between them, as in 35,01 35,02. A comma alone between whole numbers separates two readings.

The example follows the under-pressed bearing from the FMEA and fault tree, and its readings are illustrative.

Red X® and the Shainin System™ are trademarks of Shainin LLC; this page is an independent learning tool and is not made, approved or endorsed by them.

The strongest clue can be sent to the process FMEA as a cause, and to the DMAIC page as checklist items: the Red X for Analyse and, once B vs C confirms the fix, the B vs C result for Improve. Each waits in the browser until the other page offers to add it.

[![Isoplot of 30 bearings measured twice: the points sit in a narrow band along the 45° line, ΔP 0.148 mm against ΔM 0.013 mm, a ratio of 11.0, so the measurement can be trusted for the search](red-x-isoplot-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/red-x.html#h-iso)

The Related tools panel at the foot of the page links the search to the process FMEA, where a confirmed Red X belongs in the causes and controls, and to the DMAIC project, where a Red X search fits in Analyse and the B vs C test in Improve. It also links to the board, fault tree analysis, the bowtie and the portfolio's SPC control chart, for keeping watch on the Green Y once the fix is in.

[![Related tools panel linking the Red X search to the SQCDP production board, process FMEA, fault tree analysis, DMAIC project, bowtie and the SPC control chart](red-x-related-tools-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/red-x.html#h-related)

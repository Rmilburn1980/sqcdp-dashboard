# Fault tree analysis

[Open the page](https://rmilburn1980.github.io/sqcdp-dashboard/fta.html) · [Back to the README](../README.md)

[![Fault tree analysis with summary tiles and a tree of AND, OR and 2-out-of-3 voting gates from the top event down to basic events, three of them in a common-cause group](fta-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/fta.html)

[`fta.html`](../fta.html) is a fault tree analysis. It starts from one outcome to prevent, the top event, and breaks it down through AND and OR gates to basic events, each with a probability and a note of where the figure comes from.

The page draws the tree, works out the minimal cut sets (the smallest combinations of basic events that cause the top event), flags single-point failures, and gives the top event probability, worked out exactly from the cut sets on the assumption that the basic events are independent, for trees of any number of basic events unless the cut sets overlap too much to finish in the browser (then it shows an upper bound and says so).

A basic event's probability can be entered directly or worked out from a constant failure rate per hour and an exposure time, as 1 − e^(−rate × time). Decimals can be typed with a point or a comma, so 0.05 and 0,05 are the same. It also shows each basic event's share of the risk.

A voting gate covers k-out-of-n logic, such as two of three sensors failing in a two-out-of-three trip. A common-cause group puts identical parts under the beta-factor model: they share one common-cause failure, beta times the highest member probability, and each keeps the rest as an independent failure. In the example, the three pressure transducers' common-cause failure (1 × 10⁻³) outweighs all three independent pairs together (2.4 × 10⁻⁴).

Select any event in the tree, or in the List view that phones open on, to edit it, add inputs under it or delete it; Undo takes a deletion back.

Data is saved in the browser, and the File and data menu saves and loads a JSON backup, saving yours first before anything replaces it.

The example follows the FMEA's under-pressed bearing, and its probabilities are illustrative. It is a prototype for learning and discussion, not a safety case.

The Related tools panel at the foot of the page links the fault tree to the process FMEA, which rates each failure mode on its own, and to the board, the bowtie, Red X search and the DMAIC project, where a fault tree fits in Analyse. It also links to the portfolio's SPC control chart, as evidence for a basic event's probability.

[![Related tools panel linking the fault tree to the process FMEA, the SQCDP production board, bowtie, Red X search, DMAIC project and the SPC control chart](fta-related-tools-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/fta.html#h-related)

**Send to the bowtie:** the cut sets you tick are sent to the [bowtie](bowtie.md) in the same browser, where each becomes a threat with no barriers yet. The bowtie warns you if its top event is a different one.

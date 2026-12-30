# Which tool should I use?

[Open the page](https://rmilburn1980.github.io/sqcdp-dashboard/tool-guide.html) · [Back to the README](../README.md)

[![Which tool should I use? guide: the first question answered with Find the cause of a problem, the second with An accident, injury or near miss, and the suggested tool, the Causal Tree Builder, with why it fits, how to start, what it works well with and the other portfolio tools that also fit](tool-guide-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/tool-guide.html)

[`tool-guide.html`](../tool-guide.html) helps pick the right tool for the problem from the whole portfolio, not only this project.

Two quick questions (what you need to do, then what the problem or the process is like) give 20 answers.

Twelve point to this project: the board's OEE loss tree, Pareto, fishbone and 5 Whys, or 8D tracker, or the Red X, DMAIC, FMEA, fault tree, bowtie, 5S audit (for an untidy or disorganised area) or Management of Change page (for making a new machine, material, method, supplier or shift pattern change safely).

Eight point to the portfolio hub: the Causal Tree Builder for an accident or near miss, the SPC Control Chart when a measure has moved, the Risk Assessment Dashboard for the risks of a task or area, and the SMED, TOC bottleneck, line balancing, cycle time and waste, and SIPOC and value stream map tools for improving a process.

Each answer says why that tool fits, how to start and what it works well with, and names any hub tools that also fit, such as the fuller 5 Whys tool, the A3 sheet, the nonconforming output register or the Green Belt DMAIC project. The page scrolls each answer into view without moving keyboard focus (with no animation when reduced motion is set).

Below the questions, "Tools that work together" lists the hand-offs between pages (the OEE loss tree to the Pareto and a fishbone, Pareto to fishbone and 5 Whys, 8D step D7 to the FMEA, Red X to the FMEA and DMAIC, DMAIC Control and 8D step D5 to Management of Change when the new method or corrective action changes the process, an AI initiative on the board to Management of Change, a suggestion on the board to the 5S audit, the ISO 9001 gap check's actions to the board, a high-risk change in Management of Change to the FMEA to be rated, FMEA causes to the fault tree, the 5 Whys tool, A3, incident log and causal tree to the Corrective Action Tracker, and the causal tree and Bow-tie Builder to the risk register).

"Every tool at a glance" gives this project's tools and "More tools in the portfolio" the 18 hub tools, each with when to use it; both also work without JavaScript and in print.

It is linked from the Related tools panel of the board and every tool page, and it shares their header, with the production board first and the portfolio hub second. The Pareto answer opens the board at its Breakdown Pareto card. The page saves no data.

[`tool-demo.html`](../tool-demo.html) is a live demo of the guide. It plays fourteen example problems from one production line through the two questions, one step at a time, with a line on why each answer was picked, and ends on the suggested tool with a small sketch of it and a link to the working page.

Play, pause, step, jump to any example, or select Try your own to answer the questions yourself. Below, a map of all twenty answers opens each one. The examples and figures are made up. It plays on its own only when reduced motion is off, pauses on any click and when the tab is hidden, and has a link preview card for sharing. It saves no data.

It is a single HTML page with no build step and no server. Data stays in your browser.

The board and every tool page share the same working parts.

Undo (or Ctrl+Z) steps back through the last 20 changes made since the page was opened, including an import or a reset to the example. A file that a page cannot show is refused without saving anything, and data saved in the browser that cannot be shown is kept aside while the example opens instead.

Each results table on the tool pages (the fault tree's cut sets and basic events, the bowtie barrier register, the DMAIC control plan and the Red X paired comparisons) has a CSV button that downloads it as shown, for a spreadsheet; the FMEA exports its whole worksheet as CSV, the Management of Change register exports one row per change, the 5S audit exports its audits and its actions, and the ISO 9001 gap check exports its answers and its actions.

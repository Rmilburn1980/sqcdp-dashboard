# Process FMEA

[Open the page](https://rmilburn1980.github.io/sqcdp-dashboard/fmea.html) · [Back to the README](../README.md)

[![Process FMEA with summary tiles, a chart of the highest RPNs against the action threshold, and the worksheet with each row's RPN and Action Priority](fmea-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/fmea.html)

[`fmea.html`](../fmea.html) is a process FMEA (failure mode and effects analysis) worksheet for the same example line. Each row is a process step, how it could fail, the effect and the cause, with the current prevention and detection controls.

Severity, occurrence and detection are rated 1 to 10 from a plain-language guide, and the RPN (S × O × D) is worked out. Rows at or above the action threshold (100 by default), and any with a severity of 9 or 10, are flagged for action.

Each action has an owner, due date and status, and the row is re-rated once the action is done. The page sorts and filters the worksheet, charts the highest risks, and exports JSON or CSV.

Every row also shows its Action Priority (High, Medium or Low) from the PFMEA table in the AIAG and VDA FMEA Handbook (2019), which ranks severity first, then occurrence, then detection, instead of multiplying them. The FMEA details dialog switches between flagging rows by the RPN threshold and severity rule, or by Action Priority High, with Medium rows marked for review.

Rows can also arrive from other pages: step D7 of an 8D on the board and the strongest clue of a Red X search each send a row, which waits in the browser until the FMEA page offers to add it to the worksheet, unrated, for the team to rate. Each such row shows where it was sent from, in the worksheet and the CSV. In the other direction, a row's cause can be sent to the fault tree from its Edit dialog, where it is added as a basic event, with no probability until the team enters one.

An open action counts as overdue once today is past its due date. The example data is illustrative and matches the board's examples.

The Related tools panel at the foot of the page links the FMEA to the board, where step D7 of an 8D updates it, and to the other problem-solving and risk pages: fault tree analysis, DMAIC project, bowtie and Red X search. It also links to the portfolio's SPC control chart, as evidence for an occurrence rating, and to the incident and near-miss log.

[![Related tools panel linking the FMEA to the SQCDP production board, fault tree analysis, DMAIC project, bowtie, Red X search, the SPC control chart and the incident and near-miss log](fmea-related-tools-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/fmea.html#h-related)

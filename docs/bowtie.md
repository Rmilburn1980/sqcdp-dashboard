# Bowtie

[Open the page](https://rmilburn1980.github.io/sqcdp-dashboard/bowtie.html) · [Back to the README](../README.md)

[![Bowtie with summary tiles and a diagram of threats, prevention barriers, the top event, mitigation barriers and consequences](bowtie-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/bowtie.html)

[`bowtie.html`](../bowtie.html) is a bowtie for one serious event. The hazard and the top event, the moment control is lost, sit in the middle. Threats on the left lead to the top event through prevention barriers, and consequences on the right follow it through mitigation barriers.

Each barrier has a type, an owner, a last-check date and a status (effective, degraded, or failed or not in place). Escalation factors, the conditions that could defeat a barrier, have controls of their own.

The page flags any path with fewer effective barriers than the minimum (2 by default), any path that only reaches it by counting degraded barriers or relies on human action alone, and any escalation factor with no effective control.

Select any box in the diagram to see its details and edit it. On a narrow screen the diagram scrolls sideways with a fade at its edge, and a List view shows the same bowtie path by path, each threat or consequence with its barriers in the order they act; phones start on the list, and the details of the item selected open under it. A path table and a barrier register give the same information in text, as cards on a phone, where the register shows its five worst barriers first.

Each consequence is also rated for severity and likelihood on 1 to 5 scales, before any barrier and as the barriers stand today, and placed on a 5×5 risk matrix: Low 1 to 4, Medium 5 to 9, High 10 to 16 and Very high 20 to 25. A residual risk of High or above is flagged, and so is a rating that relies on a mitigation barrier that is degraded or failed.

Data is saved in the browser; the File and data menu saves a backup as JSON, loads one, prints, or replaces the bowtie with the example, saving a backup first. A delete happens at once, with Undo.

The example is the bearing press at station 20 from the other pages; it is illustrative and is not a machinery risk assessment.

[![Risk matrix for the three consequences: crush injury falls from High 16 before barriers to Medium 6 today, tooling damage from Medium 8 to Medium 6 with one barrier not fully effective, and a line stop from Medium 8 to Low 4](bowtie-risk-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/bowtie.html#h-risk)

The Related tools panel at the foot of the page links the bowtie to the board, whose safety cross records the near misses and injuries a weak path lets through, and to fault tree analysis, which puts numbers on the left-hand side. It also links to the process FMEA, which rates every failure mode rather than one serious event, to Red X search, and to the DMAIC project, where a bowtie checks the barriers in Improve and Control.

[![Related tools panel linking the bowtie to the SQCDP production board, fault tree analysis, process FMEA, Red X search and DMAIC project](bowtie-related-tools-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/bowtie.html#h-related)

**Send to the board:** barriers that are degraded or failed, and escalation factors with no effective control, can be sent to the [production board](board.md) as Safety actions with the barrier's owner. The bowtie also takes in threats sent from the [fault tree](fta.md).

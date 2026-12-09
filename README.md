# SQCDP Interview Evidence Dashboard

[![SQCDP interview evidence dashboard overview: pillar tabs and evidence at a glance](docs/screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/)

[Try it live](https://rmilburn1980.github.io/sqcdp-dashboard/) · [Production board](https://rmilburn1980.github.io/sqcdp-dashboard/board.html) · [Portfolio hub](https://rmilburn1980.github.io/)

Live: https://rmilburn1980.github.io/sqcdp-dashboard/

Interview evidence organised on the SQCDP framework: Safety, Quality, Cost, Delivery and People. Each pillar has headline figures, a short narrative of what I did, and the actions still open. A scorecard radar compares the pillars.

A "Responsible AI and data" section maps the page to the 4D AI Fluency framework (Delegation, Description, Discernment and Diligence). The page makes no AI calls; the mapping shows the data habits that framework asks for.

[![Responsible AI and data section: a table mapping Delegation, Description, Discernment and Diligence to where the dashboard shows each one](docs/4d-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/#rm-4d-h)

It is a single HTML page with no build step and no server. Data stays in your browser.

## About the figures

The figures in this project are my own. They come from my CV, an export of the SafetyQube incident log (April 2025 to March 2026) and my line performance tracker (August 2023 to July 2025). Where a figure rests on my own records and has not been independently checked, the page says so. Person-level skills detail is illustrative and names are anonymised. Nothing here is a statement that any process, site or person is safe or compliant.

Part of my portfolio: https://rmilburn1980.github.io/

## Production board

[![SQCDP production board with status summary, safety cross and trend charts](docs/board-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/board.html)

[`board.html`](board.html) is a daily SQCDP production board for a line: a status summary for Safety, Quality, Cost, Delivery and People, then a safety cross, first pass yield, cost against budget, throughput, on-time delivery, OEE (availability × performance × quality), a downtime Pareto, a skill matrix, suggestions and a kaizen before-and-after. Every panel has an Edit button; the safety cross days and skill levels change when you select them. Data is saved in your browser and can be exported and imported as JSON. The data it opens with is illustrative.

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

**Strategy and implementation:** the rollout splits into deciding what AI and automation should do for the line, and making it work day to day.

| | Strategy | Implementation |
|---|---|---|
| **Question** | Which figures are worth automating, and why? | Do the feeds and tools work on the line, shift after shift? |
| **Rollout steps** | Shared data and site roll-up (steps 1 and 3): agree the business case, which lines go first and what the site view needs | Feeds, sign-in and data protection (steps 2, 4 and 5): build, test, deploy and keep each feed running |
| **Governance** | The rules above, written into risk assessment and change control before any tool is used | Named owners check automated figures before each meeting and report any that look wrong |
| **Review** | Quarterly: is the board saving time and improving decisions, and should it reach more lines? | Daily at the board, weekly and monthly on feed accuracy and downtime |
| **Signs it is working** | Fewer figures retyped, faster tiered meetings, actions closed sooner | Feeds on time and accurate, no unexplained gaps, team leaders confident to challenge a figure |
| **Mistakes to avoid** | Automating before the manual board is used well; adding tools because they are new | Going live without measuring the result; leaving out the team leaders who run the meeting |

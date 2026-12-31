# SQCDP Interview Evidence Dashboard

[![SQCDP interview evidence dashboard scorecard: my overall rating, a pillar balance radar and a card for each pillar](docs/screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/)

[Try it live](https://rmilburn1980.github.io/sqcdp-dashboard/) · [Production board](https://rmilburn1980.github.io/sqcdp-dashboard/board.html) · [Which tool should I use?](https://rmilburn1980.github.io/sqcdp-dashboard/tool-guide.html) · [Portfolio hub](https://rmilburn1980.github.io/)

Interview evidence organised on the SQCDP framework: Safety, Quality, Cost, Delivery and People. Each pillar has headline figures, a short narrative of what I did, and the actions still open. A scorecard radar compares the pillars.

"3D view" on the Overview, and on the [production board](docs/board.md#the-board-in-3d), puts the five pillars on a turntable you can drag round. Click one and it floats towards you, then opens.

The project also has a working production board and a set of problem-solving and risk tools. Each is a single web page with no server. Data stays in your browser. "Back up everything" on the board saves all of it in one file, to restore later or on another device.

Every page has a side bar. On the production board it goes to each part of the board, shows how many actions are overdue, and has an "All tools" button for the other pages. On the other pages it lists every tool, and you can hide it for more room. On a phone it is a menu.

## The tools

| Open | What it is for | Full guide |
| --- | --- | --- |
| [Production board](https://rmilburn1980.github.io/sqcdp-dashboard/board.html) | Daily SQCDP meetings for one line, with a step-by-step meeting mode, one action list, a check on whether fixes worked and a total of money saved: safety cross, quality, cost, delivery, OEE losses, skills, fishbone and 5 Whys, 8D and AI initiatives | [Guide](docs/board.md) |
| [Management of Change](https://rmilburn1980.github.io/sqcdp-dashboard/moc.html) | Raising, assessing, approving and reviewing a change to a process, machine, material or the organisation | [Guide](docs/moc.md) |
| [Process FMEA](https://rmilburn1980.github.io/sqcdp-dashboard/fmea.html) | Rating how each process step could fail, and which risks need action first | [Guide](docs/fmea.md) |
| [Fault tree analysis](https://rmilburn1980.github.io/sqcdp-dashboard/fta.html) | Working out which combinations of failures could cause one serious outcome, and how likely it is | [Guide](docs/fta.md) |
| [Red X search](https://rmilburn1980.github.io/sqcdp-dashboard/red-x.html) | Finding the main cause of a quality problem by comparing good and bad parts | [Guide](docs/red-x.md) |
| [Bowtie](https://rmilburn1980.github.io/sqcdp-dashboard/bowtie.html) | Showing the barriers before and after one serious event, and which are weak | [Guide](docs/bowtie.md) |
| [DMAIC project](https://rmilburn1980.github.io/sqcdp-dashboard/dmaic.html) | Running an improvement project through its five phases, with capability and before-and-after checks | [Guide](docs/dmaic.md) |
| [5S audit](https://rmilburn1980.github.io/sqcdp-dashboard/5s.html) | Scoring how well each work area is organised, and acting on the low scores | [Guide](docs/5s.md) |
| [Shift handover](https://rmilburn1980.github.io/sqcdp-dashboard/handover.html) | Passing problems, dangers and next steps to the next shift with a code they scan and read in their own language, then read back. Translations are drafts | [Guide](docs/handover.md) |
| [Watermelon check](https://rmilburn1980.github.io/sqcdp-dashboard/watermelon.html) | Testing whether a green measure can be trusted, by looking for rounded, copied, nudged or missing daily figures. In ten languages | [Guide](docs/watermelon.md) |
| [Can we meet demand?](https://rmilburn1980.github.io/sqcdp-dashboard/demand.html) | Comparing takt, cycle and lead time: whether a line can keep up, which station holds it back, how long the customer waits and what would help | [Guide](docs/demand.md) |
| [Strategy to shop floor](https://rmilburn1980.github.io/sqcdp-dashboard/strategy.html) | Linking vision and objectives to projects and to the measures on the board, and finding what is missing, such as an objective with no project | [Guide](docs/strategy.md) |
| [ISO 9001:2026 gap check](https://rmilburn1980.github.io/sqcdp-dashboard/iso9001.html) | Checking a quality management system against clauses 4 to 10, seeing what changed since 2015, and giving each gap an owner and a date | [Guide](docs/iso9001.md) |

To see the board filled in by a live feed, open the [simulated line](https://rmilburn1980.github.io/sqcdp-dashboard/line.html): stop it, slow it down or fix it, see what the lost time costs, view it in 3D, or take the short tour. The figures are made up, and it does not change your own board. ([Guide](docs/line.md))

Not sure where to start? [Which tool should I use?](https://rmilburn1980.github.io/sqcdp-dashboard/tool-guide.html) asks two quick questions and suggests one. There is also a [live demo](https://rmilburn1980.github.io/sqcdp-dashboard/tool-demo.html) and a [guide to how it works](docs/tool-guide.md).

The tools are prototypes for one person in one browser, with no sign-in or shared access. They support a site's own procedures and do not replace them. The examples they open with are illustrative. The board's guide covers [its limits and the route to a site rollout](docs/board.md#prototype-and-route-to-a-site-rollout).

## About the figures

The figures in this project are my own. They come from my CV, an export of the SafetyQube incident log (April 2025 to March 2026) and my line performance tracker (August 2023 to July 2025). Where a figure rests on my own records and has not been independently checked, the page says so. Person-level skills detail is illustrative and names are anonymised. Nothing here is a statement that any process, site or person is safe or compliant.

## Responsible AI and data

The dashboard has a section that maps it to the 4D AI Fluency framework (Delegation, Description, Discernment and Diligence). It makes no AI calls; the mapping shows the data habits that framework asks for.

[![Responsible AI and data section: a table mapping Delegation, Description, Discernment and Diligence to where the dashboard shows each one](docs/4d-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/#rm-4d-h)

## Work with me

[Work with me](https://rmilburn1980.github.io/sqcdp-dashboard/work-with-me.html) is my services page for small and mid-sized manufacturers: fixed-price SQCDP board set-up, problem-solving sprints and PFMEA workshops, and how to book a free health check.

[![Work with me page: the headline Daily meetings that fix problems, not just report them, a booking button, and cards for who the service is for](docs/work-with-me-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/work-with-me.html)

## Tests

The pages need no build step. Browser tests run on every pull request, in Chromium, Firefox and WebKit. To run them locally (Node.js 18 or later):

```
npm ci
npx playwright install chromium
npm test
```

[What the tests check](docs/tests.md)

Red X® and the Shainin System™ are trademarks of Shainin LLC, which has not made, approved or endorsed this project.

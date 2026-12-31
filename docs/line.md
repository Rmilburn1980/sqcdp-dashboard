# Simulated line feed

[Open the page](https://rmilburn1980.github.io/sqcdp-dashboard/line.html) · [Back to the README](../README.md)

[![Simulated line page: five stations with the press broken down, buttons to cause a problem, and the live board below](line-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/line.html)

[`line.html`](../line.html) is a made-up production line that fills in the [production board](board.md) as it runs. It shows what a feed from a site's own systems would do for the daily meeting. Every figure is invented, and it is not connected to a machine.

## The tour

"Take the 2-minute tour" walks through the story in seven steps, for someone opening the page on their own: the line, a breakdown, what the board shows, the cost, a quick fix that fades, a fix that holds, and what it was worth. Each step sets the line up again, so Back and Next always show the same thing. It keeps the margin you typed in. Escape or "Close the tour" ends it, and the line stays as that step left it.

## A five-minute demo to give yourself

1. Start the line. The board's Quality and Delivery panels fill in below it, once a second.
2. Press Breakdown. OEE falls, output slips behind, and the stop lands in the breakdown Pareto.
3. On the board, rank the Pareto by stops. Feeder jams are top. Under "From score to action", start a fishbone: the minutes, stops and range per shift are already filled in.
4. Below the board, type in the client's own margin on a unit to see what the jams cost a week.
5. Choose a fix for the feeder, then skip 4 weeks.
6. See whether it held, and what it saved. Start again and try the other fix.

The demo opens with the same figures every time, so it can be rehearsed. To put the board on a second screen, use "Open this board in its own tab" and keep the line page open.

## The line in 3D

[![The line in 3D: the press is stopped with a red light, units are queued in front of it and the stations after it are empty](line-3d-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/line.html)

"Show the line in 3D" opens a model of the same five stations above the cards. Cause a problem and the light on that station turns red, units queue up in front of it and the stations after it run empty.

- Drag to turn the view, or use the buttons under it. Zooming in goes to the station you have chosen.
- Choose a station, by its name or by clicking the machine, to see its figures for today. It floats off the line towards you and stays there, still working and with its light showing, until you choose it again or choose another. A ring marks its place on the line.
- The states, the figures, the rejects and the boxes on the pallet come from the model. The units on the belt show the flow and are not a count.
- If the device is set to reduce motion, the view shows where the units end up without moving them, and a chosen station stays on the line, marked by the ring.
- The 3D library (Three.js, about 140 KB compressed) is only loaded when the view is opened. If it cannot be shown, the page says so and the cards carry on as before.

The board itself stays flat, because depth makes charts harder to compare.

## What comes from the feed

| On the board | From the feed? |
| --- | --- |
| First pass yield, throughput, on-time delivery, OEE, loss tree, breakdown Pareto | Yes. Each panel says so, with the line time of the last update, and has no Edit button |
| Safety, cost, people, 8D, AI initiatives | No. They are the board's example data |
| Fishbone and 5 Whys | Started by you, with the evidence filled in |

## How the figures are worked out

- A shift is 480 planned minutes from 06:00, and the ideal rate is one unit a minute.
- **Availability** is planned time less breakdowns and changeover, divided by planned time.
- **Performance** is units made divided by the units possible in the time left. Feeder jams, material shortages and slow running count here.
- **Quality** and first pass yield are good units divided by units made. There is no rework, so the two are the same.
- **On-time delivery** is the share of orders that had enough good units when they were due. An order for 10 units leaves every 12 minutes, and each shift starts with 14 units in stock.
- Today joins the board after 15 minutes, and its throughput target is for the time run so far.
- **Did the fix hold?** compares the 7 full shifts before the fix with the last 7, once 28 days have passed. It held if jams are down by at least 70%. It faded if they fell by at least 40% in the first week but did not stay down. The answer uses the counts, not which fix was chosen.

## What the lost time costs

The margin on each unit starts at £12, which is only an example. Type in your own. It is not saved.

- Minutes lost become the good units the line would have made at its usual rate (0.97 a minute, times its yield). Each reject counts as one unit.
- "A week" is the last 7 full shifts.
- "Saved since the fix" compares each full shift after the fix with the average of the 7 before it, for feeder jams only.
- It is only real money if the extra units could be sold, or the same number made with less overtime. It leaves out scrapped material, repairs and the cost of the fix.

The board's own cost panel is not changed by this, as it shows spend against budget.

## The board's 3D view with the line running

Choose **3D view** on the board under the line. The [one-minute briefing, What if and the other 3D features](board.md) work there too, with some differences:

- **The briefing, What if and Play back the week hold the board's figures still** until you close them, and the board says so. The line keeps running, and the board then catches up.
- **What if uses every day on the board together,** as the line logs its stops over all of them. On the board's own page it uses the latest day.
- **Report from the machine** offers this line's five stations and uses the line's clock. A report does not stop or change the line.
- **One earlier feeder problem is on the demo board,** made up like the rest, so that raising a new feeder jam shows "Have we seen this before?".
- **Play back the week** shows the last 8 days on the board. Quality and Delivery come from the line. The Cost and People totals are made up, and stay the same for each new day the line reaches.

## Your own board is separate

The demo board is `board.html?feed=demo`. It keeps its own copy in the browser and does not read or change your saved board, the other pages' data or your backups. It does not send rows to the FMEA or Management of Change pages. Reloading the line page starts the demo again.

## What a real feed would need

Read-only access to the site's own system, one agreed definition of planned time and stops, and a named person who checks the figures. The board's guide covers [the route to a site rollout](board.md#prototype-and-route-to-a-site-rollout).

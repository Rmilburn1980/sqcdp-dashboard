# Simulated line feed

[Open the page](https://rmilburn1980.github.io/sqcdp-dashboard/line.html) · [Back to the README](../README.md)

[![Simulated line page: five stations with the press broken down, buttons to cause a problem, and the live board below](line-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/line.html)

[`line.html`](../line.html) is a made-up production line that fills in the [production board](board.md) as it runs. It shows what a feed from a site's own systems would do for the daily meeting. Every figure is invented, and it is not connected to a machine.

## A five-minute demo

1. Start the line. The board's Quality and Delivery panels fill in below it, once a second.
2. Press Breakdown. OEE falls, output slips behind, and the stop lands in the breakdown Pareto.
3. On the board, rank the Pareto by stops. Feeder jams are top. Under "From score to action", start a fishbone: the minutes, stops and range per shift are already filled in.
4. Choose a fix for the feeder, then skip 4 weeks.
5. See whether it held. Start again and try the other fix.

The demo opens with the same figures every time, so it can be rehearsed. To put the board on a second screen, use "Open this board in its own tab" and keep the line page open.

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

## Your own board is separate

The demo board is `board.html?feed=demo`. It keeps its own copy in the browser and does not read or change your saved board, the other pages' data or your backups. It does not send rows to the FMEA or Management of Change pages. Reloading the line page starts the demo again.

## What a real feed would need

Read-only access to the site's own system, one agreed definition of planned time and stops, and a named person who checks the figures. The board's guide covers [the route to a site rollout](board.md#prototype-and-route-to-a-site-rollout).

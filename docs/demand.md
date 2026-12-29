# Can we meet demand?

[Open the page](https://rmilburn1980.github.io/sqcdp-dashboard/demand.html) · [Back to the README](../README.md)

[![Can we meet demand page: the verdict 6 short each day, tiles for takt, slowest station and lead time, and a bar for each station against the takt line](demand-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/demand.html)

Takt, cycle and lead time are often taught side by side but worked out apart. [`demand.html`](../demand.html) puts them together for one line and answers three questions: can it keep up, what holds it back, and how long does the customer wait?

## What you enter

- Good units needed each working day, the shifts, their length, and breaks and planned stops.
- For each station, up to 12: the cycle time in seconds, how many people or machines work side by side, time lost to stops and scrap.
- Units ordered but not yet delivered, for the lead time. This can be left empty.
- Optional: how many units fit between two stations, and how long a typical stop lasts. These show how much output is lost when a stop at one station holds up the others.

Decimals can be typed with a point or a comma. A figure that could mean two things, such as 1.500 units, is queried rather than guessed. The figures are saved in your browser, and "Back up everything" on the [production board](board.md) includes them.

## How it works it out

| Figure | Sum |
| --- | --- |
| Takt time | Working time ÷ units needed |
| Output of a station | Working time × people or machines × (1 − stops) ÷ cycle time, less scrap at that station and every later one |
| Output of the line | The output of its slowest station, less what is lost when stops spread, if you fill in the space between stations |
| Lead time | Units ordered but not delivered ÷ units finished each day (Little's law) |

- **No:** the line makes less than is needed. The shortfall adds to the wait every day.
- **Only just:** it keeps up with less than 5% to spare. The 5% is my choice, not a standard.
- **Yes:** it keeps up with 5% or more to spare.

A cycle time can beat takt and the line still fall behind, because stops and scrap use up the difference. The striped part of each bar shows that loss.

## When stops spread

With little space between stations, a stop soon starves the station after it and blocks the one before. If you fill in the two optional boxes, the page runs your line in the browser with random stops and estimates the loss. The same figures always give the same answer.

I compared it with a separate simulation on 11 lines and with the exact formula for lines with no space. It was within about 1% on typical lines of two to four stations. On extreme ones, such as 6 to 12 equal stations with almost no space, it was up to 2.5% out.

It assumes the same space between every pair of stations, stops that happen at random, and a mix of short and long stops around the typical length. A group of more than six machines side by side is treated as six faster ones. Units may overtake each other at machines side by side. If yours must stay in order, expect a little less: about 3% less on the packing line I tried.

## Trying a change

"What would help?" works out common changes at the slowest station, longer shifts and less work waiting. Tick several to see them together, and which station becomes the slowest next. "Add to my board" sends the ticked changes to the production board, which offers to add them as actions. The made-up example cannot be sent.

## Limits

- Results are averages. If the space between stations is left empty, it assumes a stop at one never holds up the others, so the real output may be lower. The page says so.
- The lead time needs a fairly steady flow of orders. If the line cannot keep up, it is only the wait today, and it grows.
- Halving the units waiting shortens the wait only if the output holds.
- One product at a time. Changeovers are not worked out: add them to the planned stops.
- It does not check that a change is safe, affordable or possible.

These are standard lean sums, not a new method. The example is made up.

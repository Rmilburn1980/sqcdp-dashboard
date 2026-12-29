# Can we meet demand?

[Open the page](https://rmilburn1980.github.io/sqcdp-dashboard/demand.html) · [Back to the README](../README.md)

[![Can we meet demand page: the verdict 6 short each day, tiles for takt, slowest station and lead time, and a bar for each station against the takt line](demand-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/demand.html)

Takt, cycle and lead time are often taught side by side but worked out apart. [`demand.html`](../demand.html) puts them together for one line and answers three questions: can it keep up, what holds it back, and how long does the customer wait?

## What you enter

- Good units needed each working day, the shifts, their length, and breaks and planned stops.
- For each station, up to 12: the cycle time in seconds, how many people or machines work side by side, time lost to stops and scrap.
- Units ordered but not yet delivered, for the lead time. This can be left empty.

Decimals can be typed with a point or a comma. A figure that could mean two things, such as 1.500 units, is queried rather than guessed. The figures are saved in your browser, and "Back up everything" on the [production board](board.md) includes them.

## How it works it out

| Figure | Sum |
| --- | --- |
| Takt time | Working time ÷ units needed |
| Output of a station | Working time × people or machines × (1 − stops) ÷ cycle time, less scrap at that station and every later one |
| Output of the line | The output of its slowest station |
| Lead time | Units ordered but not delivered ÷ units finished each day (Little's law) |

- **No:** the line makes less than is needed. The shortfall adds to the wait every day.
- **Only just:** it keeps up with less than 5% to spare. The 5% is my choice, not a standard.
- **Yes:** it keeps up with 5% or more to spare.

A cycle time can beat takt and the line still fall behind, because stops and scrap use up the difference. The striped part of each bar shows that loss.

## Trying a change

"What would help?" works out common changes at the slowest station, longer shifts and less work waiting. Tick several to see them together, and which station becomes the slowest next. "Add to my board" sends the ticked changes to the production board, which offers to add them as actions. The made-up example cannot be sent.

## Limits

- Results are averages. It assumes a stop at one station does not hold up the others. With little stock between stations it does, so the real output will be lower.
- The lead time needs a fairly steady flow of orders. If the line cannot keep up, it is only the wait today, and it grows.
- Halving the units waiting shortens the wait only if the output holds.
- One product at a time. Changeovers are not worked out: add them to the planned stops.
- It does not check that a change is safe, affordable or possible.

These are standard lean sums, not a new method. The example is made up.

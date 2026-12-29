# Watermelon check

[Open the page](https://rmilburn1980.github.io/sqcdp-dashboard/watermelon.html) · [Back to the README](../README.md)

[![Watermelon check page: a melon slice with three red and two green pieces, the verdict Green outside, maybe red inside, and a card for each check with a question to ask the team](watermelon-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/watermelon.html)

A "watermelon" measure is green outside and red inside: the board says on target, but the problems have not gone away. [`watermelon.html`](../watermelon.html) looks at the daily figures behind a green measure for signs that they do not show what really happened.

Paste one figure for each day, at least 20, and the target. The page can also read FPY, OTD and OEE from the [production board](board.md) in the same browser, once it has 20 days. Nothing is sent or saved.

When a check on your own figures shows a warning sign, "Add to my board" puts a question for the team on the [production board](board.md). Only the question is kept in the browser, not the figures. The made-up examples cannot be added.

Figures can come from a comma-separated file with a date first. If such a file has several columns of figures, paste only the one you want: the page leaves those lines out rather than guess.

## The five checks

| Check | Warning sign |
| --- | --- |
| Just over the target | Many results only just meet the target and few only just miss it |
| Rounded figures | Too many figures end in 0 or 5 |
| Copied days | The same figure appears on days in a row too often |
| Always green | The target is met on 95% of days or more, so it may be too easy to show a problem |
| Missing days | More than 1 day in 10, and at least 3, have no figure |

Each warning sign comes with a question to ask the team and an honest reason it could happen. One sign gives "worth asking about"; two or more give "maybe red inside".

## How the checks work

The first three compare the figures with what chance would give, and need a result that chance gives less than 1 time in 100 (1 in 200 for the target check).

- **Just over the target** counts the results in a narrow band each side of the target. It allows for the slope of the spread there, and needs a real pile, not only the side of a hump.
- **Rounded figures** counts last digits of 0 and 5, which should be about 1 in 5. A run of the same figure counts once. Exactly 0 and 100% are left out.
- **Copied days** counts days equal to the day before, against days that differ by one step and against the same figures in a random order.

"Always green" and "Missing days" are simple limits, not statistics.

Percentages of a small, fixed count can only take certain values. 300 units a day gives 95.0%, 95.3% and 95.7%, which can look like rounding. The page spots this and either works in whole units or says it cannot tell.

## How often it is wrong

I tested the first three checks on simulated figures: 21 kinds of honest data (steady, drifting, skewed, small counts, two products mixed), each at 30, 60 and 120 days, 700 runs each.

- **Honest figures:** a false warning in under 5% of runs in every case, and under 3% in most.
- **All near misses moved over the target:** found in 78% of runs at 30 days and 94% at 60.
- **60% of near misses moved:** found in 21% of runs at 30 days, 52% at 60 and 87% at 120.
- **40% of figures rounded to the nearest 5:** found in 91% of runs at 30 days and 99% at 60.
- **1 day in 5 copied:** found in 68% of runs at 30 days and 98% at 60.

So short records miss a lot. Real figures can also behave in ways the simulation did not cover.

## Languages and number formats

The page is in English, Spanish, Portuguese, French, German, Polish, Hindi, Chinese, Japanese and Arabic (right to left). It opens in the browser's language, and a link can set one, such as `watermelon.html?lang=es`. **The translations have not been checked by native speakers**, and the page says so in each language.

It reads 1,234.5, 1.234,5 and 1 234,5, and Arabic, Persian, Hindi, Bengali and full-width digits. "1,234" alone could mean two things, so it is read as one thousand two hundred and thirty-four. The Decimal mark box changes that.

## Limits

A warning sign is a question, not proof that anyone changed a figure, and a clean result does not prove the figures are right. The page should not be used to blame a person. The examples are made up.

## Is it new?

The parts are not. Digit-preference and bunching tests are well known in medicine and economics, and tools such as JMP and the R package `terminaldigits` offer them. Articles describe watermelon measures. In a short web search in December 2026 I did not find a tool that brings these checks together for a daily management board, with questions for the team. That is not proof that none exists.

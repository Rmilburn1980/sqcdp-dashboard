# Shift handover

[Open the page](https://rmilburn1980.github.io/sqcdp-dashboard/handover.html) · [Back to the README](../README.md)

[![Shift handover page on a phone, in Polish with English under each phrase: a draft translation warning, then Machine 3B, locked off, with its guard open](handover-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/handover.html)

[`handover.html`](../handover.html) passes problems, dangers and next steps to the next shift when the two shifts may not share a language.

> **The Polish, Romanian and Spanish are drafts. No native speaker has checked them.** The page warns about this in each language and shows the English under every phrase. Do not rely on them for safety until they are checked.

## How it works

1. **The person leaving** taps what happened: where, how it is now, the problem, what is still unsafe, what was done and what the next shift must do. Every question needs an answer, so "Nothing unsafe that I know of" is a choice and never assumed.
2. The page shows a code. **The person arriving** scans it with their phone camera and reads the handover in their own language, dangers first.
3. They talk it through. On each item the person arriving taps "I understand" or "I have a question".
4. When every item is understood, their phone shows 4 numbers. The person leaving types them in, which shows that both phones hold the same handover.

The person arriving can start their own handover with the same items, so an open problem is not lost after one shift. They can also send the items to the [production board](board.md), which offers to add them as actions.

## Why it uses fixed phrases

There is no free text and no automatic translation. A person picks from a list, and the code carries only the number of each phrase. Each phone shows its own wording for that number. Once a phrase is checked it stays checked, and nothing is garbled on the day.

Anything that is not on the list has "I must tell you in person".

## What it refuses

- Answers that disagree, such as "Running" with "Do not start it".
- A code that is damaged or incomplete.
- A code with a phrase this phone does not have. It shows nothing from it and says to ask in person.
- It warns when a handover is more than 16 hours old.

## Signal, data and privacy

Once a phone has opened the page with a signal, it can open it and any code without one. The page says when it is ready. A phone that has never opened it needs a signal the first time.

There is no account and no server. The handover is in the code itself, in a part of the link that browsers do not send to the website. Anyone who scans or photographs the code can read it. It holds no names. A handover being written is kept in that browser, and "Back up everything" on the board does not include it.

## Checking a language

"Every phrase in every language" at the bottom of the page lists all the wording side by side, to print and mark. When a native speaker who knows the shop floor has checked a language, change it to `true` in `CHECKED` in `handover.html` to remove its warning.

To add a phrase, give it a new number. Never reuse a number or change its meaning, as codes and saved copies may still use it.

## Limits

- It is a prototype and supports a site's own handover, permit and lock-off procedures. It does not replace them.
- The 4 numbers show that the buttons were tapped on the same handover, not that it was understood or who tapped them. They are not a signature.
- It keeps no record, so it is not an audit trail.
- A handover holds up to 8 items.
- It needs phones to be allowed on the shop floor.

HSE says a handover should be prepared, exchanged face to face, and cross-checked by the person arriving, using both spoken and written words ([Shift handover](https://www.hse.gov.uk/humanfactors/topics/shift-handover.htm)). The steps above follow that. HSE has not reviewed or approved this page.

## Is it new?

Not every part. In a search in December 2026 I found these close matches:

- [OPEREX](https://operex.eu/shift-log/) is a commercial shift log. Its paid add-in lets a colleague read the log in their own language, as a marked translation, with English offered so far. It works through accounts and a server.
- [lantern-handoff](https://github.com/TanChao12/lantern-handoff) is an open-source handover for event crews that carries typed notes in a QR code with no server. Its README mentions no languages and no read-back.

I did not find one that uses fixed phrases, a code with no server, each reader's own language and a read-back together. That is not proof that none exists. A search also showed a patent on showing text in several languages from a scanned code (US 10,157,180). I could not read its claims, so check it before selling this.

The code is made with [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT). QR Code is a registered trademark of DENSO WAVE INCORPORATED.

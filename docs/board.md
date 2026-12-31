# Production board

[Open the page](https://rmilburn1980.github.io/sqcdp-dashboard/board.html) · [Back to the README](../README.md)

[![SQCDP production board with status summary, safety cross, monthly accidents and near misses, trend charts and the OEE loss tree](board-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/board.html)

[`board.html`](../board.html) is a daily SQCDP production board for a line: a status summary for Safety, Quality, Cost, Delivery and People, then a safety cross, first pass yield, cost against budget, throughput, on-time delivery, OEE (availability × performance × quality), an OEE loss tree, a downtime Pareto, a skill matrix, suggestions (an open one can be sent to the [5S audit](5s.md) as an action) and a kaizen.

The panels follow the same order, S to P, and each tile in the status summary links to its panels. A tile leads with the figure that sets its status: Delivery shows on-time delivery, throughput or OEE, whichever is furthest from its target.

Each tile also has a small chart, with the target as a dashed line:

- **Safety:** near misses and safety observations for the last 12 months.
- **Quality:** first pass yield over the days shown.
- **Delivery:** the measure the tile leads with, over the same days. Units are drawn as a percentage of target.
- **Cost:** each category over or under its budget. Costs are one total for the period, so this is a comparison, not a trend.
- **People:** qualified people for each task, against the number needed.

Quality and Delivery scale to the figures, so small changes show, and leave out days with no figure (0). A tile's colour only says which measure it is; its status is on the white label.

A side bar stays in view on a wide screen. Its "All tools" button lists the other pages. It goes to each part of the board, marks the part you are looking at, and shows each measure's status and how many actions are overdue. On a tablet or phone it is a strip along the top, with a menu for the rest. It is left off when the board is printed.

A problem-solving panel takes each problem through a fishbone (possible causes under People, Machine, Method, Material, Measurement and Environment, with the likely ones marked) and the 5 Whys to a root cause and a countermeasure with an owner and due date.

An 8D tracker takes bigger problems, such as customer complaints, through the eight disciplines (D1 to D8), each step with a status, owner, due date and notes; its D4 root-cause step links to a fishbone and 5 Whys record, its D5 step can raise a change request for the corrective action, and its D7 step can send a row to the process FMEA, pre-filled with the root cause and the corrective action.

The kaizen card takes one improvement through six steps: identify the problem or opportunity, analyse the current process, generate ideas, implement the change, standardise and document it, then review it and keep improving. Each step has a status, owner, due date and notes, and an overdue one is flagged. The implement step also shows where it is in the PDCA cycle (Plan, Do, Check, Act). Before and after photos sit beside the steps. **File it and start the next** moves the kaizen into a list of past kaizens under the card and clears the card. **View** opens a past one with its photos and steps, where it can be deleted or put back on the card. The list is part of the board's data, so it is in exports and backups. If the browser's storage fills up, the board says that the change was not saved.

To use the board for your own line, select **Start an empty board**. It clears the example, keeps the title, currency, footer motto and targets, and opens the board details to fill in first. A measure with nothing recorded says "No data yet" rather than showing as good or bad, and its tile says what to add. Undo brings the old board back until the page is closed or reloaded.

**Add today's figures** takes the counts a team has at the end of a shift: planned minutes, minutes stopped, the ideal rate, units made, units right first time, and orders due and on time. The board works out availability, performance, quality, OEE, first pass yield and on-time delivery, marks the safety cross if you choose, and moves the board on to that day. It fills in the usual planned time, ideal rate and target from the day before, and will not save counts that cannot be right, such as more units than the ideal rate allows. Quality and first pass yield are both the share made right first time. If they differ on your line, change them in the daily figures table with **Edit**. If no orders were due, the day counts as 100% on time.

### The board in 3D

[![The board in 3D: the Safety panel at the front of a turntable with its status and safety cross, and the other four letters around it](board-3d-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/board.html)

**3D view** turns the status summary into five solid panels on a turntable, one for each letter. It opens on the first letter that needs action. Drag to turn it, or choose a letter above it.

- Each panel shows the status, the headline figure, its chart or list, what else to talk about and how many actions are open. These are the board's own figures, so they change as the board does, including with the [simulated line](line.md).
- Letters that need action stand out wherever they are on the turntable: taller, brighter and edged in red, or amber for one to watch. Letters on target are smaller and paler. The buttons above carry ✕ or ! as well, so it does not depend on colour. The panel at the front is always full size.
- Click a panel at the side or back and it comes round to the front and floats nearer to you. Click the one at the front and it floats right up to you, then that letter's charts open out of it, inside the 3D view. If your device is set to reduce motion, this happens at once, without the movement.
- The charts that open are the board's own panels, so Edit, the safety cross and the tables work as usual. They are off the board below while they are open. **Close charts** or Escape puts them back.
- One chart shows at a time, larger than on the board. **Next** and **Back** step through them, and go on to the next or previous letter after the last or first one. Choose a letter to go straight to its first chart.

[![Safety opened in the 3D view: the safety cross and monthly charts in front, with the turntable behind](board-3d-open-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/board.html)

- The browser remembers your choice. Select **3D view** again for the flat tiles, which show all five statuses side by side. Printing always uses the tiles.
- The full charts stay flat, because depth makes values harder to compare.

#### Playing back the week

**Play back the week**, in the 3D view and in the meeting, shows the board as it stood on each of the last 8 days recorded. A strip gives every letter's status on every day. Press play, or choose a day. The tiles, figures and charts change to that day, the turntable turns to a letter that got worse or better, and a line says what was dated to that day: safety marks, problems raised, fixes, actions and suggestions.

- **Known for each day:** quality, delivery and safety, and which actions were open. Today's targets are used throughout.
- **Cost and people:** the board keeps one total a day for each, whenever something on it changes. A day without one, such as any day before this was added, says "Not recorded". Their tables, the loss tree and the Pareto are shown as they are today, and say so.
- **Nothing can be changed in the past.** The panels are locked while an earlier day is shown. Adding an action, or any other change, goes back to today first. In the meeting, the action form's heading goes by the day on show.

[![The board played back to 26 November: a strip of daily statuses above the turntable, with Quality at the front needing action](board-3d-week-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/board.html)

#### The one-minute briefing

**One-minute briefing**, in the 3D view, brings the tiles round in order of urgency and says the main point of each: what needs action first, then what to watch, then what is on target. It starts with the day and what is flagged, and finishes with what to decide. The example takes about a minute.

- **It only says what the board holds:** the status, the figure against its target, the first thing flagged and how many actions are open. It writes nothing of its own.
- **It is shown in large type and read out loud.** Turn the sound off, pause, or go back and next at any time.
- **Only a voice kept on the device is used,** as some browsers' other voices send the words to an online service. Without one it says so, and the briefing is on screen only. How the voice sounds depends on the device.
- Opening a tile's charts, starting the meeting, playing back the week or changing the board ends it.

[![The one-minute briefing: Safety at the front of the turntable, with its main point in large type above](board-3d-briefing-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/board.html)

#### Report from the machine (a mock-up)

**Report from the machine**, in the 3D view, shows how it could feel to scan a code at a station and report a problem from a phone. Choose a station on the phone drawn on the page, say what is wrong, add a note if you like, and send it. The tile it belongs to comes forward with the report on it.

- **It is only a mock-up.** The phone, the codes and the stations are drawn, and the codes cannot be scanned. A real one needs a shared server that every phone and the board can reach, because this board saves in one browser.
- **A report does not change a status,** as nobody has checked it yet. **Raise it as a problem** opens the problem window with the report filled in, which also looks for earlier problems like it.
- Reports are not saved. They go when the mock-up is closed, unless one is raised as a problem.
- It asks for no name, and says to stop and tell someone at once if anyone is hurt or in danger.
- A real one would also need to decide who can send reports, how to stop false ones, and what happens when a phone has no signal.

[![Report from the machine: a phone saying the report was sent, and the Delivery tile showing a jam just reported at station 3](board-3d-report-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/board.html)

#### What if?

**What if?**, in the 3D view, shows what cutting a loss would be worth. Choose a reason from the breakdown log, or all of them, and move the slider. The Delivery tile changes as you move it, with the OEE recorded and the estimate side by side, and the panel says how many more units that is and how big a cut would reach the target. The reasons are listed with the most valuable first.

- **It is an estimate for the latest day, and says so.** The log covers a period, not one day, so its minutes are shared out: the stops logged under availability are taken to explain that day's lost availability, in proportion. Stops that were never logged make the logged ones look bigger than they are.
- **Time won back runs at the day's usual speed and quality.** The extra units only count if there is work to fill the time, and no other step holds the line up.
- **Only OEE and output move.** Nothing on the board links a stop to safety, first pass yield, spending, cover or orders on time, so those stay as they are.
- Reasons with no loss chosen, and quality losses, are left out. Without a day's figures and at least one availability stop in the log, the button is not shown.
- Nothing is saved, and opening the charts, playing back the week or starting the meeting closes it.

[![What if on the 3D view: cutting all logged stops by 60% takes OEE from 77.7% to 86.8%, past the 85% target](board-3d-whatif-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/board.html)

#### Following a problem to its cause

**Follow it to its cause** is on every tile that needs action or watching, and above the charts of any letter you open, in the meeting too. It goes from the figure to the result, and what to expect next, in six steps:

1. **Figure:** the latest value against its target, with the days the problem was raised and the fix went in marked on the chart.
2. **Problem:** what was raised, by whom and when, and any 8D linked to it.
3. **Cause:** the likely causes, the 5 Whys and the root cause.
4. **Fix:** the countermeasure, its owner and due date, and the day it was in place.
5. **Result:** the figure before and after the fix, whether the change is bigger than chance, and whether it is on target now.
6. **Look ahead:** where the figure is heading if nothing else changes, shaded on the chart.

The row at the top shows how far the trail goes. Where a step is missing, the board says so and offers the next thing to do, such as **Start a 5 Whys** or **Mark the fix in place**.

- **Two links make the trail.** A problem can name the daily figure it affects, and a fix can name the problem it was for. Both are optional, and are in the Edit windows. The board never guesses a link. If a fix for the same figure has none, it offers to link it.
- Safety, cost and people have no daily figure to compare, so their trail starts from the tile and cannot show a result unless the problem affects one of the daily figures.
- It is hidden while the week is played back, because the 5 Whys have no dates.

**Have we seen this before?** is on the Problem step, and appears in the problem window as you type a new one. It lists up to three earlier problems that look alike, with the root cause, what was done and whether it worked.

- **It matches words, and shows which ones.** Two problems match when they share at least two telling words. A place with its number, such as station 4, counts as one, and general words such as downtime, target and failure do not count. It cannot tell that two different words mean the same thing, so name the place and the fault in the problem statement.
- It searches the problems on this board, and 8Ds that have no problem of their own. The more a team records, the more use it is.
- **If a closed problem comes back, it asks what the last fix missed.** "Did it work?" answers only where the board has figures from before and after that fix.
- It never copies an old cause into a new problem, because the same symptom can have a different cause.

[![Have we seen this before: a torque problem at station 4 in November matched to one closed in August, with its cause and fix](board-3d-seen-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/board.html)

**Look ahead** says only what the figures can support:

- **With no clear direction,** it gives the range most days should land in, and whether the target is inside it: "Should hold", "Could dip below", "Likely to fall short" or "Not enough as it is".
- **When it is clearly rising or falling,** it says about how many more days of figures it would take to reach the target, or to drop below it, with the likely range. It never looks further ahead than the number of days it has to go on.
- **It counts only the days since the last fix** for that figure, so the jump a fix makes is not mistaken for a trend. It needs 3 days for a range and 6 for a direction, and uses up to 20. With fewer it says "Too early to say".
- It assumes the days so far are typical and that nothing else changes. The ranges are at 95%, so about 1 day in 20 will fall outside, and about 1 time in 20 it will see a direction that is only chance. Use it to decide what to talk about, not as a promise.
- It is for the daily quality and delivery figures only. The board does not predict accidents.

[![Look ahead for first pass yield: 96.8% to 98.0% shaded on the chart for the next 5 days, just short of the 98% target](board-3d-ahead-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/board.html)

[![Following a quality problem to its cause: the third of six steps, with the 5 Whys stepping down to the root cause](board-3d-trail-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/board.html)

### Weekly morale

**Weekly morale**, in the People panels, keeps the team's answer to one question a week: "How was this week?", from 1, very bad, to 5, very good. Ask it on paper with no names, then select **Add a vote** and type how many people chose each answer. The People tile shows the latest score beside the one before.

- **It is anonymous.** The board works out the average and then drops the counts, so neither the board nor its data file shows how the answers were spread. With fewer than 5 answers there is no score, as one person's answer could be guessed: it keeps only how many people answered.
- **It has no target and no red or green,** and it never changes the People status. People soon give the score they think is wanted.
- **It asks what will be done.** Under the chart is what got in the way most, in the team leader's words, and the People actions agreed since. If there are none, it offers to add one.
- In a small team one or two people can move the score, so look for a run of weeks. The tile leaves the score out once it is two weeks old.
- The board saves in one browser, so people cannot vote from their own phones. That would need a shared server.

[![Weekly morale: a line from 1 to 5 by week, the latest score of 3.5, what got in the way and the action agreed since](board-morale-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/board.html)

### Everyday use

Once the board has more than 14 days of figures, the yield, throughput, on-time delivery and OEE charts show the latest 14, and **Weekly** switches them to the average of each week, for up to 13 weeks. A day with no figure (0) is left out of the average. Every day is kept, and the headline figures and statuses are always the latest day's.

**Run the meeting** leads the daily meeting on the whole screen, for a TV, laptop or tablet:

1. **Start** shows the status of each letter, the actions overdue from earlier meetings and what needs attention: costs over budget, tasks with too few qualified people, and countermeasures, 8D steps, kaizen steps and suggestions that are overdue or have no owner. It warns if the board's date is not today. Set the minutes for each letter here (2 to begin with).
2. **Safety, Quality, Cost, Delivery and People** each get their own step, with a timer, the figure that sets the status, what needs attention and the open actions. Add an action with an owner and a due date, mark one done, or start a 5 Whys with the problem filled in. If a letter needs action and has no open action, it asks once before moving on.
3. **Summary** lists the statuses, the actions agreed and finished in the meeting, and what is still overdue. Print it, copy it as text or open it in an email.

On a wide screen the [3D view](#the-board-in-3d) sits beside each step. **Start** shows the five tiles on the turntable; click the front one to go to that letter. Each letter then opens its own charts, one at a time, with **Previous chart** and **Next chart**, next to its figure, actions and timer. They are the board's own panels, so a day on the safety cross can be changed there and then. On a phone or small tablet they come below the actions. **3D view** at the top of the meeting turns it off, for a plain picture of the main chart, and the choice is remembered.

[![The Safety step of the meeting: the figure and the action form on the left, the safety cross in the 3D view on the right](board-3d-meeting-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/board.html)

The actions are kept in the board's action list, and in exports and backups. The summary is not kept once the meeting is closed, so print or copy it first.

The **Action list** gathers every action with an owner or a date in one place:

- **From this board:** the meeting, countermeasures from problem solving, 8D steps, kaizen steps, and suggestions that have a due date or are in progress.
- **From other pages saved in this browser:** the 5S audit, the Process FMEA, Management of Change and the [ISO 9001 gap check](iso9001.md). A page still showing its example has saved nothing, so it adds nothing. Changes rejected or withdrawn before going live are left out. The bowtie, fault tree, Red X and DMAIC pages do not hold actions with an owner and a due date.

It counts what is open, overdue, missing an owner or a date, and finished. Show the open, overdue or finished ones, pick one person or one source, and download what is shown as CSV. Meeting actions can be marked done in the list. The rest have a button that goes to where they are kept, as the list only reads the other pages and never changes them. Overdue means before the board's date. Overdue actions, and other pages' actions with no owner, also come up in the meeting under the measure they belong to.

**Did it work?** checks a fix against the daily figures. Mark the day it was in place and the measure it should improve (first pass yield, on-time delivery, units made, OEE, availability, performance or OEE quality), or select **Did it work?** beside a finished action in the action list. The fix gets a number on that measure's chart, and one of these results:

| Result | What it means |
| --- | --- |
| Better so far | The average is up by more than the usual day-to-day variation |
| Better, and holding | The same, with at least 6 days since and the last 3 still better than before |
| Slipped back | It improved, but the last 3 days are no better than before the fix |
| No clear change | The difference is within the usual day-to-day variation, so it could be chance |
| Worse since | The average is down by more than the usual day-to-day variation |
| Too early to say, or Cannot compare | There are fewer than 3 days of figures after or before the fix |

It compares up to 20 days each side and leaves out the day of the fix and days with no figure (0). The usual variation is judged with Welch's t-test at 95%, which treats each day as separate, so take care where one day's result carries over to the next. It shows that a figure changed, not why; when another fix to a measure on the same chart falls in the same days, it says so. Keep the older rows in the daily figures, as removing them removes the comparison. Fixes that are worse or have slipped back come up in the meeting.

**Money saved** keeps a running total of what improvements are worth. Select **Add a saving**, or **Add saving** beside a fix or a past kaizen, and enter the amount, how often it is saved, what the change cost and the day the saving began.

- **Confirmed or estimate.** A saving is confirmed only when you name who checked it. The total counts confirmed savings; estimates are shown beside it and never added in.
- **So far.** A monthly or yearly saving builds up day by day to the board's date and stops after 12 months, or on the day it stopped if you enter one. A one-off counts in full from its date. One that has not begun counts as nothing.
- **Less cost.** The cost of the confirmed changes is taken off to show whether they have paid back.
- **Did it work?** A saving added from a fix shows that fix's result. If the fix is worse or has slipped back, the meeting asks you to check the saving under Cost; the total does not change until you edit it.

The board adds up the amounts entered; it does not work them out. If two savings come from the same improvement, enter it once, or it is counted twice. The total is also in the meeting summary, using the currency from the board details.

Every panel has an Edit button; the safety cross days and skill levels change when you select them.

The safety cross can also be filled from an incident system's CSV export, such as SafetyQube's list of incidents: Edit on the safety cross, then Import incident export (CSV). You choose the month, and which departments count on the cross and which on the monthly trend (for example, only the line's own department on the trend); the choices are remembered for the next import; each day is marked with its most serious event (an accident as an incident, a hazard or near miss as a near miss), and the date of the last accident before that month is filled in.

The same import fills an "Accidents and near misses by month" panel: bar charts of each month's accidents and near misses (months with none show as 0), with the last 12 months' totals and the last 3 months' accidents against the 3 before.

When the board date moves into a new month, in the board details or with Add today's figures, the cross moves on with it. The marks of earlier months are kept: choose a month with Edit to see them again. An incident marked in an earlier month still counts in the days since last accident.

At the top of the panel, a days since last accident counter counts to the board date from the most recent accident the board knows of (accident dates from the export, incidents on the cross, or the date of the last incident before the cross's month), with that date and the longest run without one; it warns when the records end before the board date or the monthly figures show a later accident.

The cross's days since last recordable incident uses the same count, with the record (the longest run between known accidents) and how many days are left to beat it, and the near miss record: the most near misses reported in a month, against this month's count.

The Safety summary counts this month's incidents and near misses as events, from the incident export or the monthly figures, and says days when it only has the days marked on the cross. It also shows small bars of the last 12 months' near misses, with the target line, and of safety observations where they are recorded, each with the latest month and the average.

The month with the most near misses reported is marked on the near miss chart and named beside it as the near miss record. The longest run of months in a row without an accident is shaded on the accident chart and named beside it, with the current run.

The panel's side column shows days since the last accident, the last 12 months' totals and the targets met; the records, the longest runs and the last 3 months against the 3 before are under "More safety records", which opens when the board is printed.

Targets set in Board details and targets are drawn as dashed lines, with how many of the last 12 months met each: accidents at most so many a month (0 allowed), near misses reported at least so many a month, and safety observations at least so many a month (shown on the Safety summary's observation bars and as months met in the panel).

Safety observations are counted too, beside the charts and in the data table, where the export or the monthly figures record them; an export with no observation type leaves them as not recorded rather than 0.

Its Edit button lets you type or correct the monthly figures by hand, or import a monthly sheet from Excel or CSV, such as the data behind a chart: a column of months with counts beside it. You choose whether each column counts accidents, near misses or safety observations (a heading, or a file name with "near miss" or "hazard" in it, sets the starting choice), so an accident chart and a near miss chart can be imported one after the other; months the sheet does not cover are kept, and a figure it does not have is shown as a dash, not recorded, rather than 0.

Only the dates, event types and departments are read from the file; names are not kept. Data is saved in your browser and can be exported and imported as JSON. "Back up everything" saves one file with the data of every page in this project: the board, Management of Change, FMEA, fault tree, Red X, bowtie, DMAIC, Can we meet demand?, Strategy to shop floor, the evidence dashboard and anything waiting to be sent between them. Restoring it saves a copy of the current data first, then replaces only the pages in the file. The evidence dashboard's change log is included, and restoring it adds an entry to say so. The other portfolio tools are not included. The board reminds you when there has been no backup, or when the last one is two weeks old and something has changed since. It can be put off for a week. The data it opens with is illustrative.

The OEE loss tree splits the gap behind the OEE score into the six big losses: equipment failure and set-up under availability, idling and minor stops and reduced speed under performance, process defects and start-up yield under quality. Each row of the breakdown log has its minutes, how many times it stopped the line, and which loss it is, and the tree adds them up beside each factor's average for the period; rows saved before the loss field existed are placed by their reason's wording, and any that cannot be placed are named.

**Log a stop** on the breakdown Pareto adds the minutes and the number of stops to a reason's totals, so nobody has to add up by hand. A new reason can be typed in, and the board suggests which loss it is. The log holds totals for the period and does not record the day of each stop.

**Start a new period** files those totals with their dates and sets every reason back to 0, so old problems do not blend with new ones. A table compares the periods by minutes a day. From then on the OEE loss tree averages only the days in the new period. The daily figures and charts are not changed.

The breakdown Pareto ranks by minutes or by stops, so many short stops show even when one long failure has the most minutes.

Below the tree, "From score to action" takes the team through five steps: verify the measurement boundary, split the score, rank the losses, observe at the work, and remove the mechanism, with a countermeasure direction for the top loss and a button that starts a fishbone and 5 Whys for it.

[![OEE loss tree: availability, performance and quality each split into two big losses, with minutes and stops, and five steps from score to action](loss-tree-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/board.html#loss)

[![Problem-solving panel with a fishbone diagram and 5 Whys chain, and an 8D tracker with eight step tiles](board-problem-solving-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/board.html#rca)

An AI initiatives panel lists every AI tool used on or for the line. Each one has an SQCDP measure, a stage (idea, pilot, in use, scaled or stopped), whether it does the same work faster, redesigns a process or adds a new capability, and how far it acts on its own. It also records who approved it, when it was risk assessed, who checks what it produces, and a result measured as baseline, target and figure now, with the date finance reviewed the return.

A tool in a pilot or in use that acts on its own without an approver, a risk assessment and a named check is flagged red. A date still to come counts as planned, not done, so a booked risk assessment does not clear the flag. One in use with no baseline, with no in-use date, with no finance review six months after it went into use, or past its review date is flagged amber.

A summary above the table counts how many initiatives change the process rather than speed it up, and how many in use have a measured result and a finance review. Any initiative can raise an 8D, and another once that is closed or for a different problem; each links back to it. Any initiative can also raise a change request: it waits in the browser until the Management of Change page adds it to the register, and the initiative then links to the change by its number. Another can be raised once that change is closed, rejected or withdrawn.

The register is a table on a wide screen and a list of cards on tablets, phones and paper, and it downloads as CSV. A board saved before this panel existed starts with an empty register, not the examples. These checks follow the board's AI and data governance below. The example initiatives are illustrative.

[![AI initiatives panel: a summary of five initiatives and a register showing each one's stage, approval, result and flags](board-ai-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/board.html#ai)

The Related tools panel at the foot of the board links each panel to a fuller tool in the portfolio, and to the problem-solving and risk pages in this repository: the process FMEA, fault tree analysis, Red X search, DMAIC project and bowtie.

[![Related tools panel linking the board to the management operating system, the incident log, SPC, OEE, daily management, skills and kaizen tools, and the FMEA, fault tree, Red X, DMAIC and bowtie pages](board-related-tools-screenshot.png)](https://rmilburn1980.github.io/sqcdp-dashboard/board.html#h-related)

**Work sent between tools:** the board offers to add items sent from the [shift handover](handover.md), the [bowtie](bowtie.md), the [Watermelon check](watermelon.md), [Can we meet demand?](demand.md) and [Strategy to shop floor](strategy.md) as actions. The action list also says what has been sent to another tool but not added there yet.

## Prototype and route to a site rollout

The board is a working single-user prototype. It shows how the SQCDP status rules, the safety cross, the skill matrix and the trend charts fit together, and it is usable as it stands for one line run from one browser. These are its limits and the steps that would take it to a site rollout.

**Limits now:** data is kept in one browser and entered by hand, it covers one line, and there is no sign-in or change history. The safety cross is a visual aid, not an incident record.

**Route to a site rollout:**

1. **Shared data.** Move storage to SharePoint or a small database so every screen shows the same board and nothing is lost when a browser is cleared.
2. **Feeds from existing systems.** Pull output, OEE and downtime from MES or ERP, and cost from finance, so nobody retypes figures that already exist (the [simulated line](line.md) shows how that looks). Each feed has a named owner who checks automated figures before they reach the board. Any tool that reads or summarises the figures, AI included, supports the meeting but does not make safety decisions or sign anything off. This is [Diligence in the 4D framework](https://rmilburn1980.github.io/sqcdp-dashboard/#rm-4d-h).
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

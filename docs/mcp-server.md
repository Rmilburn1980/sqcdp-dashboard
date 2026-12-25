# Ask Claude about your SQCDP data

[Back to the README](../README.md)

A small server that lets Claude read your newest "Back up everything" file and answer questions about it. It uses the MCP standard, which is how Claude connects to other tools. It runs on your own computer.

Questions to try:

- What is overdue, and who owns it?
- What is driving our OEE losses?
- Which FMEA risks still need action?
- Why can't MOC-006 go live yet?
- Prepare a one-page summary for tomorrow's SQCDP meeting.

## Set it up in Claude Desktop

1. Build the extension, which needs [Node.js](https://nodejs.org) 20.3 or later: in the `mcp-server` folder run `npm ci`, then `npm run pack`. It makes `mcp-server/dist/sqcdp-data.mcpb`.
2. Open that file with Claude Desktop, or drag it onto Settings, Extensions, and select Install.
3. Choose the folder your backups are saved in. It starts as Downloads.
4. On the [Production board](https://rmilburn1980.github.io/sqcdp-dashboard/board.html), select "Back up everything", then "Save the backup".

Then ask Claude a question. The newest backup in the folder is always used.

## Keep it up to date by itself

In Chrome or Edge on a computer, the board can save its own backups, so you do not have to:

1. Make a folder for them, such as "SQCDP backups" inside Documents. Browsers do not let a page use the Downloads or Documents folder itself, only a folder inside one.
2. On the Production board, select "Back up everything", then "Choose a folder" under Auto-save, pick that folder and allow the board to save changes.
3. In Claude Desktop, open Settings, Extensions, SQCDP data, and set the backup folder to the same one.

While the board is open, a backup is written a few seconds after anything changes on any page. If you change another page while the board is closed, it is saved the next time you open the board. When you come back the browser may ask for permission again: choose the option to allow it on every visit, or select "Resume auto-save".

## Set it up in Claude Code

After `npm ci` and `npm run build` in `mcp-server`, run this with your own paths:

```
claude mcp add sqcdp --env SQCDP_BACKUP=/path/to/backups -- node /path/to/sqcdp-dashboard/mcp-server/dist/extension/server.mjs
```

`SQCDP_BACKUP` is a folder, or one file. Without it the server looks in Downloads.

## What it can read

| Tool | What it gives |
| --- | --- |
| `sqcdp_overview` | Headline figures from every page, and how old the backup is |
| `sqcdp_open_actions` | Everything still to do on every page, in one list, by owner or overdue |
| `sqcdp_board` | Performance, losses, cost, safety, skills, suggestions, problem solving and AI initiatives |
| `sqcdp_fmea` | Failure modes, highest risk first |
| `sqcdp_changes` | The Management of Change register, or one change in full |
| `sqcdp_fault_tree`, `sqcdp_red_x`, `sqcdp_bowtie`, `sqcdp_dmaic` | Each page's analysis |
| `sqcdp_evidence` | Figures uploaded to the evidence dashboard |
| `sqcdp_search` | Text anywhere in the backup |

## Good to know

- **It only reads.** It cannot change your pages or your backups.
- **Privacy.** The server makes no network connections, but what Claude reads to answer you is sent to Claude like anything else in a chat. That can include names from the skill matrix and action owners, so follow your site's rules on data.
- **It is as current as the backup.** Claude is given the backup's date, and a warning once it is over 14 days old.
- **Example data.** A page still showing its example is not in a backup. If you edited a page without clearing its example first, the example entries are in there too.
- **Missing figures** are given as not recorded, not as 0. The board page shows a missing figure as 0, so the two can differ there.
- **Overdue** in the open actions list is judged against today. The board's 8D panel uses the date on the board.

## How it stays in step with the pages

The build copies the calculations straight out of the pages, so OEE, RPN, Cpk, fault tree and change stage rules are the same code. If a page changes in a way the server cannot follow, the build stops and says which function is missing. `npm test` in `mcp-server` builds the server and checks its answers for the pages' examples; it also runs on every pull request.

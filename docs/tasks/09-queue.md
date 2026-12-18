# Task 09: the tells screen, part 3 (review queue, print sheet, how to read this)

Repo: second-bell. Read first: `src/app.ts`, `src/state.ts`, `src/view-detail.ts`, `src/model.ts`, `web/style.css`, `web/index.html`. TypeScript compiles `src/*.ts` to `web/*.js` (`npm run build`). `python serve.py --port 9181` serves the page.

## Goal
Add the review queue, a print sheet and a "How to read this" fold. A coach adds rounds from the detail panel, sees them in a queue, and prints one sheet with a question for each round.

## Files
- New: `src/view-queue.ts` exporting `renderQueue(state, data): string`, `renderSheet(state, data): string`, `renderMethod(data): string`
- New: `src/queue-parts.ts` (pure helpers) and `tests/queue.test.mjs`
- Change: `src/app.ts` (wire it in), `web/style.css` (append; keep earlier rules), `web/index.html` only if a new landmark is needed
- Add to `package.json`: `"test:queue": "npm run build && node --test tests/queue.test.mjs"`
- Do not touch `src/model.ts`, `analysis/`, `serve.py`, `public-data/`.

## Review queue (`#queue`, a section after `#detail` on narrow screens and under it on wide ones)
Heading `Review queue` with the count. Empty: `Add rounds from a tell to build your review list.` Otherwise a list ordered by team, map, tell, date: each item `{date} against {opp} · game {number}, round {round} · planted at {site}` plus the tell sentence in small type, `hit` or not as the words `followed the tell` / `did not follow`, and a `Remove` button (`data-unqueue="{key}"`). Buttons `#print-sheet` `Print the review sheet` (calls `window.print()`) and `#clear-queue` `Clear the queue`. The queue lives in `state.queue`; also keep it in `sessionStorage` under `second-bell-queue` (try/catch: storage may be blocked) and restore it on load only when every item has the expected fields.

## Print sheet (`#sheet`, hidden on screen, the only thing printed)
`renderSheet`: title `Second Bell review sheet`, the date, one section per tell in the queue: the tell sentence, `usualWords`, `chanceLineFor`, then a table `# | Date | Opponent | Game | Round | Planted at | Followed | What do we see?`; the last column is an empty box 36mm wide. Under each tell one question line: `Why did the rounds that did not follow go to another site?` when the tell has queued rounds with hit false, and `What do the rounds that followed have in common?` when it has queued hits. At the bottom: `Counts come from {counts.rounds} rounds of professional play. A tell is a lead to check on film, not a rule.` Print CSS (`@media print`): hide everything except `#sheet`, white paper, black ink, 12pt, tables with 1px borders, `page-break-inside: avoid` on a tell section, A4 and Letter safe margins (`@page { margin: 14mm }`). The sheet must fit on one page for up to 6 rows per tell.

## How to read this (`details.method`)
`<summary>How to read this</summary>` and:
- `What a tell is`: a short paragraph: a thing a team does in the first 20 seconds that predicts the bomb site. Three kinds of signal: used at all, used before 8 seconds or between 8 and 20 seconds, and cast from one of nine areas of the map.
- `Grades`: the four `gradeInfo` texts in a list.
- `Is it real or chance?` A table with the four bars and, for each, `Real` and `By chance (mean)` from `tells.shuffle` and again from `tells.shuffleWithoutZones` (time signals only), then one sentence: `We shuffle the plant sites inside each team and map {trials} times and count how many tells that strong appear. If real counts sit far above the chance counts, the tells are not luck.`
- `What we left out`: `Rounds with no plant, overtime rounds and rounds with a pause or a feed gap are not counted. {report line items}` where the report items come from `tells.report` as a list `name · count`.
- `Limits`: `A tell shows a link, not a reason. Teams change habits between patches. Check the rounds on film before you act.` 
- A link line: `Data notice` pointing to `public-data/DATA-NOTICE.md` (relative link).

## Behaviour
- Add and remove update the queue count, the list and `#updates` (`Removed round 5`, `Queue cleared`). `#clear-queue` asks nothing (the queue is small and easy to rebuild). Keep focus sensible after remove (move to the next remove button or the heading).
- `afterprint` needs no handler.

## Tests first
`tests/queue.test.mjs` imports `../web/queue-parts.js`. Export and test: `sortQueue(items)` (team, map, tell, date, sid, number, round), `groupByTell(items)` -> `[{tell, team, map, items}]`, `queueFromJson(text)` (returns `[]` on bad JSON, drops items missing fields), `questionsFor(items)` (the two question rules above).

## Done when
`npm run build` clean; all JS tests and Python tests pass; start the server, fetch `/` and `/queue-parts.js` and confirm 200 (stop the server by process id). Only the listed files change.

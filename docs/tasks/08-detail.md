# Task 08: the tells screen, part 2 (the detail panel)

Repo: second-bell. Read first: `src/model.ts`, `src/state.ts`, `src/app.ts`, `src/view-detail.ts` (a stub), `web/style.css`, and the real `public-data/tells.json` and `public-data/maps.json` (a few lines only). TypeScript compiles `src/*.ts` to `web/*.js` (`npm run build`). `python serve.py --port 9181` serves the page. Tests: `npm run test:model`, `npm run test:state`, Python tests.

## Goal
Fill `renderDetail(state, data)` in `src/view-detail.ts`. When a tell is selected, the right panel shows the evidence behind it: the site split with and without the signal, two time strips (one round where the tell held, one where it did not), a map of plant spots and the cast area, and the list of rounds. The coach can add rounds to a review queue (the queue panel and print sheet come in the next task).

## Files
- Overwrite: `src/view-detail.ts`
- Change: `src/app.ts` (add the click handlers below), `web/style.css` (append the detail styles; keep earlier rules)
- New: `src/detail-parts.ts` (pure helpers you can test) and `tests/detail.test.mjs` (Node test runner)
- Add to `package.json`: `"test:detail": "npm run build && node --test tests/detail.test.mjs"`
- Do not touch `src/model.ts`, `src/state.ts` (except to read), `analysis/`, `serve.py`, `public-data/`.


## Fix these three things first (found on the screenshot of the finished part 1)
1. The two `Our tells` buttons have the same text. Label each with its team: `Our tells: Cloud9` and `Our tells: Cloud9 GC` (use the team label from `teamList`).
2. The selected tell card (`button.tell[aria-pressed="true"]`) is filled solid cyan and the small text on it cannot be read. Keep the card dark: use `background: #16384a`, a 4px `--accent` left border and a 1px `--accent` outline; keep all text in the normal ink colours.
3. Numbers of 1000 or more need a thousands separator in the data line: `13,659 rounds` (use `toLocaleString('en-US')`).

## What the panel shows (in this order; ids and classes are used by tests)
When `state.selected` is null or the group is missing: `<p class="empty">Pick a tell on the left to see the rounds behind it.</p>`.
1. `header.detail-head`: `h2` = `tellSentence(...)`, the grade chip, `chanceLineFor(...)` text, and `holds`/not text: `Holds when any one series is removed.` or `Depends on one series. Treat it as a lead.`
2. `section#site-split`, heading `Where they plant`. For each site letter in `group.siteSplit` (sorted): a row with the letter, a bar `Usual` (width = `siteSplit[letter] / group.rounds`) with the text `{count} of {group.rounds}`, and a bar `With this signal` (width = rows with the signal that went to that site / `tell.rounds`) with the text `{count} of {tell.rounds}`. The tell's site row has class `is-tell`. Bars use `div.bar > i` with an inline `style="width:NN%"`; give each bar an `aria-label` that says the same as the text.
3. `section#strips`, heading `Two rounds, side by side`. Two strips (`figure.strip-fig`): `A round where it held` from `tell.examples.hit` and `A round where it did not` from `tell.examples.miss`. A strip is a 20 second ruler: ticks at 0, 5, 10, 15, 20 with labels `0 s` ... `20 s`; the 8 second line is marked when the tell is a band tell (and the early or mid part is shaded: early is 0 to 8 s, mid is 8 to 20 s); each use in `examples.*.uses` is a marker at `stripPercent(ms)` percent with a label `Agent's Ability`, class `use`, and class `signal` when it is the tell's agent and ability. Avoid label overlap: stagger labels over 3 rows by index. Caption under each: `{date} against {opp} · game {number}, round {round} · planted at {site}`. When `examples.miss` is null show `<p class="note">Every round with this signal went to {site}.</p>` instead of the second strip.
4. `section#map`, heading `Plant spots on {Map}`. An inline SVG (viewBox 0 0 480 480, `role="img"`, `aria-label`): the density picture from `maps[map].density` (merge cells in a row into one `rect`; fill `#64e5e3` at opacity `min(0.5, 0.08 + 0.45 * sqrt(count / max))`), the callouts with region Site or Spawn as text labels (halo stroke in the page colour), the plant dots from `maps[map].plants` (radius 2.4) coloured by nearest site (site centres come from `data.tells.sites[map]`: convert each centre to normalised numbers with `maps[map].bounds`: `nx = (x - min.x) / (max.x - min.x)`, `ny = (y - min.y) / (max.y - min.y)`; then nearest by straight distance in normalised space), the three or two site letters big at their centres, and for a `zone` tell a translucent rectangle over the 3 by 3 zone of the cast. A point `(nx, ny)` is drawn at screen `x = ny * 480`, `y = (1 - nx) * 480`. The zone `[gx, gy]` is in the same normalised space as origins: it covers `nx` from `gx/3` to `(gx+1)/3` and `ny` from `gy/3` to `(gy+1)/3` (convert the rectangle with the same screen rule). Site colours: A `#64e5e3`, B `#ffc480`, C `#ff8fa3`. A legend under the map. Caption: `Dots are every plant by any team on this map. The marked area is where the cast came from.` (omit the second sentence when there is no zone).
5. `section#rounds`, heading `Rounds with this signal`. Two tables: `Rounds that followed the tell` (hits) collapsed in a `<details>`, and `Rounds that did not` (misses) open. Columns: a checkbox `input[type=checkbox][data-queue="{queueKey(row)}"]` (checked when in `state.queue`; `aria-label` `Add round {round} against {opp} to the review queue`), Date, Opponent, Game, Round, Planted at. Buttons: `#queue-misses` `Add the rounds that did not follow to the review queue`, `#queue-all` `Add all rounds`.

## `src/detail-parts.ts` (pure, tested)
Export: `siteBars(group, tell)` -> `[{site, usual, usualN, withSignal, withN, isTell}]` (fractions 0 to 1); `stripMarkers(example, tell)` -> `[{label, left, row, signal}]` (left in percent, row 0 to 2); `nearestSite(point, centres)` -> letter; `zoneRect(zone)` -> `{x, y, w, h}` in a 480 box; `plantColour(letter)`.

## Behaviour (in `src/app.ts`)
- Checkbox change toggles the round in `state.queue` (build the `QueueItem` from the row, the group and the tell: `tell` is the `tellSentence`). `#queue-misses` adds every row with `hit === false`; `#queue-all` adds all. Update the checkboxes without losing scroll or focus; announce `Added {n} rounds to the review queue`.
- Selecting another tell keeps the queue.

## Look
Reuse the tokens of the page. Strips: a dark track `#0a1520` with a 1px `--line` border, 56px tall plus label rows; signal markers in `--accent` with a 2px stem; other markers in `--quiet`; the early band shaded `#64e5e320`. Bars: 14px high, track `#0a1520`, fill `--accent` for the tell's site and `--quiet` for the others; "Usual" bars in `--line`. Tables: tabular numbers, 44px row height for the checkbox column hit area, zebra with `#ffffff08`. Everything fits at 320px wide with no sideways scroll (tables scroll inside their own box with `overflow-x: auto` and a visible focus ring on the box, `tabindex="0"`).

## Tests first
`tests/detail.test.mjs` imports `../web/detail-parts.js`. Test `siteBars` fractions and `isTell`, `stripMarkers` (position of 4200 ms is 21, rows stagger 0,1,2,0, `signal` flag), `nearestSite`, `zoneRect([2, 0])` against the screen rule, `plantColour`.

## Done when
`npm run build` clean; `test:model`, `test:state`, `test:detail` and the Python tests pass; start the server, fetch `/` and `/detail-parts.js` and confirm 200 (stop the server by process id). Only the listed files change.

# Task 07: the tells screen, part 1 (shell, lead finding, pickers, tell list)

Repo: second-bell. TypeScript compiles `src/*.ts` to `web/*.js` (`npm run build`). Python serves `web/` and `public-data/` (`python serve.py --port 9181`; the page loads `public-data/tells.json` and `public-data/maps.json` with relative URLs). Python tests: `python -m unittest discover -s tests`. Model tests: `npm run test:model`.

## Goal
Replace the old screen. The first thing a coach reads is a real finding. Build the shell, the lead finding, the team and map pickers, the grade filter and the tell list. A later task adds the detail panel, the review queue and the print sheet. Use `src/model.ts` for all words and ordering (read it first: `loadData`, `featuredTell`, `teamList`, `mapsFor`, `groupFor`, `sortedTells`, `tellSentence`, `usualWords`, `gradeInfo`, `chanceLineFor`, `signalWords`, `title`).

## Files
- Overwrite: `src/app.ts`, `web/index.html`, `web/style.css`
- New: `src/view-detail.ts` exporting `renderDetail(state: State, data: Data): string` that returns `""` for now (the next task fills it) and `src/state.ts` exporting the `State` type (below)
- Delete: `web/light-table.svg` only if nothing uses it afterwards; keep `web/mark.svg`
- Do not touch `src/model.ts`, `analysis/`, `serve.py`, `public-data/`.

## Real data
Look at the real `public-data/tells.json` and `public-data/maps.json` (small totals; read a few lines only). 140 groups, 38 teams, 13 maps. The strongest tell today: "When Neon's Fast Lane before 8 s, Teevee plants at Lotus A 15 times in 16."

## State (`src/state.ts`)
```ts
export type State = {
  team: { team: string; circuit: string } | null
  map: string | null
  minGrade: 'watch' | 'likely' | 'proven'   // default 'likely'
  kind: 'all' | 'when' | 'where'            // default 'all'. when = kind any or band, where = zone
  selected: number | null                   // index in the visible tell list
  queue: Record<string, QueueItem>          // used by the next task; keep the type
}
export type QueueItem = { key: string; team: string; map: string; tell: string; sid: string; number: number; round: number; date: string; opp: string; site: string; hit: boolean }
```
## Page (ids and classes are used by tests; keep them)
1. `<header class="top">`: the mark (`mark.svg`), the name `Second Bell`, the line `Opening tells: what a team's first 20 seconds give away.`, and a small line from the data: `{rounds} rounds · {series} series · {range[0] year} to {range[1] year}` (`counts` and `range` in `tells.json`).
2. `<section id="lead" class="lead">`: small label `Strongest tell in the data`, then the finding sentence (`tellSentence`) as a big heading `h1` with class `finding`, then `usualWords`, then `chanceLineFor(data.tells, tell)`, then the button `Open this tell` (id `open-lead`). This is the first text on the page after the header. It must show real numbers on load.
3. `<section class="controls">`: label+`select#team` with `optgroup`s "Our teams", "Teams that faced Cloud9", "Other teams" (use `teamList` order: it puts Cloud9 teams first; group the rest: teams that faced Cloud9 are not marked in `tells.json`, so use two groups only: "Cloud9" for Cloud9 teams and "All teams"); a group of two buttons `Our tells` for each Cloud9 team that has groups (ids `self-0`, `self-1`; `aria-pressed` shows which is active); label+`select#map` listing `mapsFor` with the tell counts in the option text (`Lotus · 2 tells`); a radio group `#grade` (`Strong and up`, `Likely and up`, `All`) mapping to minGrade proven, likely, watch; a radio group `#kind` (`All signals`, `When`, `Where from`).
4. `<section id="tells">`: heading `{Team} on {Map}`, meta line `{rounds} attack rounds · {site split like "A 12 · B 8 · C 27"}`; `ol.tell-list` with one `li > button.tell` per visible tell: grade chip (class `grade g-{grade}` with `gradeInfo(grade).label`), `tellSentence`, a small line `{series} series · {usualWords short: "usual {x}%, with signal {y}%"} · holds when a series is removed` (only when `holds`). `aria-pressed` on the selected one. When there are none: `No tell found for {Team} on {Map} at this bar. Their opening does not give away the site.` and, if hidden tells exist at a lower bar, a button `Show {n} lower tells` (id `lower`).
5. `<div id="detail">` containing `renderDetail(state, data)`.
6. `<footer>` with the Riot line exactly as in the old file (keep the text: "Second Bell isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.").
7. A visually hidden live region `#updates` (`role="status"`) that says what changed (`"Showing 3 tells for Teevee on Lotus"`).
The words "invented", "practice", "sample" and "demo" must not appear anywhere in the page text.

## Behaviour
- On load: `loadData(fetch)`; show `Loading the tells…` in `#app` until done; on failure show `The data could not be loaded. Reload the page.` with a `Reload` button (role alert).
- Initial state: from the URL hash if valid (`#team=Teevee&circuit=GC&map=lotus&tell=0&grade=likely&kind=all`; ignore bad values), otherwise the featured tell's team and map with `selected` set to its index in the visible list (adjust minGrade down if needed so it is visible).
- Changing team picks that team's best map (most tells) and selects the first tell. Changing map, grade or kind keeps the team, resets `selected` to the first visible tell (or null). Clicking a tell selects it. `Open this tell` selects the featured tell and scrolls the detail into view (`scrollIntoView({block: 'start'})`; with `prefers-reduced-motion` use no smooth scrolling).
- Every change writes the hash with `history.replaceState` and updates `#updates`. Keep focus on the control that was used after a rerender (re-focus by id).
- Event handling by delegation on `#app`; escape every inserted string (copy the `esc` helper idea from the old file in git history: `&`, `<`, `>`, `"`, `'`).

## Look (Second Bell: a dark recording desk)
Tokens in `:root`: `--paper:#0c1824; --panel:#112334; --ink:#eff8fb; --quiet:#aac1d0; --line:#324759; --accent:#64e5e3; --on:#10252c; --gold:#ffc480`. Font stack `Bahnschrift, "Arial Narrow", system-ui, sans-serif`; `font-variant-numeric: tabular-nums` on numbers. Body background: the paper colour with a soft radial glow top right (`radial-gradient(ellipse at 85% 0, #173446, transparent 60%)`). Page width `max-width: 1280px`, padding `clamp(16px, 3vw, 40px)`. The lead heading `font-size: clamp(1.7rem, 3.2vw + 0.6rem, 2.9rem)`, tight line height, `text-wrap: balance`. Cards use `--panel`, a 1px `--line` border, 10px radius. Grade chips: strict is filled `--accent` with `--on` text; proven is an `--accent` outline; likely is a `--gold` outline; watch is a `--line` outline with `--quiet` text. Layout: from 980px wide the tells section (left, 460px) and `#detail` (right, rest) sit side by side with the detail sticky at the top (`position: sticky; top: 16px`); below 980px they stack. Every button and select at least 44px high, 16px from the screen edge, 12px gaps between controls, text never leaves its box (`overflow-wrap: anywhere` on long names). Visible focus ring: `outline: 3px solid var(--accent); outline-offset: 2px`. Text contrast at least 4.5 to 1. `@media (prefers-reduced-motion: reduce)` turns off transitions.

## Tests first
Add `tests/state.test.mjs` (Node test runner) that imports the pure helpers you export from `web/state.js`: `parseHash(text)` and `writeHash(state)` and `visibleTells(group, state)` (apply `minGrade` through `sortedTells` and the `kind` filter). Test: hash round trip, bad values ignored, `kind: 'when'` keeps any and band, `kind: 'where'` keeps zone, `minGrade` filter. Add the script `"test:state": "npm run build && node --test tests/state.test.mjs"` to `package.json`.

## Done when
`npm run build` is clean; `npm run test:model` and `npm run test:state` pass; Python tests pass; run `python serve.py --port 9181` yourself and fetch `/`, `/app.js`, `/public-data/tells.json` with a short script to confirm each answers 200 (stop the server afterwards by its process id). Only the listed files change.

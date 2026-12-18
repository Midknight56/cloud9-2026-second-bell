# Task 11: labels on the strips and on the map

Repo: second-bell, branch task/labels. The failing test is already in `tests/flows.mjs` (section "Labels"). Run it with `node tests/flows.mjs` (set `PYTHON_EXE` to the Python path; `npm run build` first). It must fail first, then pass. Silent: headless, no window.

## Goal
1. In "Two rounds, side by side" the ability labels above each time strip overlap and are cut. No label may overlap another or be cut, at 1440 px and at 390 px.
2. On "Plant spots on {Map}" the site letters sit on top of the plant dots, and map names such as "A Site" are clipped at the map edge. Every label must be inside the map, readable and not on a plant dot. This must hold on every map that has tells.

## Files
`src/view-detail.ts`, `src/detail-parts.ts`, `tests/detail.test.mjs`, `web/style.css` (append; keep earlier rules), compiled `web/*.js`. Change nothing else.

## Strips
Remove the floating labels over the strip. Keep the thin markers on the track (signal marker in the accent colour, others in the quiet colour). Under each strip add `<ol class="strip-legend">`: one `<li>` per use, sorted by time, text `{n}. {Agent}'s {Ability} at {s} s` (one decimal, drop a trailing .0); the item for the tell's own ability has class `signal`. Put the same number `n` as a tiny digit above its marker only when it cannot touch another digit: keep it simple and skip digits on the strip if you cannot guarantee that. The legend is a list that wraps inside its figure (`display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 4px 12px`), never wider than the figure. Keep `aria` text. The test looks at every `.use-label` and every `.strip-legend li` inside a `.strip-fig`: all inside the figure box and none intersecting. Add a pure helper `legendItems(example, tell)` to `src/detail-parts.ts` (returns `[{n, text, signal}]`) and test it in `tests/detail.test.mjs`.

## Map
- Draw order: density, cast area, plant dots, then labels on top.
- Site letters: for each site centre choose a label position by trying positions on rings of radius 30, 44, 58 and 72 around the centre (8 directions each, nearest ring first, directions toward the middle of the map first). A position is accepted when the label box (circle badge of radius 13 with the letter, class `map-site-label` on the `<g>`) lies fully inside 14 to 466 on both axes, no plant dot lies within 16 of the badge centre, and it does not intersect an accepted label. Draw a thin leader line from the badge to the site centre when the badge is more than 20 away. Put this placement in `src/detail-parts.ts` as a pure function `placeLabels(centres, dots, size)` and test it (inside the box, clear of dots, no overlap, deterministic, falls back to the first in-bounds position if none is clear).
- Spawn names (callouts whose region is "Spawn"): class `map-callout`, `font-size: 11px; font-weight: 700`, halo stroke; estimate the text width as `6.4 * characters` and clamp the text so the whole box lies inside 6 to 474 (use `text-anchor: start` with the clamped x). Do not draw callouts whose region is "Site" (the letters replace them). A spawn label must not touch a plant dot or another label: if it does, move it up or down by 14 until it does not (max 6 steps).
- The legend under the map stays.

## Tests
The flow test is the main test. Keep `npm run test:detail`, `test:model`, `test:state`, `test:queue` and the Python tests green.

## Done when
`node tests/flows.mjs` passes (it checks all maps with tells at 1440 and 390 px) and the unit tests pass.

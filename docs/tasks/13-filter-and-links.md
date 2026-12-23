# Task 13: the filter text, and links in an open tab

The fault hunt of task 12 found two more faults. Fix both. Small changes only: no new colour, size or position, no new dependency, no change in `public-data/`.

## Fault 1: the type filter hides a tell and the page says there is none

`src/app.ts`, about line 187. With the filter `When` or `Where from` the list can be empty while the same team and map has a tell of the other type at the same strength. The page then says "Their opening does not give away the site." That is wrong.

1. In `src/state.ts` add `export function hiddenByKind(group: Group, state: Pick<State, 'minGrade' | 'kind'>): number`. It returns how many tells at this strength the type filter hides: `visibleTells` with `kind: 'all'` minus `visibleTells` with the state's kind. For `kind: 'all'` it returns 0.
2. In the empty text of `src/app.ts`, when `hiddenByKind` is above 0, show this text in place of today's: `No tell of this type for <team> on <map> at this bar. The type filter hides <n> other tells.` (for one: `1 other tell.`). Under it show a button with `id="all-types"` and the text `Show all types`, with the same markup as the existing `#lower` button. The button sets `kind: 'all'` and `selected: null` and then works as the `#lower` button does.
3. When `hiddenByKind` is 0 keep today's text and today's button.

## Fault 2: a second link in the same tab does nothing

`src/app.ts` has no `hashchange` listener. A person who pastes another share link into the tab that shows the page sees no change.

1. Add a `hashchange` listener. When `location.hash` differs from `writeHash(state)`, read the state from the link in the same way as `initialState(data)` does (the saved queue stays) and render.
2. The app writes the address with `history.replaceState`. That does not fire `hashchange`, so there is no loop. Do nothing before the data is loaded.

## Tests first. Show each one fail, then make it pass

1. `tests/state.test.mjs`: `hiddenByKind` with the group in that file. `when` at `likely` hides the zone tell (1). `where` at `likely` hides two. `all` hides 0. At `proven` the zone tell is under the bar, so `when` hides 0.
2. `tests/flows.mjs`, on the real data: search `public-data/tells.json` for a team and map where one type has no tell at `likely` and the other type has one. Open its link. The text holds "The type filter hides" and does not hold "does not give away". Press `#all-types`. The list now has at least one row.
3. `tests/flows.mjs`: with the page open, set `location.hash` to the link of another team in the same tab, with no reload. The heading `#tells-heading` then names the other team.

## Done when

`npm run build`, then `node --test tests/model.test.mjs tests/state.test.mjs tests/detail.test.mjs tests/queue.test.mjs` and `node tests/flows.mjs` pass. Do not commit. Do not run git.

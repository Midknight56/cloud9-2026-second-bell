# Task 06: the data model for the tells screen (TypeScript, no DOM)

Repo: second-bell. TypeScript 5.9 compiles `src/*.ts` into `web/*.js` with `npm run build` (see `tsconfig.json`; module ES2022). Node 24 runs the tests.

## Goal
Add `src/model.ts`: types for the two data files and pure functions that turn them into coach words. No DOM, no fetch inside the functions (only `loadData` takes a fetch function). The screen code (a later task) will only call these functions.

## Files
- New: `src/model.ts`
- New: `tests/model.test.mjs` (Node's built-in test runner; it imports `../web/model.js` after `npm run build`)
- Change: `package.json`: add the script `"test:model": "npm run build && node --test tests/model.test.mjs"`. Change nothing else in it.
- Do not touch `src/app.ts` yet. If `npm run build` fails because of it, tell the lead; do not edit it.

## The data (already written by the Python side; the shapes are exact)
`public-data/tells.json`:
```
{"bars":[{"name":"watch","minRounds":8,"minShare":0.75,"minLift":0.25}, ... "likely","proven","strict"],
 "shuffle":{"watch":{"real":388,"chance_mean":100.5,"chance_max":120,"trials":200}, ... same for "likely","proven","strict"},
 "groups":[{"team":"Teevee","teamId":"123","circuit":"GC","map":"lotus","rounds":47,"siteSplit":{"A":12,"B":8,"C":27},
   "tells":[{"agent":"neon","ability":"fast-lane","kind":"band","band":"early","zone":null,"site":"C","hits":15,"rounds":16,"share":0.9375,"usual":0.51,"lift":0.43,"series":5,"grade":"strict","holds":true,
     "rows":[{"sid":"2748743","number":1,"round":5,"date":"2025-01-16","opp":"LOUD","site":"C","hit":true}],
     "examples":{"hit":{"sid":"..","number":1,"round":5,"date":"..","opp":"..","site":"C","uses":[{"agent":"neon","ability":"fast-lane","ms":4200}]},"miss":null}}]}],
 "sites":{"lotus":{"centers":[[7736,5557],...],"letters":["A","B","C"],"counts":[..]}},
 "report":{}, "generated":"2026-12-18", "range":["2025-01-16","2026-11-30"],
 "counts":{"rounds":13659,"plantedRounds":..,"series":..,"teams":..,"groups":..}}
```
`kind` is "any" (used in the first 20 s), "band" (`band` is "early" for before 8 s, "mid" for 8 to 20 s) or "zone" (`zone` is `[gx, gy]`, each 0 to 2, a 3 by 3 grid over the map picture). `public-data/maps.json`:
```
{"lotus":{"bounds":{"min":{"x":..,"y":..},"max":{"x":..,"y":..}},"callouts":[{"name":"A Site","region":"Site","super":"A","nx":0.41,"ny":0.77}],
  "zones":["A Main", ... 9 labels, index gy*3+gx],"density":{"size":48,"cells":[...2304 counts]},"plants":[[0.5,0.7],...]}}
```
Map pictures: screen x is `ny` and screen y is `1 - nx` (this is the orientation of the in-game minimap).

## Types and functions (names exact)
- Types: `Bar`, `Shuffle`, `Tell`, `Group`, `TellsFile`, `MapEntry`, `MapsFile`, `Data` (`{tells: TellsFile, maps: MapsFile}`).
- `loadData(fetchFn: (url: string) => Promise<{ok: boolean, json(): Promise<unknown>}>): Promise<Data>`: fetches `public-data/tells.json` and `public-data/maps.json` (relative URLs, no leading slash). Throws an Error with the message `"Could not load " + url` when a response is not ok. Checks `groups` and `bars` are arrays and `shuffle` is an object; otherwise throws `"Unexpected data shape"`.
- `title(s)`: "kay/o" gives "Kay/O", "fast-lane" gives "Fast Lane", "lotus" gives "Lotus".
- `signalWords(tell, map: MapEntry | undefined)`: the signal in coach words: kind "any": `Neon's Fast Lane in the first 20 s`; kind "band" early: `Neon's Fast Lane before 8 s`; band mid: `Neon's Fast Lane between 8 and 20 s`; kind "zone": `Neon's Fast Lane from B Main` (label is `map.zones[gy * 3 + gx]`; when the map or label is missing use `zone 2 of 9` style: `from zone {gy*3+gx+1} of 9`).
- `tellSentence(group, tell, map)`: `When {signalWords}, {team} plants at {Map} {site} {hits} times in {rounds}.` Example: "When Neon's Fast Lane before 8 s, Teevee plants at Lotus C 15 times in 16." (Keep that exact grammar; the words "When" and the comma are part of the sentence.)
- `usualWords(group, tell)`: `Usual share of {site}: {round(100*usual)}%. With this signal: {round(100*share)}%.`
- `gradeInfo(grade)`: `{label, order, text}`: strict gives `{label: "Very strong", order: 3, text: "At least 12 rounds, 85% to one site, 35 points above the usual share."}`; proven gives "Strong", 2, "At least 12 rounds, 80% to one site, 30 points above the usual share, and it holds when any one series is removed."; likely gives "Likely", 1, "At least 10 rounds, 80% to one site, 30 points above the usual share."; watch gives "Watch", 0, "At least 8 rounds, 75% to one site, 25 points above the usual share."
- `chanceLine(shuffle, grade)`: `Tells this strong in the data: {real}. By chance: about {round(chance_mean, 1 decimal, drop a trailing .0)}.` Example "Tells this strong in the data: 13. By chance: about 4.2." Uses `shuffle[grade]`. For grade "proven" the bar is "proven" (a demoted tell has grade "likely").
- `teamList(data)`: list of `{team, circuit, label, groups, tells}` for teams that have a group; `label` is `team` plus ` (GC)` when circuit is "GC"; Cloud9 teams (name contains "cloud9", case insensitive) first, then the rest by team name. `tells` counts tells with grade strict or proven.
- `mapsFor(data, team, circuit)`: the maps that team has groups on, as `{map, rounds, tells, best}` sorted with the most tells first (strict and proven count), then rounds, then name; `best` is the grade of the best tell or null.
- `groupFor(data, team, circuit, map)`: the group or undefined.
- `sortedTells(group, minGrade = "watch")`: tells with `gradeInfo(grade).order >= gradeInfo(minGrade).order`, sorted by grade order (high first), then `lift`, then `hits`, then agent and ability.
- `featuredTell(data)`: the strongest tell of the whole file as `{group, tell}`. Prefer "when" tells (kind "any" or "band") over "where" tells (kind "zone"), because a coach reads time as the real tell. Order: tells of kind any or band first, then zone; inside that, Cloud9 teams first only when they have a strict or proven tell of that kind; then highest grade order, then hits, then lift. Return undefined when there are no tells.
- `rowsByHit(tell)`: `{hits: Row[], misses: Row[]}` in the order given.
- `queueKey(row)`: `sid + "/" + number + "/" + round`.
- `stripPercent(ms)`: position of a use on a 20 second strip as a percentage (0 to 100, clamped, one decimal).
- `plantPoints(map, group)`: not needed.

## Tests first (`tests/model.test.mjs`, synthetic data only, no real match data)
Build a tiny `Data` in the test (one Cloud9 group, one other group, one map with 9 zone labels). Test: `title`, each `signalWords` kind (including the fallback), `tellSentence` exact text above, `usualWords`, `gradeInfo` for all four, `chanceLine` (`chance_mean: 4.25` gives "about 4.3"; 4 gives "about 4"), `teamList` order (Cloud9 first, GC label), `mapsFor` order, `sortedTells` order and `minGrade`, `featuredTell` prefers a band tell over a zone tell of the same grade, and Cloud9 when it has a strict or proven one of that kind, `queueKey`, `stripPercent(4200)` is 21, `stripPercent(25000)` is 100, `loadData` with a fake fetch (ok and not ok and wrong shape).

## Done when
`npm run test:model` passes; the earlier Python tests still pass; only the files listed change.

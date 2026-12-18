# Task 03: find opening tells and test them against chance

Repo: second-bell. Python 3.12. Tests: `python -m unittest discover -s tests`

## Goal
Add `analysis/tells.py`. For each attacking team and map, it finds opening signals (utility used in the first 20 seconds) that predict which bomb site the team plants at. It then runs a shuffle test so every tell can show how many tells that strong appear by chance.

A "tell" in coach words: "When Neon uses Fast Lane before 8 s, Teevee plants at the same Lotus site 15 times in 16."

## Files
- New: `analysis/tells.py`
- New: `tests/test_tells.py`
- Change nothing else. Do not read or write real match data. Tests use synthetic rounds only.

## Inputs (pure data, no file reading in this module)
- `rounds`: list of dicts as `analysis.reader.series` returns them: keys `sid`, `gid`, `rid`, `round`, `number` (game number), `date`, `map` (lower case), `circuit` ("VCT" or "GC"), `teams` (list of `{id, name, side, ...}`; `side` is "attacker" or "defender"), `uses` (list of `{team, agent, ability, ms, origin, quality}`; `origin` is `[x, y]` with both between 0 and 1, or None; `quality` is "ok" for a usable origin).
- `plants`: dict `{(sid, gid, rid): fact}` where fact has `plantMs`, `x`, `y`, `winner` (as `analysis.plants.plant_facts` returns).
- `sites`: dict as `analysis.sites.build_sites` returns: `{map: {"centers": [[x,y],...], "letters": [...], "counts": [...]}}`. Use `analysis.sites.site_of(sites[map], x, y)` to get the letter of a plant.

## Algorithm (follow exactly)
1. Build attack rows. A round counts only if its map is in `sites`, the round has a plant with x and y, and exactly one team has side "attacker". Group rows by `(attacker team id, attacker team name, map, circuit)`. Each row: `sid`, `gid`, `rid`, `round`, `number`, `date`, `opp` (other team's name), `site` (letter), `won` (plant fact winner equals the attacker id), `uses` (the attacker's uses with `ms < 20000`), `signals` (set).
2. Signals of a row, from the attacker's uses with `ms < 20000`:
   - `("any", agent, ability)`
   - `("band", agent, ability, "early")` when ms < 8000, else `("band", agent, ability, "mid")`
   - `("zone", agent, ability, gx, gy)` only when `quality == "ok"` and `origin` is not None, where `gx = min(2, int(3 * origin[0]))` and `gy = min(2, int(3 * origin[1]))`. These are 3 by 3 zones over the map picture.
3. Only groups with at least 25 rows are studied (`MIN_GROUP = 25`).
4. For one group with `n` rows, `base[site]` = rows per site. For each signal, `lst` = rows that have it. Skip it when `len(lst) < minn` or `len(lst) > n - 5`. Let `site` be the most common site among `lst` (ties: smaller letter), `top` its count, `p = top / len(lst)`, `b = base[site] / n`. It is a tell when `p >= minp`, `p - b >= minlift`, and the rows of `lst` come from at least 3 different series (`sid`).
5. Four bars, name and (minn, minp, minlift): `watch` (8, 0.75, 0.25), `likely` (10, 0.80, 0.30), `proven` (12, 0.80, 0.30), `strict` (12, 0.85, 0.35). A tell is graded by the strictest bar it passes: strict, then proven, then likely, then watch. A tell that passes none is dropped.
6. Leave one series out: for a tell, drop each series in turn from `lst`; the tell "holds" when for every drop the remaining rows still send at least 70% to the same site and `p - b` stays at least 0.20, with at least 3 rows left. Store `holds` (bool). A tell graded `proven` or `strict` that does not hold is demoted to `likely`.
7. Same-rows rule: when several signals of one group give exactly the same set of rows, keep one for display. Prefer `zone`, then `band`, then `any`. Count raw tells (before this rule) for the shuffle comparison, because the shuffle uses the same counting.
8. Shuffle test: `shuffle_test(groups, trials=200, seed=11)`. In each trial, for each group shuffle the site labels among its rows (use `random.Random(seed + trial)`), then count tells passing each of the four bars (raw count, same function as step 4, no leave one out, no demotion). Return for each bar: `real` (count on the true labels), `chance_mean`, `chance_max`, `trials`. Make it fast: precompute for each group the row indices of each signal once; only the labels change per trial.

## Public functions
- `attack_groups(rounds, plants, sites)` -> dict of group key -> list of rows.
- `find_tells(rows, bars=BARS)` -> list of tell dicts, graded and deduped as in steps 4 to 7.
- `raw_tell_count(rows, bar)` -> int (step 4 only).
- `shuffle_test(groups, trials=200, seed=11)` -> `{bar name: {"real", "chance_mean", "chance_max", "trials"}}`.
- `build_tells(rounds, plants, sites, trials=200, seed=11)` -> JSON friendly dict:
  `{"bars": [{"name","minRounds","minShare","minLift"}...], "shuffle": {...}, "groups": [{"team","teamId","circuit","map","rounds": n, "siteSplit": {letter: count}, "tells": [tell, ...]}]}` where each tell is:
  `{"agent","ability","kind": "any"|"band"|"zone","band": "early"|"mid"|None,"zone": [gx,gy]|None,"site": letter,"hits": top,"rounds": len(lst),"share": p,"usual": b,"lift": p-b,"series": count,"grade": name,"holds": bool,"rows": [{"sid","number","round","date","opp","site","hit": bool}], "examples": {"hit": {...}|None, "miss": {...}|None}}`.
  A row is a `hit` when it has the signal and went to the tell's site. `rows` lists every row that has the signal. `examples.hit` is the first (by date, sid, number, round) row with the signal at the tell's site; `examples.miss` is the first row with the signal at another site, or else None. Each example holds `sid, number, round, date, opp, site, uses` where `uses` is the attacker's list of `{agent, ability, ms}` sorted by ms. Groups with no tells are still listed (with `"tells": []`) so the screen can say "no tell found". Sort groups by team name, map; sort tells by grade strength, then lift, then hits.

## Tests to write first (synthetic only)
1. One group of 40 rows over 5 series. Site split base: 20 rows A, 20 rows B. A planted signal `("band", "neon", "fast-lane", "early")` is on 14 rows: 13 go to A and 1 to B. Result: `find_tells` returns it as `proven` or `strict` with `hits == 13`, `rounds == 14`, and `holds` true.
2. Fake tell: a signal on 14 rows whose sites split like the base (7 A, 7 B): no tell.
3. A signal on 12 rows that all go to A but all from 2 series: no tell.
4. A group with 24 rows is not studied.
5. A round with no plant, or with two attackers, is not in `attack_groups`.
6. Zone signal: an origin of `[0.9, 0.1]` gives zone `[2, 0]`; `[1.0, 1.0]` gives `[2, 2]`; `quality != "ok"` gives no zone signal.
7. Same-rows rule: `any` and `band early` with identical rows give one tell, kind `band`.
8. Leave one series out: a tell whose hits come mostly from one series is demoted from `proven` to `likely`.
9. `shuffle_test` on a group with the planted tell: `real` for `proven` is at least 1 and `chance_mean` for `proven` is below 0.5 over 50 trials; the result is the same for two runs with the same seed.
10. `build_tells` returns JSON that `json.dumps` accepts.

## Done when
New tests pass, old tests pass, only the two files change.

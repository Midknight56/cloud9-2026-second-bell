# Task 01: read plant facts from a series feed

Repo: second-bell. Branch: task/plants (already created). Python is 3.12 with orjson and zstandard. Run tests with:
`python -m unittest discover -s tests`

## Goal
Add `analysis/plants.py`. It reads one VALORANT series feed and returns, for every round whose freeze time ended, where and when the bomb was planted and who won. Second Bell needs this to link a team's opening utility to the plant site.

## Files
- New: `analysis/plants.py`
- New: `tests/test_plants.py`
- Do not change any other file. Do not touch `analysis/reader.py`.

## Write the test first. Show it fail. Then write the code.

## Event facts (all you need)
Each feed line is an envelope: `{"seriesId": str, "occurredAt": ISO string ending in Z, "events": [event, ...]}`. Event types that matter:
- `series-started-game`: `target.id` is the game id. Sets the current game. Clears the current round.
- `series-!started-game`: `target.id` is a game id that was undone. Rounds of that game must be dropped from the result.
- `game-started-round`: `actor.id` is the game id, `target.id` is the round id (like `round-3`). Starts a round record. Make the record key `(gameId, roundId)`.
- `round-ended-freezetime`: freeze time ended. Remember the envelope's `occurredAt` as seconds (UTC) for this round. Read the map from `seriesState.games[]` where `id` equals the current game id: `map.name` and `map.bounds`.
- `player-completed-plantBomb`: `actor.id` is the planter. Position is `actor.state.game.position` with `x` and `y`. Team is `actor.state.teamId`. Plant time is the envelope's `occurredAt`.
- `team-won-round`: `actor.id` is the winning team id. Win type is `actor.state.round.winType`.
- Ignore every other type. Ignore events that come before the first `game-started-round`.

## What to return
```
plant_facts(envelopes) -> dict
{(gameId, roundId): {"map": str|None, "bounds": dict|None, "plantMs": int|None, "x": float|None, "y": float|None,
                      "planterTeam": str|None, "winner": str|None, "winType": str|None}}
```
- `plantMs` = whole milliseconds from the freeze end to the plant (envelope times).
- A round that never reached `round-ended-freezetime` is not in the result.
- A round with no plant has `plantMs`, `x`, `y`, `planterTeam` all None.
- Rounds of an undone game are not in the result.

Also add `series_plants(row)`: `row` is a `series.csv` record (it has `file`). Open `<STL_DATA_DIR>/<row["file"]>` with zstandard, stream the lines, and only run orjson on lines that contain one of these byte strings: `round-ended-freezetime`, `plantBomb`, `team-won-round`, `game-started-round`, `series-started-game`, `series-!started-game`. Use `analysis.reader.data_dir()` for the folder. Return `plant_facts(...)` of those envelopes. Never copy a feed file anywhere.

## Tests to write (synthetic envelopes only, no real data)
1. A round with freeze end at 10:00:00, plant at 10:00:42.500, winner team: plantMs is 42500, x and y read, winner and winType read.
2. A round with no plant: plant fields are None, winner still read.
3. A round with no freeze end is missing from the result.
4. A game that is started then undone (`series-!started-game`) leaves no rounds.
5. Two games in one feed with the same round id `round-1`: both are kept under different game ids.
6. `series_plants` on a tiny `.jsonl.zst` file written into a temp folder with `STL_DATA_DIR` pointing at a temp starter folder that holds `val/series.csv` (copy the pattern `tests/test_reader.py` uses if it has one; otherwise write the minimum). The folder must be outside the repo.

## Done when
- The new tests pass. All 22 old tests still pass.
- No file other than the two above is changed.
- No real match data is in any file.

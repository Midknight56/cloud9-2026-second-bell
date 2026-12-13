# Second Bell | Challenge the alternate clock

## The obstacle

An opening clock is useful only if the reader knows which game and round started it. The first implementation assigned the clock, player lookup and map bounds inside the freeze-end branch. PyCharm flagged all three as potentially unassigned at later reads. These were control-flow warnings. There was no observed production crash.

## How the work was divided

The task was to implement the approved Second Bell design, test its assumptions independently and prepare the judge path. PyCharm 2026.3.1 analyzed the Python code. WebStorm 2026.3.1 examined the TypeScript source. Both used their command-line inspection tools on separate source snapshots. No licensed match archive or prepared study was included in the inspection projects.

I gave each value an explicit starting state and kept the gate that requires a verified round before accepting a use. A separate inspection of the timing calculation showed two reused loop names. The callbacks now name their inputs separately. In the browser code, WebStorm called out a compact assignment and an unused percentage helper. The assignment now uses Number and the unused helper is gone.

## What changed and how to check it

The first PyCharm pass on December 13, 2026 reported three possible reads before assignment. The later timing pass reported two shadowed names. A fresh inspection of the corrected analysis snapshot at 17:05:44 local time produced no problem records. The independent source check joined the game and the segment before checking 83 complete rounds and 846 opening times. The timing tests cover equal clocks, simultaneous and repeated uses, exact boundaries and singletons.

Read the [implementation](analysis/timing.py), [regression test](tests/test_timing.py), [inspection profile](.idea/inspectionProfiles/Contest.xml) and [verification notes](docs/VERIFICATION.md). See the [dated inspection index](docs/INSPECTIONS.json) and [Windows inspection launcher](scripts/inspect.ps1). The index records the tool, start time, area, diagnostic line numbers and hash of each private completion log. The line numbers refer to each original inspection snapshot. The command sequence in the [README](README.md) reproduces the practice exercise and tests. An editor user can inspect the analysis folder in PyCharm and the src folder in WebStorm with the same Contest profile. The recorded findings apply to the dated snapshots and can change with tool versions.

## Limits of the evidence

The code review, cold use and recorded test actions were automated. No human test of the finished product is recorded. No time saving, player endorsement or competitive result was measured. Historical checks ran locally in deterministic code. The practice exercise uses invented data.

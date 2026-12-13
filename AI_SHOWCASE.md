# Second Bell | Challenge the alternate clock

## The obstacle

An opening clock is useful only if the reader knows which game and round started it. The first implementation assigned the clock, player lookup and map bounds inside the freeze-end branch. PyCharm flagged all three as potentially unassigned at later reads. These were control-flow warnings. There was no observed production crash.

## How the work was divided

The task was to implement the Second Bell design, test its assumptions independently and prepare the judge path. PyCharm 2026.3.1 analyzed the Python code. WebStorm 2026.3.1 examined the TypeScript source. Both used their command-line inspection tools on separate source snapshots. No licensed match archive or prepared study was included in the inspection projects.

The reader now initializes the clock, player lookup and map bounds before the loop. It still requires a verified round before accepting a use. The timing callbacks name their inputs separately. In the viewer, a compact assignment now uses Number and the unused percentage helper is gone.

## What changed and how to check it

PyCharm first flagged three possible reads before assignment on December 13. A later timing pass flagged two shadowed names. The 17:05:44 and 17:36:01 snapshots list no analysis findings. WebStorm flagged the assignment and unused helper at 17:21:47. Both cleared in the 17:34:14 report, which still lists ten HTML and CSS findings. Independent timing tests check simultaneous events, repeated uses, exact boundaries and a round without a partner.

Read the [implementation](analysis/timing.py), [regression test](tests/test_timing.py), [inspection profile](.idea/inspectionProfiles/Contest.xml) and [verification notes](docs/VERIFICATION.md). See the [dated inspection index](docs/INSPECTIONS.json) and [Windows inspection launcher](scripts/inspect.ps1). The index records the tool, start time, area, diagnostic line numbers and hash of each private completion log. The line numbers refer to each original inspection snapshot. The command sequence in the [README](README.md) reproduces the practice exercise and tests. An editor user can inspect the analysis folder in PyCharm and the src folder in WebStorm with the same Contest profile. The recorded findings apply to the dated snapshots and can change with tool versions.

## Limits of the evidence

The code review, first-use exercise and recorded tests were automated. They measure software behavior. They provide no evidence of time saved by a human coach, player endorsement or any change in match results. Historical checks used local code. The practice exercise uses invented examples.

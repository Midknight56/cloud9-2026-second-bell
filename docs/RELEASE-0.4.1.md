# Second Bell 0.4.1

## Changes from 0.4.0

The ability labels over the two time strips are replaced by a numbered list under each strip, so no label overlaps or is cut. On the plant map the site letters sit in badges beside the plant dots, joined to the site by a thin line, and the spawn names are kept inside the map. The browser flow now checks every map that has tells, at 1440 and 390 px. The repo also holds `.junie/guidelines.md`, its own rules for coding agents.

## Changes from 0.3.1

The question now asks whether an early ability signal is associated with a team's plant site more often than shuffled sites would suggest. The screen ranks real team and map tells, shows the rounds behind each tell and its shuffle baseline, and lets a coach collect rounds for a printed review sheet. The public data contains 13,659 rounds from 277 series in 140 team and map groups. The [outside check](OUTSIDE-CHECK.md) compares 9 series with public VLR records.

## Release package

File: `dist/second-bell-0.4.1.zip`

SHA-256: `06ca76ca17a1382ced462c85b09d012463b9705db34e870307f657852aee44f9`

## Tests

- Python discovery, including package tests: 56 passed.
- Model: 14 passed.
- State: 5 passed.
- Detail: 8 passed.
- Queue: 4 passed.
- `npm run test:package`: 6 passed separately.
- `npm run package`: passed and produced the archive above.

- Browser flow on the real public data (`npm run test:browser`): passed. It covers the default finding, open tell, team and map change, review queue and print sheet, a broken link hash, a data failure, three phone widths and accessibility (no serious or critical findings).
- JetBrains checks on the final code: PyCharm on `analysis` 0 problems. WebStorm on `src` 62 findings, none a defect (see `docs/JETBRAINS-LOG.md`).

## Known limits

The public data contains counts and round references, not raw match files. Tells and shuffle results do not prove intent or predict match outcomes. The outside comparison covers 9 series; round endings differed in 3 of 417 rounds and plant presence differed in 2. See the [real data check](REAL-DATA-CHECK.md) and [outside check](OUTSIDE-CHECK.md) for scope and listed differences.
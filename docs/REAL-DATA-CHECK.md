# Real data check

Date: 18 December 2026. Command: `python serve.py --prepare-public` (needs `STL_DATA_DIR`).

## What the prepare step read

| Item | Count |
| --- | --- |
| Target series (VCT Americas and Game Changers NA) | 295 |
| Series read | 277 (6 excluded for a session or map issue, 12 for a reversal that needs review) |
| Rounds read | 13,659 |
| Rounds with a plant | 9,362 |
| Team and map groups with 25 or more planted attack rounds | 140 |
| Teams in those groups | 38 |

These match the lead's probe (140 groups, 13,659 rounds).

## Tells against chance

Every group's plant sites are shuffled 200 times. A "tell" is counted with the same rule on the real labels and on each shuffle.

| Bar | Real tells (all signals) | By chance (mean) | Real tells (timing signals only) | By chance (mean) |
| --- | --- | --- | --- | --- |
| 8+ rounds, 75%+ to one site, 25+ points over the usual share | 388 | 103.4 | 117 | 61.6 |
| 10+ rounds, 80%+, 30+ points | 132 | 15.5 | 29 | 9.7 |
| 12+ rounds, 80%+, 30+ points | 62 | 4.6 | 10 | 3.0 |
| 12+ rounds, 85%+, 35+ points | 30 | 0.8 | 4 | 0.5 |

Each tell also needs 3 or more series.

## How this differs from the probe's figures (153, 35, 13, 4 against about 81, 12, 4.2, 0.5)

1. The probe's "cast zone" signal was computed on map positions that were already scaled from 0 to 1, as if they were game units. Nearly every cast fell into the same zone, so that signal repeated the "used at all" signal. The probe's totals include those repeats.
2. With zones switched off, this code gives 117, 29, 10 and 4, with chance 61.6, 9.7, 3.0 and 0.5. The probe gave 117, 29, 10 and 4, with chance about 60, 9, 3 and 0.4. The real counts are the same.
3. Here the zone signal is a true 3 by 3 split of the map picture. It adds more tells and also more chance tells, and the real count stays far above chance at every bar.
4. Site clusters come from a deterministic k-means (farthest point start). The probe started from random points with a fixed seed. 

So the product shows both lines: all signals, and timing signals only (which is what the old probe measured).

## Site letters

Each plant cluster is named by the nearest "Site" callout of the public callout table (`public-data/valorant-callouts.json`). Haven gives A, B and C; Lotus gives A, B and C. The cluster centre of each site sits close to its callout (distance in metres): Haven A 1.6, B 1.5, C 2.2; Lotus A 3.8, B 5.4, C 7.3; Split A 9.9, B 4.6; Bind A 6.9, B 2.0; Ascent A 6.8, B 13.1; Pearl A and B 13.7 each. A plant cluster is where players plant, not the callout marker, so a gap of some metres is expected.

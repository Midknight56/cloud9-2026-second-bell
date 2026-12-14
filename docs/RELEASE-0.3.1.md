# Second Bell 0.3.1

14 December 2026 · Windows · Invented practice data

[Desktop](evidence/0.3.1/desktop.png) · [Phone](evidence/0.3.1/mobile.png) · [Practice guide](evidence/0.3.1/illustrated-guide.png) · [Two rounds](evidence/0.3.1/two-rounds.png) · [Review sheet](evidence/0.3.1/handout.pdf) · [Full queue](evidence/0.3.1/full-queue.pdf)

## Repair

Changing the gap keeps the same rounds and opening times. The viewer now checks that the 1, 2, 3 and 5 second versions agree on coverage, exclusions, identities, dates, first uses and second timelines. A wider window keeps every earlier follow-up. Counts for real rounds, borrowed timelines and all other same-game pairings must fit the visible time bands. Inconsistent data clears the study and disables printing.

The precise test still runs in Python. For example, a first use at 0.2 seconds and a second use at 1.2 seconds qualify at one second. Starts at 0.7 and 1.75 seconds miss. Both pairs display 0s and 1s because the viewer rounds down. The viewer rejects claims the bands rule out and accepts both outcomes at an ambiguous boundary.

The practice guide now explains how to choose contrasting rounds. The shared footer describes the tool. The source label identifies the loaded data.

## Verification

Use the [practice commands](../README.md#reproduce-the-build) with `STUDY_SOURCE` unset.

- `npm.cmd test` compiled TypeScript and passed 22 Python tests.
- `npm.cmd run test:browser` passed four practice cases, five layouts, 200% text, keyboard and simulated touch. The [band fixture](../tests/band_cases.py) checks simultaneous, same-second and exact cutoff outcomes. Ten new damaged cases include moving Northwind R1 from 0s to 9s and substituting its one-second version for the two-second result. Both edits passed 0.3.0 and now open Retry.
- [Initial](evidence/0.3.1/accessibility.json) and [expanded](evidence/0.3.1/expanded-accessibility.json) axe scans reported zero violations. [Illustration checks](evidence/0.3.1/illustration.json) covered normal, missing and damaged images.
- `npm.cmd run demo` and `npm.cmd run test:package` produced identical archives, verified ten entries and exercised all four presets, print and retry from a fresh extraction. The two-round A4 sheet fits one page. All 27 rounds span two pages.

Archive `dist/second-bell-0.3.1-practice.zip`

SHA-256 `c8898f2032085d515e2bd1fd5c719bca9a143df22967120e75dd91b9e7520d14`

The [0.3.0 artwork record](RELEASE-0.3.0.md) still applies. This check used headless Chromium. It did not cover physical devices, screen readers, licensed study access or publication.

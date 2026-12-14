# Second Bell 0.2.0

13 December 2026 · Local Windows practice build

## Try the decision

Start with Northwind and the two-second gap. Compare 19 of 27 actual starts with a mixed rate of 15.7% over 216 within-game pairings. Shuffle once. The second timeline changes source while the first stays put. Restore it before adding S1 G1 R2 and S1 G1 R6 to the queue. Print the two questions and try changing the gap. Cancel keeps your queue. Confirm clears it. Reloading also clears unsaved choices.

[Study](evidence/0.2.0/desktop.png) · [Phone layout](evidence/0.2.0/mobile.png) · [Borrowed timeline](evidence/0.2.0/rotation.png) · [Round selection](evidence/0.2.0/two-rounds.png) · [Two-round review](evidence/0.2.0/handout.pdf) · [All 27 rounds](evidence/0.2.0/full-queue.pdf)

## What changed

- The viewer reconciles game and round hit totals, rotation sources, counts, coverage, independently rounded rates, exact direction and each series exclusion. Inconsistent reports open a retry screen. Displayed seconds are rounded down. Only the Python analysis has the original precision.
- The timeline marks repeated events in one band with a count. The second row exchanges in 200 ms. Added queue rows receive a 140 ms outline. Status messages and descriptive labels work without audio or motion.
- A small [editing table](../web/light-table.svg) sits in the desktop guide. The actual readings and review prompts remain selectable text. The viewer and print sheet work without the illustration.
- A4 output with backgrounds off fits the R2 and R6 questions on one page. The full 27-round review spans two pages and repeats the practice label.

## Local verification

Use the [build instructions](../README.md#reproduce-the-build). The commands below use the existing project dependencies. Leave `STUDY_SOURCE` unset.

| Command | Local result |
| --- | --- |
| `npm.cmd test` | TypeScript compiled and 22 Python tests passed, including timing boundaries and odd and even rotations. |
| `npm.cmd run test:browser` | Four practice cases. Checked keyboard and simulated touch, five viewport sizes, 200% desktop text, queue confirmations and cancellation, corrupt reports, retry and access changes using invented responses. |
| `npm.cmd run demo` | Created `dist/second-bell-0.2.0-practice.zip`. |
| `npm.cmd run test:package` | Rebuilt with identical SHA-256, checked 10 entries, loaded all four cases from an extracted copy on loopback, queued two rounds, printed and retried after a simulated 503. |

SHA-256 `0328c017ce7ca0c7c2e5428ede4f69c3ead87d6e2cf54395cc94622a488459eb`

Headless Chromium and axe checked the initial and expanded views. The tests also covered delayed or missing art, forced colors and reduced motion. The results in `test-results/0.2.0/` are local. No live study, human coaching trial, physical phone, physical printer, screen reader or public deployment was tested. [Earlier checks](VERIFICATION.md) apply to their named revisions.

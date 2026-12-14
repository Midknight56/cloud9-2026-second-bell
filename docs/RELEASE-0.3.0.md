# Second Bell 0.3.0

13 December 2026 · Windows · Invented practice studies

## Artwork in use

The amber strip arches over the polished roller. Two rows of perforations follow the bend. The cyan strip stays seated below it. The illustration sits beside the score at phone widths. It has its own space between the question and the score on larger screens.

[Desktop](evidence/0.3.0/desktop.png) · [Phone](evidence/0.3.0/mobile.png) · [Expanded guide](evidence/0.3.0/illustrated-guide.png) · [SVG](../web/light-table.svg)

On Northwind, compare 19/27 against a 15.7% mixed rate across 216 pairs. Restore the actual timing and queue S1 G1 R2 and R6. [Two questions](evidence/0.3.0/handout.pdf) fit one A4 page. The [27-round queue](evidence/0.3.0/full-queue.pdf) spans two pages with the practice label on both.

## Visual source and rights

The illustration is a decorative SVG drawing. The controls, values and labels remain live. See [source and rights](../THIRD-PARTY-NOTICES.md).

| Local record | SHA-256 |
| --- | --- |
| `SB-01-02-316919234_00001_.png` | `ae709c41585c3ff7728f77726b32b00dcc808ac0fabb2c0358a757f90aa555d0` |
| Workflow | `8f5443e65f9a1ac7c8f4de00819d9bd162275cd2a52df9656dfe7c8a02bfdfa4` |
| `web/light-table.svg` | `dea502110bc54fee7d98d686f1e15689b12c9e2fa7ac227d83f39533595430c1` |

## Reproduction and results

Follow the [build instructions](../README.md#reproduce-the-build). Leave `STUDY_SOURCE` unset. This release keeps the [0.2.0 checks](RELEASE-0.2.0.md) and versioned evidence separately.

| Command | Result |
| --- | --- |
| `npm.cmd test` | TypeScript compiled and 22 Python tests passed. |
| `npm.cmd run test:browser` | Four practice studies, keyboard and simulated touch, 200% text, reduced motion, forced colors, damaged reports, retry and simulated access changes passed. Initial and expanded axe scans reported zero violations. |
| `npm.cmd run demo` | Built `dist/second-bell-0.3.0-practice.zip` (21,311 bytes). |
| `npm.cmd run test:package` | The rebuild matched the SHA-256 below. All 10 entries matched the expected list. Extracted cases, artwork, print and retry passed over loopback. |

Archive SHA-256 `2a97b9a519a590a03c61df924a24386ddbf5ff071fcbdd4a993808f42ecd0c62`

[Browser measurements](evidence/0.3.0/illustration.json) compare the visible illustration with both a missing file and an invalid SVG served with HTTP 200. At [1440](evidence/0.3.0/illustration-1440.png), [390](evidence/0.3.0/illustration-390.png) and [320](evidence/0.3.0/illustration-320.png) CSS pixels, the share of the illustration area with a visible difference was 58.0%, 59.0% and 60.4%, respectively. Both principal colors remained distinct. The checks measured clear space around the heading and controls on both sides of the layout changes. The two simulated faults preserved the positions of controls and left Shuffle rounds working.

Source and extracted views produced byte-identical artwork captures at each measured width. Practice records and prior A4 print pixels matched 0.2.0. Checks used headless Chromium and invented data. This release has no physical-device, printer, screen-reader, live study or public deployment verification.

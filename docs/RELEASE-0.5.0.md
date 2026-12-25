# Second Bell 0.5.0

## Changes from 0.4.1

A new look for every screen, made for people who watch esports. The screen is laid out like a broadcast: a score bug on top (team, map, side, the data behind it), the strongest timing tell as a banner with a count-up number, the tell feed on the left with a chip and a score per tell, the map in the middle, and the evidence on the right (where they plant, whether it is a fluke, two rounds side by side). A strip at the bottom shows the strongest tell of other teams and maps and opens it in one click.

The map is drawn as tiles from the plant positions, with every callout name placed clear of the plant dots. Two display fonts (Barlow and Barlow Condensed) are bundled in the app, so the look is the same on every machine and nothing is loaded from the web.

No number changed. The tells, the shuffle test and the review sheet come from the same `public-data` as 0.4.1.

Fixes of December 23: a round that two tells share stays on both review sheets. The type filter says how many tells it hides, and one button shows all types. A pasted link opens in the same tab, and the queue stays. The review sheet prints on one page, also with 16 rounds. A line break never parts a word or a count. The headline is a full sentence, and the list of what the data step left out gives each reason in plain words. The times stand under each ability strip, where no line runs through them. Agents and abilities have the names that the game gives them, for example FRAG/ment, and a team name has no counter behind it. How the first faults were found: [AIR-FAULT-HUNT.md](AIR-FAULT-HUNT.md).

Fix of December 24: WebKit, the engine of Safari, drew the menus as white boxes with our light text on them. They are dark there now too. The strip Strongest elsewhere shows every team name whole, also on a phone, and in windows of 1500 pixels and wider the filters stand in one row. The page asks Safari on an iPhone not to zoom in when a finger opens a small box; two fingers still zoom. The letters keep their size when a phone lies on its side. Safari draws a list thinner than other browsers do. Each list has its full height there now. After a mouse press Safari put a frame around the part that has the focus; the frame waits for a key now, as in other browsers.

## Release package

File: `dist/second-bell-0.5.0.zip`

SHA-256: see the last line of `npm run package` (the file is rebuilt the same way every time).

## Tests

- Python discovery, including package and font tests: 63 passed.
- Model: 18 passed (new: `monogram`, `elsewhereTells`, `chanceNumbers`, `reportLines`).
- State: 6, detail: 8, queue: 4 passed.
- Browser flow on the real public data (`npm run test:browser`): passed. New in 0.5.0: score bug, bundled fonts load from this site, ticker opens another team's tell, count-up lands on the real count, no sideways scroll at 1920x1080, 1366x768, 1280x720, 390, 768 and 320, accessibility (no serious or critical findings), one printed page on Letter and A4, no word or count cut in two at ten widths, and all five times of a strip can be read.
- Pictures of every main screen: `docs/evidence/0.5.0/` (`npm run evidence`).

## Fonts

Barlow and Barlow Condensed, Latin subset, SIL Open Font License 1.1. The license text is `FONT-LICENSE.txt` and is in the release package.

## Known limits

The public data contains counts and round references, not raw match files. Tells and shuffle results do not prove intent or predict match outcomes. The outside comparison covers 9 series; see the [real data check](REAL-DATA-CHECK.md) and [outside check](OUTSIDE-CHECK.md).

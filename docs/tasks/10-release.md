# Task 10: version 0.4.0, release package, README

Repo: second-bell. Python 3.12 tests: `python -m unittest discover -s tests`. JS tests: `npm run test:model`, `test:state`, `test:detail`, `test:queue`.

## Goal
Make the 0.4.0 release package, check it with a test, and rewrite the README so the first line a coach reads is the finding.

## Files
- Change: `package.json` (version `0.4.0`; keep the scripts; add `"package": "npm run build && python package_release.py"` and `"test:package": "python -m unittest tests.test_package"`), `package-lock.json` (only the root `version` fields, both places, to `0.4.0`), `README.md` (overwrite), `docs/RELEASE-0.4.0.md` (new), `LICENSE`/`THIRD-PARTY-NOTICES.md` only if a line names the old feature (then fix that line; otherwise leave them alone)
- New: `package_release.py`, `tests/test_package.py`
- Do not touch `analysis/`, `src/`, `web/`, `public-data/`, `serve.py`.

## `package_release.py`
Builds `dist/second-bell-<version>.zip` (create `dist/` if missing; `dist/` is git ignored). The version comes from `package.json`. Refuse a version of 1.0 or more unless `docs/VERSION-1.0-APPROVED.md` exists (raise SystemExit with a clear message). The zip is deterministic: sorted names, fixed timestamp `(2026, 12, 18, 0, 0, 0)`, `ZIP_DEFLATED` level 9, file mode `0o100644`. Members: from `web/`: `index.html`, `style.css`, every `*.js` and every `*.svg` at the top of `web/` (placed at the zip root); from `public-data/`: every `*.json` and `DATA-NOTICE.md` (placed under `public-data/`); `LICENSE`; `THIRD-PARTY-NOTICES.md`; and `_headers` with exactly:
```
/*
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
  Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'
```
Print the file name and its sha256. Refuse (SystemExit) if any member name ends with `.zst`, `.jsonl`, `.parquet`, `.sqlite` or `.duckdb`, or if the zip is over 6 MB.

## `tests/test_package.py`
Build into a temp copy (call a `build(output_folder)` function you export from `package_release.py`; `__main__` calls `build(Path('dist'))`). Check: the member list has `index.html`, `app.js`, `style.css`, `public-data/tells.json`, `public-data/maps.json`, `public-data/DATA-NOTICE.md`, `_headers`; every member parses (JSON loads); no data-file extension; two builds give the same sha256; every `import ... from './x.js'` and every `src`/`href` in `index.html` points at a member; the version in the file name equals `package.json`; `tells.json` has `groups` and `shuffle`; the total size is under 6 MB; the text of `index.html` and `app.js` and `view-*.js` has none of the words `invented`, `practice data`, `demo data` (case blind).

## README (overwrite; plain short sentences; no dashes between words; no hype; no tool talk except in the last section)
Order:
1. `# Second Bell`
2. One line: `Opening tells: what a team's first 20 seconds give away.`
3. The finding, as text from `public-data/tells.json` (read the real file): `When Neon's Fast Lane before 8 s, Teevee plants at Lotus A 15 times in 16. Usual share of that site: 51%. Tells this strong in the data: 4. By chance: about 0.5.` (copy the exact numbers the file gives for that tell).
4. `## Judging criteria at a glance`: one short paragraph for each of the five criteria in the contest's exact words and order: `Technological Implementation`, `Design`, `Potential Impact`, `Quality of the Idea`, `Presentation`; each with proof: named files, numbers (13,659 rounds, 277 series, 140 team and map groups, the shuffle test counts from `tells.json`, tests that run), and links to files in this repo. Facts only from this repo.
5. `## What it does` (4 short sentences: pick a team and a map, read tells ranked by strength, open the rounds behind one, add rounds to a review list and print a sheet).
6. `## Try it`: `python serve.py` then open `http://127.0.0.1:9181/` (needs `npm run build` once; the compiled `web/*.js` is checked in so Python alone is enough). It loads `public-data/` and makes no network request.
7. `## Rebuild the data`: `set STL_DATA_DIR` to the starter folder, then `python serve.py --prepare-public`; what it writes; the line `The raw match files are never copied into this repo.`
8. `## Is it real or chance`: the shuffle table from `tells.json` (all signals and time signals only, four bars, real and chance mean). Then one sentence: how the totals relate to `docs/REAL-DATA-CHECK.md`.
9. `## Checked against an outside record`: one paragraph and link to `docs/OUTSIDE-CHECK.md` (it exists or will; link it anyway).
10. `## Tests`: the commands.
11. `## Data and rights`: link `public-data/DATA-NOTICE.md`; the Riot line.
12. `## Tools`: one short paragraph: built in PyCharm, WebStorm and with the Junie coding agent; the log of every tool run is `docs/JETBRAINS-LOG.md`; the workflow story is `AI_SHOWCASE.md`.

## `docs/RELEASE-0.4.0.md`
Short: what changed from 0.3.1 (the question, the screen, real data, the outside check), the package name and sha256 (fill from the build), the tests that ran with pass counts (run them and read the numbers), the known limits.

## Done when
`python package_release.py` builds; all tests pass (Python and JS); `git status` shows only the listed files.

# Guidelines for coding agents in this repo (Second Bell)

These are the rules for any coding agent (and any person) who changes this repo.

## Hard rules

- Match data lives only outside this repo. Set `STL_DATA_DIR` to the starter folder and `STL_WORK_DIR` to a work folder outside the repo. Never copy a raw match file (`.zst`, `.jsonl`, `.parquet`, `.sqlite`, `.duckdb`) into the repo. Never print or paste raw match lines. Run code over the data and read totals only.
- `public-data/` holds small pre-counted totals only. Rebuild it with `python serve.py --prepare-public`. Keep `public-data/DATA-NOTICE.md` true.
- Stage named files only. Never run `git add -A` or `git add .`. Before a commit run `git diff --cached --name-only` and check that `git ls-files | grep -Ei '\.(zst|jsonl|parquet|sqlite|duckdb)$'` prints nothing.
- Commit messages are plain: one line that says what changed. No `Co-authored-by` lines and no signatures.
- Never commit secrets, keys, tokens, personal paths or a `.env` file.
- Real names appear as text only (teams, maps, agents, abilities). No logos, no game art, no portraits.
- No dashes between words in text a user reads. Short plain sentences. No hype.
- The version stays below 1.0.

## How to work

1. Test first. Write the test, run it, see it fail, then write the code.
2. Keep old tests green. A change that removes a feature removes its tests in the same change.
3. A number shown on screen must come from `public-data/` or from a results file in the repo.
4. Tests are silent: headless browser, no window, no sound (`--mute-audio`).
5. After a change to a screen, run the browser flow `node tests/flows.mjs`, and look at a screenshot at 1440 px and at 390 px.

## Build and test

```
npm ci
npm run build
python -m unittest discover -s tests
npm run test:model, npm run test:state, npm run test:detail, npm run test:queue, npm run test:package
node tests/flows.mjs
python package_release.py
```

Python is 3.12 with `orjson` and `zstandard` installed. `python serve.py` starts the local page on port 9181.

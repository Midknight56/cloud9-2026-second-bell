# Task 12: a fault hunt through JetBrains Air

## Goal

Second Bell is finished and its tests pass. Find one real fault that the tests do not catch. Prove it with a test that fails. Then fix it with the smallest change that is right.

A real fault is one that a VALORANT coach the night before a match can meet in normal use, or with a small mistake. A style point is not a fault.

## Where to look

1. Share links and saved state: an unknown team, map or side in the address, a tell that no longer exists, a review queue saved by an older version, storage that is blocked.
2. Thin data: a team with few rounds, a map with no tell, a filter pair that leaves nothing. The page must say so and the counts must stay right.
3. Order and ties: two tells with the same strength, the chance count beside them, the word for the strength.
4. The print sheet and the review queue: do they show the same rounds and numbers as the screen?
5. The numbers: take two tells from `public-data/` and count them again with your own small script. Compare with what the functions in `src/` return.

## Steps

1. Read `README.md` first, then the code. Read a file once.
2. Write down up to 8 possible faults. Give the file, the line and how a person would meet each one.
3. Check each one with a short script or an existing function. Say true or false. Do not guess.
4. Take the true one with the worst effect. Write the test first, in the style of the tests beside it. Run it and see it fail.
5. Fix the fault. Run the test again and see it pass.
6. Run the fast tests: `npm run build`, then `node --test tests/model.test.mjs tests/state.test.mjs tests/detail.test.mjs tests/queue.test.mjs` and `python -m unittest discover -s tests`.

## Rules

- Do not change colours, sizes, positions or the look of a screen. If the worst fault is one of those, report it and take the next one.
- Do not change a number in `public-data/`. If a number is wrong, report it.
- No new dependency. No network. No commit, no push, no branch change.
- Change as few files as you can. Keep the old tests green.
- If every possible fault is false, change nothing and say so. An honest "nothing found" is a good result.

## Report

Write `AIR-REPORT.md` in the top folder of this copy. It holds: the table of possible faults (place, how to meet it, true or false, how it was checked), the fault that was fixed, the failing test output, the change in one or two sentences, and the last line of every test run.

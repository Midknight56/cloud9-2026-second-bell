# A fault hunt with JetBrains Air

23 December 2026. A coding agent ran inside JetBrains Air (the command line tool) in its own copy of this repo. Its whole brief was one page: [the task file](tasks/12-air-fault-hunt.md). All tests were green before it began. The job: find one real fault that the tests miss, prove it with a test that fails, then fix it. The run took 4 minutes.

## What it looked at

| # | Where | How a coach meets it | Real? | What happened then |
| --- | --- | --- | --- | --- |
| 1 | Review queue | Add all rounds of one tell, then all rounds of a second tell. The rounds they share move to the second sheet. The first sheet loses them, with no message. | Yes | Fixed in this run |
| 2 | Type filter | Pick "When" or "Where from". When only the other type has a tell, the page says the opening does not give away the site. | Yes | Fixed by Junie, [task 13](tasks/13-filter-and-links.md) |
| 3 | Links | Paste a second share link into the tab that shows the page. Nothing changes. | Yes | Fixed by Junie, task 13 |
| 4 | Review sheet | A team name in two circuits gets the wrong numbers. | No | No team name is in two circuits |
| 5 | Review sheet | Two tells with the same sentence become one. | No | No sentence repeats |
| 6 | Saved queue | A damaged saved queue, or a browser that blocks storage. | Not in this run | Junie's review found one case, see below |
| 7 | Links | A link with an unknown team, map, side or tell number. | No | The browser test opens such a link and passes |
| 8 | The numbers | The counts of a tell are wrong. | No | Two tells counted again from the data. Every value is the same |

## The fault it fixed

The queue knew a round by its number only. So a round that two tells share could sit under one tell only. For Teevee on Lotus, a sheet of 17 rounds fell to 3. Of the 29 team and map pairs with two tells in the default list, 22 share rounds between the first two.

Now the queue knows each round together with its tell. A shared round stays on both sheets. A queue that was saved before the fix still loads.

## The test failed first

```text
AssertionError [ERR_ASSERTION]: each tell keeps all of its rounds on the sheet
+ "When Breach's Flashpoint from A Lobby, Teevee plants at Lotus A 16 times in 17.": 3,
- "When Breach's Flashpoint from A Lobby, Teevee plants at Lotus A 16 times in 17.": 17,
```

## How the result was checked

- The fix was taken out again: the new test fails. With the fix back, every test passes.
- Junie fixed faults 2 and 3, with the tests first.
- Junie then reviewed the whole branch and found one more: with storage blocked, a pasted link emptied the review queue. It is fixed, with a test that failed first.
- All suites ran on the finished branch: 35 Node tests, 62 Python tests, the browser flow, the package and the package test.

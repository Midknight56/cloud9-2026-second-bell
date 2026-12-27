# Second Bell

Jovanni "Jovi" Vera was an analyst for OpTic Gaming when the team won the VALORANT Masters event in Reykjavík in 2022. His job was to watch recordings of the next opponent and find what they do again and again. Before matches he lost sleep over it. "I stayed up multiple nights," he said, so that the head coach had what he needed for the match. ([Upcomer interview with Jovi](https://upcomer.com/brainiacs-unite-understanding-the-role-of-an-analyst-in-valorant/))

Second Bell is for VALORANT coaches and analysts who prepare for the next opponent. It reads 13,659 real rounds and ranks "tells": things a team does in its first 20 seconds that predict the bomb site it will plant at. It is built with PyCharm, WebStorm, JetBrains Air and the Junie coding agent.

![The strongest timing tell, its plant map and the ranked tells](docs/evidence/0.5.0/main-screen-1920.png)

When Teevee uses Neon's Fast Lane before 8 s, it plants at Lotus A 15 times in 16. Usual share of that site: 51%. Timing tells this strong, all teams: 4. By chance: about 0.5.

## Judging criteria at a glance

**Technological Implementation.** [`analysis/tells.py`](analysis/tells.py) finds and grades tells. [`analysis/publish.py`](analysis/publish.py) builds the public files from 13,659 rounds across 277 series and 140 team and map groups. Junie wrote the code task by task, PyCharm and WebStorm inspected it, and [a fault hunt in JetBrains Air](docs/AIR-FAULT-HUNT.md) found three faults that the tests had missed ([tool log](docs/JETBRAINS-LOG.md)).

**Design.** [`web/view-detail.js`](web/view-detail.js) shows the tell, its site share and the rounds behind it. [`public-data/tells.json`](public-data/tells.json) holds the chance test behind each grade: 4 timing tells at the top grade, against about 0.5 by luck.

**Potential Impact.** [`web/view-queue.js`](web/view-queue.js) lets a coach collect rounds for a review sheet. [The real data check](docs/REAL-DATA-CHECK.md) reports 140 studied groups from real match data.

**Quality of the Idea.** The shuffle results in [the public tells file](public-data/tells.json) come from 200 shuffles of the plant sites. At the top grade the data holds 30 tells of all kinds, and luck gives about 0.8. For timing tells only it is 4, and luck gives about 0.5.

**Presentation.** [`web/index.html`](web/index.html) loads the working screen. [The outside check](docs/OUTSIDE-CHECK.md) compares 417 round winners against public match pages. The model, state, detail and queue checks run with `npm run test:model`, `npm run test:state`, `npm run test:detail` and `npm run test:queue`.

## Try it

**Live page:** <https://second-bell.pages.dev/> (no login). **Film, 2:58:** <https://youtu.be/SUm7lTDHPns>. **Download:** <https://github.com/Midknight56/cloud9-2026-second-bell/releases/latest>

The compiled JavaScript files are checked in, so Python alone can start this version. To rebuild them, run `npm ci` and then `npm run build`. Start the local server:

```powershell
python serve.py
```

Open [http://127.0.0.1:9181/](http://127.0.0.1:9181/). The page loads `public-data/` from this local server and makes no request to another service.

## What it does

Pick a team and a map. Read tells ranked by strength. Open one tell to inspect the rounds behind it. Add rounds to a review list and print a sheet.

## Rebuild the data

Run `python -m pip install -r requirements.txt` once. Set `STL_DATA_DIR` to the separately licensed GRID starter folder, then run `python serve.py --prepare-public`. This writes `public-data/tells.json` and `public-data/maps.json` using the callout data already in the repository. The raw match files are never copied into this repo.

## Is it real or chance

Each row compares the real tell count with the mean across 200 shuffles of the plant sites. The last two columns count timing signals only, without the areas of the map.

| Bar | All signals real | All signals by chance mean | Timing signals real | Timing signals by chance mean |
| --- | ---: | ---: | ---: | ---: |
| 8 or more rounds, 75% share, 25 points over usual | 388 | 103.405 | 117 | 61.625 |
| 10 or more rounds, 80% share, 30 points over usual | 132 | 15.53 | 29 | 9.67 |
| 12 or more rounds, 80% share, 30 points over usual | 62 | 4.555 | 10 | 3.035 |
| 12 or more rounds, 85% share, 35 points over usual | 30 | 0.78 | 4 | 0.54 |

The totals come from 140 groups with at least 25 planted attack rounds, and each tell appears in at least 3 series; [the real data check](docs/REAL-DATA-CHECK.md) explains the sample and the two signal totals.

## Checked against an outside record

The GRID rounds were compared with public VLR match pages. The check matched all 9 series, all 20 maps, and the agents of both teams in each map. Round winners and winner sides matched in all 417 rounds; round endings matched in 414 and plant presence in 415. The [outside check](docs/OUTSIDE-CHECK.md) lists every difference.

## Tests

You need Python 3.12 and Node.js 24. Install the parts once:

```powershell
python -m pip install -r requirements.txt
npm ci
npx playwright install chromium
```

Then run the Python, JavaScript and browser checks from the project root:

```powershell
python -m unittest discover -s tests
npm run test:model
npm run test:state
npm run test:detail
npm run test:queue
npm run test:browser
npm run test:package
```

Run `npm run package` to rebuild the app and create `dist/second-bell-0.5.0.zip`.

## Data and rights

See the [data notice](public-data/DATA-NOTICE.md) for the source of the data and what is not in this repository. Second Bell isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.

## Tools

Built in PyCharm and WebStorm, with the Junie coding agent and JetBrains Air. The log of the tool runs is [docs/JETBRAINS-LOG.md](docs/JETBRAINS-LOG.md). The workflow story is [AI_SHOWCASE.md](AI_SHOWCASE.md). The fault hunt in Air is in [docs/AIR-FAULT-HUNT.md](docs/AIR-FAULT-HUNT.md).

[MIT license](LICENSE) · [Source and rights](THIRD-PARTY-NOTICES.md)

# Second Bell

## Judging criteria at a glance

| Criterion | What to try |
| --- | --- |
| Technological Implementation | [Timing engine](analysis/timing.py) compares each starting use with every other eligible round from its own game and side. |
| Design | Two aligned strips label uses in seconds. The viewer can borrow another round’s second strip without changing the measured result. |
| Potential Impact | Choose two contrasting rounds instead of scrubbing through every opening. The example reduces a 27-round review list to two. |
| Quality of the Idea | A common opening schedule can explain an apparent combination. A control made from other rounds puts that explanation to a test. |
| Presentation | Try the actual and mixed timelines, change the gap, and print an annotated queue. |

## In short

Before scheduling a film review, check whether a second opening ability follows a teammate’s cue more often than it would on the same round clock. Pick a follow-up and a counterexample, then print their clocks and round references together.

For a Cloud9 coach in the VALORANT and Game Changers category. The default is an invented, fully interactive exercise. A licensed participant can prepare private historical studies from the [official GRID starter](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter). Python handles analysis and local serving. TypeScript drives the interface. Development used PyCharm and WebStorm. See the [workflow evidence](AI_SHOWCASE.md), [0.3.1 checks](docs/RELEASE-0.3.1.md) and [print example](docs/evidence/0.3.1/handout.pdf).

![Second Bell practice study](docs/evidence/0.3.1/desktop.png)

## One minute with the coach

On Windows with Python 3.12 installed, double-click **run.cmd** or run the command below from the project folder. Go to [the local study](http://127.0.0.1:9181/). Ctrl+C in the server window stops it. Practice works offline with the checked-in JavaScript and the standard Python library. It needs no sign-in or match archive.

```powershell
python serve.py
```

1. Start with Northwind on Estuary. The invented two-second example has 19 follow-ups in 27 comparable rounds. The mixed rate is 15.7% across 216 pairings. The difference is +54.6 percentage points before rounding the rates for display.
2. Click **Shuffle rounds**. The second strip borrows a different timeline. Click **Restore real timing**. Only actual rounds can be queued.
3. Select S1 · G1 · R2 and **Add to queue**. Choose **Exceptions**, then S1 · G1 · R6. Add the second round and **Print review sheet**.
4. Switch to Juniper on Atrium. Cancel once to keep your queue, then confirm to clear it. Both rates reach 100%. The shared clock explains that result. **Reset study** restores the first case.

## How it works

### Count once per starting round

Use the first recorded use of A before 10 seconds from freeze end. B must be a different teammate’s named ability, strictly later than A, within the selected gap of 1, 2, 3 or 5 seconds. An exact upper boundary counts. A simultaneous event does not. Repeated B uses still produce one yes or no. The display rounds down to whole-second bands. Scoring uses milliseconds.

The viewer checks calendar dates, round identity and displayed timelines across the four windows. A new follow-up at two seconds after a one-second miss needs a displayed difference of one or two seconds. Two uses in the same second can never first qualify at two seconds. This check applies to real and borrowed timelines.

### Keep the game clock

For an eligible group of n starting rounds, there are n × (n − 1) ordered cross-round pairs. For each starting time, try all other B timelines in that game on that side. An absent B stays absent. Average those yes/no results within the starting round, then weight all starting rounds equally. Pooling the pairs directly would give larger groups extra weight. Isolated starts are shown separately. The rotation in the viewer illustrates one pairing.

The signed difference in percentage points uses the original fractions. It can differ by 0.1 from subtracting the two displayed rates. The headline shows the sign even when the gap rounds to zero. The note “Direction held after excluding each series” requires 20 comparable starts over three series and the same nonzero sign after removing each series in turn. Neither a high rate nor a positive difference proves a call, intent or a better outcome.

### Choose a case

Within each circuit the program considers different characters observed on the same team, map, side and patch. Coverage is measured before examining the signed difference. Opponents that faced Cloud9 in the archive are listed first. Event labels, dates and roster counts describe the full original sample, including any series you remove from the comparison. A one-sided result offers a contrast case when the same circuit and time window contain a study with both outcomes. In practice, try the two-second window to see both outcomes. A link restores the local study number and time window. Practice links also restore an enabled series exclusion. Print your review queue before changing settings or reloading. The queue stays on the current page.

## Reproduce the build

Tested with Python 3.12.10, Node.js 24.19.0 and npm 11.17.0. Use the locked versions in the two dependency files. Installing dependencies and a browser may require internet access. Run these PowerShell commands from the project root.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
$env:Path = (Resolve-Path .venv\Scripts).Path + ";" + $env:Path
npm.cmd ci --ignore-scripts
npx.cmd playwright install chromium
npm.cmd test
npm.cmd run test:browser
npm.cmd run demo
npm.cmd run test:package
```

The package check rebuilds `dist/second-bell-0.3.1-practice.zip`, checks its contents and opens every invented case from an extracted copy on loopback. Stop any other server on port 9281 before the check.

The demo archive in `dist/` contains an explicit list of web assets, a fresh practice study, the license and third-party notices. Extract it to an empty folder and serve the folder at the root of a local origin with `python -m http.server 9281 --bind 127.0.0.1`. Then open [the static demo](http://127.0.0.1:9281/). It has no private mode. Do not serve the project or data directory with a general web server.

## Prepare an authorized local study

Only eligible participants who have read and accepted the [GRID license](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter/blob/main/LICENSE.md) should use this section. Point `STL_DATA_DIR` at the separately obtained starter. Keep all inputs and outputs outside repositories, sync folders and public servers. Use the same environment as above. These commands assume the starter is already in your private working area.

```powershell
$study = Join-Path $env:LOCALAPPDATA 'Cloud9Contest2026'
$env:STL_DATA_DIR = Join-Path $study 'grid'
$file = Join-Path $study 'second-bell-local.json'
python serve.py --prepare $file
python serve.py --source $file
```

The local server listens on 127.0.0.1. If no case qualifies it stops before writing a new file. Use a new output path for a different study. Optional `--start YYYY-MM-DD` and `--end YYYY-MM-DD` are inclusive. Repeated `--where field=value` options match the source label ignoring case. Quote terms containing spaces. Available fields are `circuit`, `team`, `map`, `side`, `patch`, `agent_a`, `ability_a`, `agent_b`, `ability_b`. Example filters for a smaller preparation are `--where circuit=GC --where side=defender`. Coverage requirements still apply.

The private results are for local contest use only. Closing the browser does not erase a prepared file. To disable it, put an empty `second-bell-local.stop` file beside it. A stopped server can also be started with `STL_STOP=1`. Private access closes at 23:00 UTC on February 3, 2027, or sooner if permission ends. An open view checks every 15 seconds and when visible again. Respect any earlier termination. Do not retain screenshots, copies or printouts past permission. Review the [notices](THIRD-PARTY-NOTICES.md) for rights and scope.

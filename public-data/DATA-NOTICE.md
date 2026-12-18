# Data notice
Source: Sky's The Limit 2026 GRID starter data (VCT Americas and Game Changers North America, 2025 and 2026).
What is here: small totals only. tells.json holds opening tells per team and map with counts, the rounds behind them (series id, game number, round number, date, opponent name) and two example rounds per tell with ability times. maps.json holds map outlines drawn from cast and plant positions, callout names and plant points.
What is not here: no raw match file, no per-event dump, no copy of the starter tables.
Team and map names are shown as text. No logos. No game art.
valorant-callouts.json: map callout names and positions from valorant-api.com. No images.
Rebuild: set STL_DATA_DIR to the starter folder and run python serve.py --prepare-public.
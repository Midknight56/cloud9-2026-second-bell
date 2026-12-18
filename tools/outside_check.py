"""Compare our round reads with the public vlr.gg match pages (a record somebody else wrote).
Usage: python tools/outside_check.py [out.json] [series id ...]
Needs STL_DATA_DIR and STL_WORK_DIR (run serve.py --prepare-public first so the work cache exists).
Reads the private work cache (derived, outside git). Writes a result file with totals and every difference."""
import sys, re, json, csv, subprocess, time, html, unicodedata
from pathlib import Path
import orjson
import os
GRID = Path(os.environ['STL_DATA_DIR'])
WORK = Path(os.environ['STL_WORK_DIR'])
OUT = WORK / 'outside'
OUT.mkdir(parents=True, exist_ok=True)
REPO = 'second-bell'
DEFAULT_SERIES = ['2748746', '2748750', '2775970', '2819676', '2819686', '2819694', '2819704', '2843066', '2843069']
def norm(s):
    s = html.unescape(s); s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode()
    s = re.sub(r'\(\d+\)', '', s)
    return re.sub(r'[^a-z0-9]', '', s.lower())
def get(url, name):
    f = OUT / name
    if not f.exists():
        subprocess.run(['curl', '-s', '-m', '40', '-A', 'Mozilla/5.0', '-o', str(f), url], check=True); time.sleep(1.5)
    return f.read_text(encoding='utf-8')
def team_results():
    """Cloud9's finished matches on vlr.gg, three pages (2025 to 2026)."""
    rows = []
    for page in (1, 2, 3):
        t = get(f'https://www.vlr.gg/team/matches/188/cloud9/?group=completed&page={page}', f'cloud9-results-{page}.html')
        for m in re.finditer(r'<a href="(/\d+/[^"]+)"[^>]*class="wf-card fc-flex m-item"(.*?)</a>', t, flags=re.S):
            txt = re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', m.group(2))).strip()
            d = re.search(r'(\d{4})/(\d{2})/(\d{2})', txt)
            rows.append({'url': m.group(1), 'date': '-'.join(d.groups()) if d else '', 'slug': m.group(1)})
    return rows
TYPE = {'elim': 'opponentEliminated', 'boom': 'bombExploded', 'defuse': 'bombDefused', 'time': 'timeExpired'}
def parse_vlr(t):
    games = []
    parts = re.split(r'<div class="vm-stats-game ', t)[1:]
    for p in parts:
        gid = re.match(r'[^>]*data-game-id="(\w+)"', p)
        if not gid or gid.group(1) == 'all': continue
        mp = re.search(r'<div class="map-name">\s*<span[^>]*>\s*([A-Za-z]+)', p)
        names = [re.sub(r'\s+', ' ', n).strip() for n in re.findall(r'<div class="team-name">\s*(.*?)\s*</div>', p, flags=re.S)[:2]]
        agents = re.findall(r'<span class="stats-sq mod-agent small"><img src="[^"]*/agents/([a-z/]+)\.png"', p)
        rounds = {}
        chunks = re.split(r'<div class="vlr-rounds-row-col[^"]*"\s+title="[^"]*">', p)[1:]
        for ch in chunks:
            num = re.match(r'\s*<div class="rnd-num">(\d+)</div>', ch)
            if not num: continue
            n = int(num.group(1))
            sqs = re.findall(r'<div class="rnd-sq ([^"]*)">(.*?)</div>', ch, flags=re.S)
            for idx, (cls, inner) in enumerate(sqs[:2]):
                if 'mod-win' in cls:
                    img = re.search(r'/round/(\w+)\.webp', inner)
                    rounds[n] = {'winner': idx, 'side': 'attacker' if 'mod-t' in cls else 'defender', 'type': TYPE.get(img.group(1)) if img else None}
        games.append({'map': mp.group(1).lower() if mp else None, 'teams': names, 'agents': agents, 'rounds': rounds})
    return games
def main():
    outfile = sys.argv[1] if len(sys.argv) > 1 else 'docs/outside-check.json'
    sids = sys.argv[2:] or DEFAULT_SERIES
    repo = REPO
    series = {r['series_id']: r for r in csv.DictReader(open(GRID / 'val' / 'series.csv', encoding='utf-8-sig'))}
    vlr = team_results()
    result = {'repo': repo, 'checked': []}
    tot = {'series': 0, 'games': 0, 'rounds': 0, 'round_winner_match': 0, 'side_match': 0, 'type_match': 0, 'plant_consistent': 0, 'maps_match': 0, 'agents_match': 0, 'agents_checked': 0}
    for sid in sids:
        s = series[sid]; opp_names = [norm(x) for x in re.sub(r'\(\d+\)', '', s['teams']).split(' vs ')]
        date = s['scheduled_start'][:10]
        cand = [v for v in vlr if v['date'] and abs((time.mktime(time.strptime(v['date'], '%Y-%m-%d')) - time.mktime(time.strptime(date, '%Y-%m-%d'))) / 86400) <= 2 and all(norm(n) in norm(v['slug']) for n in [x for x in opp_names if 'cloud9' not in x][:1])]
        if not cand: result['checked'].append({'sid': sid, 'error': 'no vlr match found', 'teams': s['teams'], 'date': date}); continue
        v = cand[0]; mid = v['url'].split('/')[1]
        page = get('https://www.vlr.gg/' + mid, mid + '.html'); games = parse_vlr(page)
        cache = orjson.loads((WORK / repo / 'series' / f'{sid}.json').read_bytes())
        facts = cache['plants'] if 'plants' in cache else cache['facts']
        fmap = {(g, r): f for _, g, r, f in facts}
        ours = {}
        for r in cache['rounds']: ours.setdefault(r['number'], []).append(r)
        entry = {'sid': sid, 'teams': s['teams'], 'date': date, 'vlr': 'https://www.vlr.gg/' + mid, 'games': [], 'mismatches': []}
        tot['series'] += 1
        for num, rs in sorted(ours.items()):
            same = [i for i, x in enumerate(games) if x['map'] == rs[0]['map']]
            if not same: entry['mismatches'].append(f'game {num} map {rs[0]["map"]} not on vlr'); continue
            if same[0] != num - 1: entry.setdefault('orderNotes', []).append(f'our game {num} ({rs[0]["map"]}) is vlr game {same[0] + 1}')
            g = games[same[0]]; tot['games'] += 1
            names = {t['id']: t['name'] for t in rs[0]['teams']}
            ok_map = (rs[0]['map'] == g['map']); tot['maps_match'] += ok_map
            if not ok_map: entry['mismatches'].append(f'game {num} map {rs[0]["map"]} vs vlr {g["map"]}')
            vteams = [norm(n) for n in g['teams']]
            # agents: our first round roster per team versus vlr agent list (10 icons: team1 first 5, team2 next 5)
            tot['agents_checked'] += 1
            ouragents = {norm(t['name']): sorted(a.replace('/', '') for a in t['agents']) for t in rs[0]['teams']}
            va = [sorted(a.replace('/', '') for a in g['agents'][i * 5:(i + 1) * 5]) for i in range(2)]
            vt = {vteams[0]: va[0], vteams[1]: va[1]} if len(g['agents']) >= 10 else {}
            agent_ok = bool(vt) and all(vt.get(k) == v for k, v in ouragents.items())
            tot['agents_match'] += agent_ok
            if not agent_ok: entry['mismatches'].append(f'game {num} agents differ: ours {ouragents} vlr {vt}')
            gstats = {'game': num, 'map': g['map'], 'rounds': 0, 'winner': 0, 'side': 0, 'type': 0, 'plant': 0}
            for r in rs:
                f = fmap.get((r['sid'], r['gid'], r['rid'])) if False else fmap.get((r['gid'], r['rid']))
                vr = g['rounds'].get(r['round'])
                if f is None or vr is None: entry['mismatches'].append(f'game {num} round {r["round"]}: no fact or no vlr round'); continue
                tot['rounds'] += 1; gstats['rounds'] += 1
                wname = norm(names.get(f['winner'], '')); vwin = vteams[vr['winner']]
                wside = next(t['side'] for t in r['teams'] if t['id'] == f['winner'])
                a = wname == vwin; b = wside == vr['side']; c = f['winType'] == vr['type']
                planted = f.get('plantMs') is not None
                d = (planted if vr['type'] in ('bombExploded', 'bombDefused') else (not planted if vr['type'] == 'timeExpired' else True))
                for k, ok in (('winner', a), ('side', b), ('type', c), ('plant', d)):
                    gstats[k] += ok
                tot['round_winner_match'] += a; tot['side_match'] += b; tot['type_match'] += c; tot['plant_consistent'] += d
                if not (a and b and c and d): entry['mismatches'].append(f'game {num} round {r["round"]}: winner {a} side {b} type {c} plant {d} (ours {f["winType"]} {wname}, vlr {vr["type"]} {vwin})')
            entry['games'].append(gstats)
        result['checked'].append(entry)
    result['totals'] = tot
    Path(outfile).write_text(json.dumps(result, indent=1, ensure_ascii=False), encoding='utf-8')
    print(json.dumps(tot)); [print(c['sid'], c.get('error') or (len(c['games']), 'games', len(c['mismatches']), 'mismatches')) for c in result['checked']]
if __name__ == '__main__':
    main()

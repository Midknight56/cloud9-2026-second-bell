/** The feed writes names in small letters with hyphens. The game writes these in its own way. */
const inItsOwnWay = new Map([
    ['kay/o', 'KAY/O'],
    ['flash-drive', 'FLASH/drive'],
    ['frag-ment', 'FRAG/ment'],
    ['null-cmd', 'NULL/cmd'],
    ['zero-point', 'ZERO/point'],
    ['from-the-shadows', 'From the Shadows'],
    ['gravnet', 'GravNet'],
    ['light-speed', 'Lightspeed'],
    ['nebula-dissipate', 'Nebula / Dissipate'],
    ['pick-me-up', 'Pick-me-up'],
]);
export function title(s) {
    return inItsOwnWay.get(s) ?? s
        .split('-')
        .map((part) => part.split('/').map((word) => word ? word[0].toUpperCase() + word.slice(1) : word).join('/'))
        .join(' ');
}
export function signalWords(tell, map) {
    const start = `${title(tell.agent)}'s ${title(tell.ability)}`;
    if (tell.kind === 'any')
        return `${start} in the first 20 s`;
    if (tell.kind === 'band') {
        return tell.band === 'mid'
            ? `${start} between 8 and 20 s`
            : `${start} before 8 s`;
    }
    const [gx, gy] = tell.zone ?? [0, 0];
    const index = gy * 3 + gx;
    const label = map?.zones?.[index];
    return `${start} from ${label || `zone ${index + 1} of 9`}`;
}
export function tellSentence(group, tell, map) {
    return `When ${group.team} uses ${signalWords(tell, map)}, it plants at ${title(group.map)} ${tell.site} ${tell.hits} times in ${tell.rounds}.`;
}
/** For text that is already escaped: a line break must not part "20 s", "A 36" or "in 13." */
export function keepWhole(html) {
    return html.replace(/\d+ s\b|\b[A-C] \d+( times)?\b|\bin \d+\.$/g, '<span class="keep">$&</span>');
}
export function usualWords(_group, tell) {
    return `Usual share of ${tell.site}: ${Math.round(100 * tell.usual)}%. With this signal: ${Math.round(100 * tell.share)}%.`;
}
const grades = {
    strict: {
        label: 'Very strong',
        order: 3,
        text: 'At least 12 rounds, 85% to one site, 35 points above the usual share, and it holds when any one series is removed.',
    },
    proven: {
        label: 'Strong',
        order: 2,
        text: 'At least 12 rounds, 80% to one site, 30 points above the usual share, and it holds when any one series is removed.',
    },
    likely: {
        label: 'Likely',
        order: 1,
        text: 'At least 10 rounds, 80% to one site, 30 points above the usual share.',
    },
    watch: {
        label: 'Watch',
        order: 0,
        text: 'At least 8 rounds, 75% to one site, 25 points above the usual share.',
    },
};
export function gradeInfo(grade) {
    return grades[grade];
}
/** The counts of the data report in plain words, in the order in which a reader asks for them. */
const reportWords = [
    ['target series', 'Series in the data'],
    ['excluded series: excluded session or known map issue', 'Series left out, because the recording restarted or the map data has a known fault'],
    ['excluded series: reversal needs review', 'Series left out, because the feed withdrew an event that it had sent'],
    ['processed series', 'Series used'],
    ['overtime', 'Overtime rounds left out'],
    ['roster or side', 'Rounds left out, because a player or a side was missing'],
    ['short opening', 'Rounds left out, because they ended within 20 seconds'],
    ['unconfirmed game', 'Rounds left out, because the game has no confirmed end'],
    ['accepted', 'Rounds used'],
];
/** A count of zero is not listed. A reason without words here keeps its own name, so nothing is hidden. */
export function reportLines(report) {
    const known = new Set(reportWords.map(([name]) => name));
    const rest = Object.entries(report).filter(([name]) => !known.has(name)).sort(([a], [b]) => a.localeCompare(b));
    return [...reportWords.map(([name, words]) => [words, report[name] ?? 0]), ...rest].filter(([, count]) => count > 0);
}
export function chanceLine(shuffle, grade, words = 'Tells this strong, all teams') {
    const result = shuffle[grade];
    const chance = String(Math.round(result.chance_mean * 10) / 10);
    return `${words}: ${result.real}. By chance: about ${chance}.`;
}
/** The numbers behind chanceLineFor. A tell is compared with signals of its own kind only: timing tells against timing signals, cast spots against all signals. The words name the kind and say that the count is for all teams, so a 4 is not read as the count of this team. */
export function chanceNumbers(file, tell) {
    const timeOnly = tell.kind === 'zone' ? undefined : file.shuffleWithoutZones;
    const result = (timeOnly ?? file.shuffle)[tell.grade];
    return {
        real: result.real,
        chance: String(Math.round(result.chance_mean * 10) / 10),
        trials: result.trials,
        words: timeOnly ? 'Timing tells this strong, all teams' : 'Tells this strong, all teams',
    };
}
export function chanceLineFor(file, tell) {
    const timeOnly = tell.kind === 'zone' ? undefined : file.shuffleWithoutZones;
    return chanceLine(timeOnly ?? file.shuffle, tell.grade, chanceNumbers(file, tell).words);
}
export function teamList(data) {
    const teams = new Map();
    for (const group of data.tells.groups) {
        const key = `${group.team}\0${group.circuit}`;
        const entry = teams.get(key) ?? { team: group.team, circuit: group.circuit, groups: 0, tells: 0 };
        entry.groups += 1;
        entry.tells += group.tells.filter((tell) => tell.grade === 'strict' || tell.grade === 'proven').length;
        teams.set(key, entry);
    }
    return [...teams.values()]
        .sort((a, b) => {
        const aCloud9 = a.team.toLowerCase().includes('cloud9');
        const bCloud9 = b.team.toLowerCase().includes('cloud9');
        return Number(bCloud9) - Number(aCloud9) || a.team.localeCompare(b.team);
    })
        .map((entry) => ({
        ...entry,
        label: entry.circuit === 'GC' && !/\bGC$/.test(entry.team) ? `${entry.team} (GC)` : entry.team,
    }));
}
export function mapsFor(data, team, circuit) {
    const maps = new Map();
    for (const group of data.tells.groups) {
        if (group.team !== team || group.circuit !== circuit)
            continue;
        const entry = maps.get(group.map) ?? { map: group.map, rounds: 0, tells: 0, best: null };
        entry.rounds += group.rounds;
        for (const tell of group.tells) {
            if (tell.grade === 'strict' || tell.grade === 'proven')
                entry.tells += 1;
            if (entry.best === null || gradeInfo(tell.grade).order > gradeInfo(entry.best).order)
                entry.best = tell.grade;
        }
        maps.set(group.map, entry);
    }
    // With no strong tell on any map, a map with a weaker tell comes before a map with none
    const weaker = (entry) => entry.tells || entry.best === null ? 0 : gradeInfo(entry.best).order + 1;
    return [...maps.values()].sort((a, b) => b.tells - a.tells || weaker(b) - weaker(a) || b.rounds - a.rounds || a.map.localeCompare(b.map));
}
export function groupFor(data, team, circuit, map) {
    return data.tells.groups.find((group) => group.team === team && group.circuit === circuit && group.map === map);
}
export function sortedTells(group, minGrade = 'watch') {
    const minimum = gradeInfo(minGrade).order;
    return group.tells
        .filter((tell) => gradeInfo(tell.grade).order >= minimum)
        .sort((a, b) => gradeInfo(b.grade).order - gradeInfo(a.grade).order ||
        b.lift - a.lift ||
        b.hits - a.hits ||
        a.agent.localeCompare(b.agent) ||
        a.ability.localeCompare(b.ability));
}
export function featuredTell(data) {
    const candidates = data.tells.groups.flatMap((group) => group.tells.map((tell) => ({ group, tell })));
    candidates.sort((a, b) => {
        const aWhen = a.tell.kind === 'zone' ? 1 : 0;
        const bWhen = b.tell.kind === 'zone' ? 1 : 0;
        const aCloud9 = a.group.team.toLowerCase().includes('cloud9') && gradeInfo(a.tell.grade).order >= gradeInfo('proven').order;
        const bCloud9 = b.group.team.toLowerCase().includes('cloud9') && gradeInfo(b.tell.grade).order >= gradeInfo('proven').order;
        return aWhen - bWhen ||
            Number(bCloud9) - Number(aCloud9) ||
            gradeInfo(b.tell.grade).order - gradeInfo(a.tell.grade).order ||
            b.tell.hits - a.tell.hits ||
            b.tell.lift - a.tell.lift;
    });
    return candidates[0];
}
export function monogram(agent) {
    return title(agent).replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase();
}
/** The strongest very strong tell of each other team and map pair, most rounds first (the ticker under the screen). */
export function elsewhereTells(data, current, limit = 3) {
    const best = new Map();
    for (const group of data.tells.groups) {
        if (current && group.team === current.team && group.circuit === current.circuit && group.map === current.map)
            continue;
        for (const tell of group.tells) {
            if (tell.grade !== 'strict')
                continue;
            const key = `${group.team}\0${group.circuit}\0${group.map}`;
            const old = best.get(key);
            if (!old || tell.rounds > old.tell.rounds || (tell.rounds === old.tell.rounds && tell.share > old.tell.share)) {
                best.set(key, { group, tell });
            }
        }
    }
    return [...best.values()]
        .sort((a, b) => b.tell.rounds - a.tell.rounds || b.tell.share - a.tell.share || a.group.team.localeCompare(b.group.team))
        .slice(0, limit);
}
export function rowsByHit(tell) {
    return {
        hits: tell.rows.filter((row) => row.hit),
        misses: tell.rows.filter((row) => !row.hit),
    };
}
export function queueKey(row) {
    return `${row.sid}/${row.number}/${row.round}`;
}
export function stripPercent(ms) {
    const percentage = Math.min(100, Math.max(0, ms / 200));
    return Math.round(percentage * 10) / 10;
}
function isObject(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
export async function loadData(fetchFn) {
    const tellsUrl = 'public-data/tells.json';
    const mapsUrl = 'public-data/maps.json';
    const [tellsResponse, mapsResponse] = await Promise.all([fetchFn(tellsUrl), fetchFn(mapsUrl)]);
    if (!tellsResponse.ok)
        throw new Error(`Could not load ${tellsUrl}`);
    if (!mapsResponse.ok)
        throw new Error(`Could not load ${mapsUrl}`);
    const [tells, maps] = await Promise.all([tellsResponse.json(), mapsResponse.json()]);
    if (!isObject(tells) || !Array.isArray(tells.groups) || !Array.isArray(tells.bars) || !isObject(tells.shuffle)) {
        throw new Error('Unexpected data shape');
    }
    return { tells: tells, maps: maps };
}

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  chanceLineFor,
  chanceLine,
  chanceNumbers,
  elsewhereTells,
  featuredTell,
  gradeInfo,
  groupFor,
  loadData,
  mapsFor,
  monogram,
  queueKey,
  reportLines,
  rowsByHit,
  signalWords,
  sortedTells,
  stripPercent,
  teamList,
  tellSentence,
  title,
  usualWords,
} from '../web/model.js'

const zones = ['A Main', 'A Link', 'A Site', 'B Main', 'B Link', 'B Site', 'C Main', 'C Link', 'C Site']
const map = { zones }

function makeTell(overrides = {}) {
  return {
    agent: 'neon',
    ability: 'fast-lane',
    kind: 'band',
    band: 'early',
    zone: null,
    site: 'C',
    hits: 15,
    rounds: 16,
    share: 0.9375,
    usual: 0.51,
    lift: 0.43,
    series: 5,
    grade: 'strict',
    holds: true,
    rows: [
      { sid: 'a', number: 1, round: 5, date: '2025-01-16', opp: 'LOUD', site: 'C', hit: true },
      { sid: 'b', number: 2, round: 9, date: '2025-01-17', opp: 'NRG', site: 'A', hit: false },
    ],
    examples: { hit: null, miss: null },
    ...overrides,
  }
}

function makeGroup(overrides = {}) {
  return {
    team: 'Cloud9',
    teamId: 'c9',
    circuit: 'GC',
    map: 'lotus',
    rounds: 30,
    siteSplit: { A: 10, B: 8, C: 12 },
    tells: [makeTell()],
    ...overrides,
  }
}

const group = makeGroup()
const otherGroup = makeGroup({
  team: 'Other Team',
  teamId: 'other',
  circuit: 'VCT',
  tells: [makeTell({ grade: 'likely' })],
})
const data = {
  tells: {
    bars: [
      { name: 'watch', minRounds: 8, minShare: 0.75, minLift: 0.25 },
      { name: 'likely', minRounds: 10, minShare: 0.8, minLift: 0.3 },
      { name: 'proven', minRounds: 12, minShare: 0.8, minLift: 0.3 },
      { name: 'strict', minRounds: 12, minShare: 0.85, minLift: 0.35 },
    ],
    shuffle: {
      watch: { real: 1, chance_mean: 4, chance_max: 6, trials: 20 },
      likely: { real: 2, chance_mean: 4.25, chance_max: 6, trials: 20 },
      proven: { real: 3, chance_mean: 2, chance_max: 3, trials: 20 },
      strict: { real: 4, chance_mean: 1, chance_max: 2, trials: 20 },
    },
    groups: [group, otherGroup],
    sites: {},
    report: {},
    generated: '2026-12-18',
    range: ['2025-01-16', '2026-11-30'],
    counts: { rounds: 46, plantedRounds: 40, series: 8, teams: 2, groups: 2 },
  },
  maps: { lotus: map },
}

test('title formats agent, ability, and map names', () => {
  assert.equal(title('kay/o'), 'KAY/O')
  assert.equal(title('frag-ment'), 'FRAG/ment')
  assert.equal(title('light-speed'), 'Lightspeed')
  assert.equal(title("hunter's-fury"), "Hunter's Fury")
  assert.equal(title('fast-lane'), 'Fast Lane')
  assert.equal(title('lotus'), 'Lotus')
})

test('signalWords formats each tell kind and uses the zone fallback', () => {
  assert.equal(signalWords(makeTell({ kind: 'any' }), map), "Neon's Fast Lane in the first 20 s")
  assert.equal(signalWords(makeTell({ kind: 'band', band: 'early' }), map), "Neon's Fast Lane before 8 s")
  assert.equal(signalWords(makeTell({ kind: 'band', band: 'mid' }), map), "Neon's Fast Lane between 8 and 20 s")
  assert.equal(signalWords(makeTell({ kind: 'zone', zone: [0, 1] }), map), "Neon's Fast Lane from B Main")
  assert.equal(signalWords(makeTell({ kind: 'zone', zone: [2, 1] }), undefined), "Neon's Fast Lane from zone 6 of 9")
  assert.equal(signalWords(makeTell({ kind: 'zone', zone: [1, 0] }), { zones: [] }), "Neon's Fast Lane from zone 2 of 9")
})

test('tellSentence and usualWords use the coach wording exactly', () => {
  assert.equal(
    tellSentence(group, makeTell(), map),
    "When Cloud9 uses Neon's Fast Lane before 8 s, it plants at Lotus C 15 times in 16.",
  )
  assert.equal(
    usualWords(group, makeTell()),
    'Usual share of C: 51%. With this signal: 94%.',
  )
})

test('gradeInfo returns the four specified grade descriptions', () => {
  assert.deepEqual(gradeInfo('strict'), {
    label: 'Very strong',
    order: 3,
    text: 'At least 12 rounds, 85% to one site, 35 points above the usual share, and it holds when any one series is removed.',
  })
  assert.deepEqual(gradeInfo('proven'), {
    label: 'Strong',
    order: 2,
    text: 'At least 12 rounds, 80% to one site, 30 points above the usual share, and it holds when any one series is removed.',
  })
  assert.deepEqual(gradeInfo('likely'), {
    label: 'Likely',
    order: 1,
    text: 'At least 10 rounds, 80% to one site, 30 points above the usual share.',
  })
  assert.deepEqual(gradeInfo('watch'), {
    label: 'Watch',
    order: 0,
    text: 'At least 8 rounds, 75% to one site, 25 points above the usual share.',
  })
})

test('chanceLine rounds to one decimal and drops a trailing zero', () => {
  assert.equal(chanceLine(data.tells.shuffle, 'likely'), 'Tells this strong, all teams: 2. By chance: about 4.3.')
  assert.equal(chanceLine(data.tells.shuffle, 'watch'), 'Tells this strong, all teams: 1. By chance: about 4.')
})

test('teamList puts Cloud9 teams first and adds the GC label', () => {
  const withAlpha = {
    ...data,
    tells: {
      ...data.tells,
      groups: [group, otherGroup, makeGroup({ team: 'Alpha Team', circuit: 'VCT' })],
    },
  }
  assert.deepEqual(teamList(withAlpha), [
    { team: 'Cloud9', circuit: 'GC', label: 'Cloud9 (GC)', groups: 1, tells: 1 },
    { team: 'Alpha Team', circuit: 'VCT', label: 'Alpha Team', groups: 1, tells: 1 },
    { team: 'Other Team', circuit: 'VCT', label: 'Other Team', groups: 1, tells: 0 },
  ])
})

test('a team with no strong tell opens on a map that has a tell, not on the map with the most rounds', () => {
  const none = makeGroup({ map: 'ascent', rounds: 100, tells: [] })
  const lead = makeGroup({ map: 'haven', rounds: 30, tells: [makeTell({ grade: 'watch' })] })
  const likely = makeGroup({ map: 'bind', rounds: 26, tells: [makeTell({ grade: 'likely' })] })
  const weak = { ...data, tells: { ...data.tells, groups: [none, lead, likely] } }
  assert.deepEqual(mapsFor(weak, 'Cloud9', 'GC').map((entry) => entry.map), ['bind', 'haven', 'ascent'])
})

test('mapsFor orders by strict and proven tell counts, then rounds and name', () => {
  const secondC9Group = makeGroup({
    map: 'ascent',
    rounds: 100,
    tells: [makeTell({ grade: 'watch' })],
  })
  const thirdC9Group = makeGroup({
    map: 'haven',
    rounds: 20,
    tells: [makeTell({ grade: 'proven' }), makeTell({ grade: 'strict' })],
  })
  const bindGroup = makeGroup({ map: 'bind', rounds: 20, tells: [makeTell({ grade: 'proven' })] })
  const iceboxGroup = makeGroup({ map: 'icebox', rounds: 20, tells: [makeTell({ grade: 'strict' })] })
  const breezeGroup = makeGroup({ map: 'breeze', rounds: 10, tells: [makeTell({ grade: 'strict' })] })
  const multipleMaps = {
    ...data,
    tells: { ...data.tells, groups: [group, secondC9Group, thirdC9Group, bindGroup, iceboxGroup, breezeGroup, otherGroup] },
  }
  assert.deepEqual(mapsFor(multipleMaps, 'Cloud9', 'GC'), [
    { map: 'haven', rounds: 20, tells: 2, best: 'strict' },
    { map: 'lotus', rounds: 30, tells: 1, best: 'strict' },
    { map: 'bind', rounds: 20, tells: 1, best: 'proven' },
    { map: 'icebox', rounds: 20, tells: 1, best: 'strict' },
    { map: 'breeze', rounds: 10, tells: 1, best: 'strict' },
    { map: 'ascent', rounds: 100, tells: 0, best: 'watch' },
  ])
  assert.equal(groupFor(data, 'Cloud9', 'GC', 'lotus'), group)
  assert.equal(groupFor(data, 'missing', 'GC', 'lotus'), undefined)
})

test('sortedTells orders by grade, lift, hits, then agent and ability', () => {
  const tells = [
    makeTell({ grade: 'likely', agent: 'astra' }),
    makeTell({ grade: 'strict', lift: 0.4, hits: 12, agent: 'jett' }),
    makeTell({ grade: 'strict', lift: 0.4, hits: 15, agent: 'raze' }),
    makeTell({ grade: 'strict', lift: 0.5, hits: 10, agent: 'neon' }),
    makeTell({ grade: 'strict', lift: 0.3, hits: 12, agent: 'jett', ability: 'a-ability' }),
    makeTell({ grade: 'strict', lift: 0.3, hits: 12, agent: 'jett', ability: 'z-ability' }),
    makeTell({ grade: 'strict', lift: 0.3, hits: 12, agent: 'raze' }),
  ]
  assert.deepEqual(sortedTells(makeGroup({ tells })), [tells[3], tells[2], tells[1], tells[4], tells[5], tells[6], tells[0]])
  assert.deepEqual(sortedTells(makeGroup({ tells }), 'proven'), [tells[3], tells[2], tells[1], tells[4], tells[5], tells[6]])
})

test('featuredTell prefers a when tell, then a qualifying Cloud9 tell', () => {
  const whenData = {
    ...data,
    tells: {
      ...data.tells,
      groups: [makeGroup({
        tells: [
          makeTell({ kind: 'zone', zone: [0, 0], grade: 'strict' }),
          makeTell({ kind: 'band', band: 'mid', grade: 'strict' }),
        ],
      }), otherGroup],
    },
  }
  assert.equal(featuredTell(whenData).tell.kind, 'band')

  const cloud9Data = {
    ...data,
    tells: {
      ...data.tells,
      groups: [
        makeGroup({ tells: [makeTell({ kind: 'band', grade: 'proven', hits: 12 })] }),
        makeGroup({ team: 'Other Team', circuit: 'VCT', tells: [makeTell({ kind: 'band', grade: 'strict', hits: 100 })] }),
      ],
    },
  }
  assert.equal(featuredTell(cloud9Data).group.team, 'Cloud9')
  assert.equal(featuredTell(cloud9Data).tell.grade, 'proven')
})

test('rowsByHit preserves row order and queueKey identifies a round', () => {
  const rows = makeTell().rows
  assert.deepEqual(rowsByHit(makeTell()), { hits: [rows[0]], misses: [rows[1]] })
  assert.equal(queueKey(rows[0]), 'a/1/5')
})

test('stripPercent clamps and rounds positions on the twenty second strip', () => {
  assert.equal(stripPercent(4200), 21)
  assert.equal(stripPercent(25000), 100)
})

test('loadData fetches both relative URLs and returns their JSON', async () => {
  const urls = []
  const result = await loadData(async (url) => {
    urls.push(url)
    return { ok: true, json: async () => (url.endsWith('tells.json') ? data.tells : data.maps) }
  })
  assert.deepEqual(urls, ['public-data/tells.json', 'public-data/maps.json'])
  assert.deepEqual(result, data)
})

test('loadData reports failed responses and unexpected tells shapes', async () => {
  await assert.rejects(
    loadData(async (url) => ({ ok: !url.endsWith('maps.json'), json: async () => ({}) })),
    { message: 'Could not load public-data/maps.json' },
  )
  for (const invalidTells of [
    { bars: {}, groups: [], shuffle: {} },
    { bars: [], groups: {}, shuffle: {} },
    { bars: [], groups: [], shuffle: [] },
  ]) {
    await assert.rejects(
      loadData(async (url) => ({ ok: true, json: async () => (url.endsWith('tells.json') ? invalidTells : {}) })),
      { message: 'Unexpected data shape' },
    )
  }
})
test('chanceLineFor compares a timing tell with timing signals only', () => {
  const shuffle = { strict: { real: 30, chance_mean: 0.8, chance_max: 5, trials: 200 } }
  const timeOnly = { strict: { real: 4, chance_mean: 0.5, chance_max: 2, trials: 200 } }
  const file = { shuffle, shuffleWithoutZones: timeOnly }
  assert.equal(chanceLineFor(file, { kind: 'band', grade: 'strict' }), 'Timing tells this strong, all teams: 4. By chance: about 0.5.')
  assert.equal(chanceLineFor(file, { kind: 'zone', grade: 'strict' }), 'Tells this strong, all teams: 30. By chance: about 0.8.')
  assert.equal(chanceLineFor({ shuffle }, { kind: 'band', grade: 'strict' }), 'Tells this strong, all teams: 30. By chance: about 0.8.')
})

test('monogram gives two capital letters for an agent chip', () => {
  assert.equal(monogram('neon'), 'NE')
  assert.equal(monogram('kay/o'), 'KA')
  assert.equal(monogram('x'), 'X')
})

test('elsewhereTells lists the strongest very strong tell of other team and map pairs, most rounds first', () => {
  const mk = (team, map, hits, rounds, grade = 'strict') => makeGroup({ team, teamId: team, map, circuit: 'VCT', tells: [makeTell({ hits, rounds, grade })] })
  const file = {
    ...data,
    tells: {
      ...data.tells,
      groups: [
        mk('Cloud9', 'lotus', 15, 16),
        mk('Alpha', 'haven', 21, 21),
        mk('Alpha', 'haven', 12, 12),
        mk('Beta', 'split', 14, 15),
        mk('Gamma', 'pearl', 13, 14, 'likely'),
        mk('Delta', 'ascent', 13, 14),
      ],
    },
  }
  const list = elsewhereTells(file, { team: 'Cloud9', circuit: 'VCT', map: 'lotus' }, 3)
  assert.deepEqual(list.map((x) => `${x.group.team} ${x.group.map} ${x.tell.hits}/${x.tell.rounds}`), ['Alpha haven 21/21', 'Beta split 14/15', 'Delta ascent 13/14'])
  assert.equal(elsewhereTells(file, null, 10).length, 4)
})

test('chanceNumbers returns the real count and the chance count that chanceLineFor words', () => {
  const shuffle = { strict: { real: 30, chance_mean: 0.83, chance_max: 5, trials: 200 } }
  const timeOnly = { strict: { real: 4, chance_mean: 0.5, chance_max: 2, trials: 200 } }
  const file = { shuffle, shuffleWithoutZones: timeOnly }
  assert.deepEqual(chanceNumbers(file, { kind: 'band', grade: 'strict' }), { real: 4, chance: '0.5', trials: 200, words: 'Timing tells this strong, all teams' })
  assert.deepEqual(chanceNumbers(file, { kind: 'zone', grade: 'strict' }), { real: 30, chance: '0.8', trials: 200, words: 'Tells this strong, all teams' })
})

test('reportLines says in plain words what each count of the data report means', () => {
  assert.deepEqual(reportLines({
    accepted: 13659,
    'excluded series: reversal needs review': 12,
    'new reason': 3,
    overtime: 227,
    'processed series': 277,
    'target series': 295,
    'unconfirmed game': 0,
  }), [
    ['Series in the data', 295],
    ['Series left out, because the feed withdrew an event that it had sent', 12],
    ['Series used', 277],
    ['Overtime rounds left out', 227],
    ['Rounds used', 13659],
    ['new reason', 3],
  ])
  const { report } = JSON.parse(readFileSync(new URL('../public-data/tells.json', import.meta.url), 'utf8'))
  const names = Object.keys(report)
  assert.deepEqual(reportLines(report).filter(([words]) => names.includes(words)), [], 'no count keeps the name it has inside the data file')
})

import assert from 'node:assert/strict'
import test from 'node:test'
import { groupByTell, questionsFor, queueFromJson, sortQueue } from '../web/queue-parts.js'

const item = (key, overrides = {}) => ({
  key,
  team: 'Alpha',
  map: 'Ascent',
  tell: 'Tell A',
  sid: 'series-a',
  number: 1,
  round: 1,
  date: '2025-01-01',
  opp: 'Opponent',
  site: 'A',
  hit: true,
  ...overrides,
})

test('sortQueue orders team, map, tell, date, sid, game number, and round', () => {
  const items = [
    item('team', { team: 'Bravo' }),
    item('map', { map: 'Bind' }),
    item('tell-z', { tell: 'Tell Z' }),
    item('date-later', { date: '2025-02-01' }),
    item('sid-z', { date: '2025-01-01', sid: 'series-z' }),
    item('game-10', { date: '2025-01-01', sid: 'series-a', number: 10 }),
    item('round-2', { date: '2025-01-01', sid: 'series-a', number: 1, round: 2 }),
    item('round-11', { date: '2025-01-01', sid: 'series-a', number: 1, round: 11 }),
    item('game-2', { date: '2025-01-01', sid: 'series-a', number: 2 }),
    item('sid-a', { date: '2025-01-01', sid: 'series-0' }),
    item('date-earlier', { date: '2024-12-31' }),
    item('tell-a', { tell: 'Tell 0' }),
  ]

  assert.deepEqual(sortQueue(items).map(({ key }) => key), [
    'tell-a', 'date-earlier', 'sid-a', 'round-2', 'round-11', 'game-2', 'game-10',
    'sid-z', 'date-later', 'tell-z', 'map', 'team',
  ])
  assert.equal(items[0].key, 'team', 'sorting does not mutate the input')
})

test('groupByTell returns sorted groups and their sorted rounds', () => {
  const items = [
    item('b', { team: 'Bravo', tell: 'Tell B' }),
    item('a-later', { date: '2025-02-01' }),
    item('a-earlier'),
  ]

  assert.deepEqual(groupByTell(items), [
    { tell: 'Tell A', team: 'Alpha', map: 'Ascent', items: [items[2], items[1]] },
    { tell: 'Tell B', team: 'Bravo', map: 'Ascent', items: [items[0]] },
  ])
})

test('queueFromJson rejects malformed JSON and drops items with missing or invalid fields', () => {
  const valid = item('kept')
  const missing = { ...valid }
  delete missing.site

  assert.deepEqual(queueFromJson('{'), [])
  assert.deepEqual(queueFromJson(JSON.stringify([valid, missing, { ...valid, hit: 'yes' }])), [valid])
  assert.deepEqual(queueFromJson(JSON.stringify({ items: [valid] })), [])
})

test('questionsFor includes the applicable follow and miss questions once each', () => {
  const noHits = [item('miss-1', { hit: false }), item('miss-2', { hit: false })]
  const hits = [item('hit-1'), item('hit-2')]

  assert.deepEqual(questionsFor(noHits), ['Why did the rounds that did not follow go to another site?'])
  assert.deepEqual(questionsFor(hits), ['What do the rounds that followed have in common?'])
  assert.deepEqual(questionsFor([...noHits, ...hits]), [
    'Why did the rounds that did not follow go to another site?',
    'What do the rounds that followed have in common?',
  ])
  assert.deepEqual(questionsFor([]), [])
})
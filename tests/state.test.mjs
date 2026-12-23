import assert from 'node:assert/strict'
import test from 'node:test'
import { hiddenByKind, parseHash, visibleTells, writeHash } from '../web/state.js'

const state = {
  team: { team: 'Teevee', circuit: 'GC' },
  map: 'lotus',
  minGrade: 'likely',
  kind: 'all',
  selected: 0,
  queue: {},
}

function tell(grade, kind) {
  return {
    grade,
    kind,
    band: kind === 'band' ? 'early' : null,
    lift: 0.4,
    hits: 12,
    agent: 'neon',
    ability: 'fast-lane',
  }
}

const group = {
  tells: [
    tell('watch', 'any'),
    tell('likely', 'zone'),
    tell('proven', 'band'),
    tell('strict', 'any'),
  ],
}

test('hash state round trips', () => {
  assert.deepEqual(parseHash(writeHash(state)), state)
})

test('invalid hash values are ignored without discarding valid fields', () => {
  assert.deepEqual(parseHash('#team=Teevee&circuit=GC&map=lotus&tell=-1&grade=strict&kind=sideways'), {
    ...state,
    minGrade: 'likely',
    selected: null,
  })
})

test('when signals include any and band tells but not zones', () => {
  assert.deepEqual(visibleTells(group, { ...state, minGrade: 'watch', kind: 'when' }).map((item) => item.kind), ['any', 'band', 'any'])
})

test('where signals include only zones', () => {
  assert.deepEqual(visibleTells(group, { ...state, minGrade: 'watch', kind: 'where' }).map((item) => item.kind), ['zone'])
})

test('type filters report tells hidden at the current grade bar', () => {
  assert.equal(hiddenByKind(group, { ...state, kind: 'when' }), 1)
  assert.equal(hiddenByKind(group, { ...state, kind: 'where' }), 2)
  assert.equal(hiddenByKind(group, { ...state, kind: 'all' }), 0)
  assert.equal(hiddenByKind(group, { ...state, minGrade: 'proven', kind: 'when' }), 0)
})

test('the grade bar excludes tells below its minimum', () => {
  assert.deepEqual(visibleTells(group, { ...state, minGrade: 'proven', kind: 'all' }).map((item) => item.grade), ['strict', 'proven'])
})
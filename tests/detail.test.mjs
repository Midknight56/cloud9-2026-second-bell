import assert from 'node:assert/strict'
import test from 'node:test'
import {
  nearestSite,
  plantColour,
  siteBars,
  stripMarkers,
  zoneRect,
} from '../web/detail-parts.js'

const group = {
  rounds: 20,
  siteSplit: { B: 8, A: 12 },
}

const tell = {
  agent: 'sova',
  ability: 'owl-drone',
  kind: 'band',
  band: 'early',
  site: 'A',
  rounds: 4,
  rows: [
    { site: 'A' },
    { site: 'B' },
    { site: 'A' },
    { site: 'A' },
  ],
}

test('siteBars sorts sites and reports whole-group and signal fractions', () => {
  assert.deepEqual(siteBars(group, tell), [
    { site: 'A', usual: 0.6, usualN: 12, withSignal: 0.75, withN: 3, isTell: true },
    { site: 'B', usual: 0.4, usualN: 8, withSignal: 0.25, withN: 1, isTell: false },
  ])
})

test('stripMarkers position uses and staggers labels across three rows', () => {
  const example = {
    uses: [
      { agent: 'viper', ability: 'poison-cloud', ms: 4200 },
      { agent: 'sova', ability: 'owl-drone', ms: 4200 },
      { agent: 'jett', ability: 'cloudburst', ms: 4200 },
      { agent: 'gekko', ability: 'dizzy', ms: 4200 },
    ],
  }
  const markers = stripMarkers(example, tell)
  assert.deepEqual(markers.map(({ left, row }) => [left, row]), [
    [21, 0], [21, 1], [21, 2], [21, 0],
  ])
  assert.equal(markers[1].signal, true)
  assert.equal(markers[0].signal, false)
  assert.equal(markers[1].label, "Sova's Owl Drone")
})

test('nearestSite compares normalized points against labeled centers', () => {
  assert.equal(nearestSite([0.72, 0.2], [
    { letter: 'A', nx: 0.1, ny: 0.2 },
    { letter: 'B', nx: 0.8, ny: 0.2 },
  ]), 'B')
})

test('zoneRect converts normalized zone axes to the rotated screen rule', () => {
  assert.deepEqual(zoneRect([2, 0]), { x: 0, y: 0, w: 160, h: 160 })
})

test('plantColour assigns the specified site colours', () => {
  assert.equal(plantColour('A'), '#64e5e3')
  assert.equal(plantColour('B'), '#ffc480')
  assert.equal(plantColour('C'), '#ff8fa3')
  assert.equal(plantColour('unknown'), '#64e5e3')
})
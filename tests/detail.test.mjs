import assert from 'node:assert/strict'
import test from 'node:test'
import {
  legendItems,
  nearestSite,
  plantColour,
  placeLabels,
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
  assert.equal(markers[1].label, "Sova's Owl Drone at 4.2 s", 'the spoken label says the second, not a place on the strip')
})

test('legendItems sorts uses by time, formats seconds, and marks the tell ability', () => {
  const example = {
    uses: [
      { agent: 'sova', ability: 'owl-drone', ms: 4200 },
      { agent: 'viper', ability: 'poison-cloud', ms: 4200 },
      { agent: 'jett', ability: 'cloudburst', ms: 10000 },
    ],
  }
  assert.deepEqual(legendItems(example, tell), [
    { n: 1, text: "1. Sova's Owl Drone at 4.2 s", signal: true },
    { n: 2, text: "2. Viper's Poison Cloud at 4.2 s", signal: false },
    { n: 3, text: "3. Jett's Cloudburst at 10 s", signal: false },
  ])
})

test('placeLabels keeps badges inside the map, clear of dots and other labels, deterministically', () => {
  const centres = [
    { letter: 'A', x: 100, y: 100 },
    { letter: 'B', x: 220, y: 100 },
  ]
  const dots = [{ x: 100, y: 100 }, { x: 109, y: 109 }, { x: 220, y: 100 }]
  const labels = placeLabels(centres, dots, 480)
  assert.deepEqual(labels, placeLabels(centres, dots, 480))
  for (const label of labels) {
    assert.ok(label.labelX - 13 >= 14 && label.labelX + 13 <= 466)
    assert.ok(label.labelY - 13 >= 14 && label.labelY + 13 <= 466)
    assert.ok(dots.every((dot) => Math.hypot(dot.x - label.labelX, dot.y - label.labelY) >= 16))
    assert.ok(dots.every((dot) => {
      const dx = Math.max(label.labelX - 13 - dot.x, 0, dot.x - (label.labelX + 13))
      const dy = Math.max(label.labelY - 13 - dot.y, 0, dot.y - (label.labelY + 13))
      return dx ** 2 + dy ** 2 >= 2.4 ** 2
    }))
  }
  assert.ok(Math.abs(labels[0].labelX - labels[1].labelX) >= 26 || Math.abs(labels[0].labelY - labels[1].labelY) >= 26)
})

test('placeLabels falls back to the first in-bounds position when all candidates are blocked', () => {
  const centre = { letter: 'A', x: 240, y: 240 }
  const dots = [30, 44, 58, 72].flatMap((ring) => [
    [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1],
  ].map(([dx, dy]) => ({ x: centre.x + dx * ring, y: centre.y + dy * ring })))
  const [label] = placeLabels([centre], dots, 480)
  assert.deepEqual([label.labelX, label.labelY], [240, 210])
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
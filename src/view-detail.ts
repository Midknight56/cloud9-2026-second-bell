import {
  chanceLineFor,
  chanceNumbers,
  gradeInfo,
  queueKey,
  rowsByHit,
  keepWhole,
  tellSentence,
  title,
  type Data,
  type Example,
  type Group,
  type MapEntry,
  type Row,
  type Tell,
} from './model.js'
import { visibleTells, type State } from './state.js'
import {
  legendItems,
  nearestSite,
  placeLabels,
  plantColour,
  siteBars,
  stripMarkers,
  zoneRect,
  type MapPoint,
  type SiteCentre,
} from './detail-parts.js'
import { queuedKey } from './queue-parts.js'

const esc = (value: unknown) => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
})[character]!)

function percentage(value: number): number {
  return Math.max(0, Math.min(100, value * 100))
}

function bar(label: string, count: number, total: number, width: number, className = ''): string {
  const text = `${count.toLocaleString('en-US')} of ${total.toLocaleString('en-US')}`
  return `<div class="site-measure ${className}"><span class="site-measure-label">${esc(label)}</span>
    <div class="bar" role="img" aria-label="${esc(text)}"><i style="width:${percentage(width)}%"></i></div>
    <span class="site-measure-count">${esc(text)}</span></div>`
}

function siteSplit(group: Group, tell: Tell): string {
  const rows = siteBars(group, tell).map((item) => `<div class="site-row${item.isTell ? ' is-tell' : ''}">
    <b class="site-letter">${esc(item.site)}</b>
    ${bar('Usual', item.usualN, group.rounds, item.usual, 'usual-bar')}
    ${bar('With this signal', item.withN, tell.rounds, item.withSignal, 'signal-bar')}
  </div>`).join('')
  return `<section id="site-split" class="detail-section" aria-labelledby="site-split-heading">
    <h3 id="site-split-heading">Where they plant</h3><div class="site-split-list">${rows}</div>
  </section>`
}

function strip(example: Example, tell: Tell, held: boolean): string {
  const markers = stripMarkers(example, tell).map((marker) => `<span class="use${marker.signal ? ' signal' : ''}${marker.left > 62 ? ' end' : marker.left < 14 ? ' begin' : ''}" style="left:${marker.left}%;--label-row:${marker.row}" role="img" aria-label="${esc(marker.label)}">
      <i aria-hidden="true"></i></span>`).join('')
  const legend = legendItems(example, tell).map((item) => `<li${item.signal ? ' class="signal"' : ''}>${esc(item.text)}</li>`).join('')
  const band = tell.kind === 'band'
    ? `<i class="band-shade ${tell.band === 'mid' ? 'mid' : 'early'}" aria-hidden="true"></i><i class="eight-second-mark" aria-hidden="true"></i>`
    : ''
  const ticks = [0, 5, 10, 15, 20].map((second) => `<span class="strip-tick${second === 0 ? ' first' : second === 20 ? ' last' : ''}" style="left:${second * 5}%"><i aria-hidden="true"></i><small>${second} s</small></span>`).join('')
  return `<figure class="strip-fig">
    <h4>${held ? 'A round where it held' : 'A round where it did not'}</h4>
    <div class="strip-stage" aria-label="Ability timeline from 0 to 20 seconds">
      <div class="strip-track">${band}${ticks}${markers}</div>
    </div>
    <ol class="strip-legend">${legend}</ol>
    <figcaption>${esc(example.date)} against ${esc(example.opp)} · game ${esc(example.number)}, round ${esc(example.round)} · planted at ${esc(example.site)}</figcaption>
  </figure>`
}

function strips(tell: Tell): string {
  const held = tell.examples.hit
    ? strip(tell.examples.hit, tell, true)
    : '<p class="note">No example round is available.</p>'
  const missed = tell.examples.miss
    ? strip(tell.examples.miss, tell, false)
    : `<p class="note">Every round with this signal went to ${esc(tell.site)}.</p>`
  return `<section id="strips" class="detail-section" aria-labelledby="strips-heading">
    <h3 id="strips-heading">Two rounds, side by side</h3><div class="strip-pair">${held}${missed}</div>
  </section>`
}

function densityRects(map: MapEntry): string {
  const { size, cells } = map.density
  const max = Math.max(0, ...cells)
  if (!size || !max) return ''
  const cellSize = 480 / size
  const gap = 1.1
  const rects: string[] = []
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const count = cells[row * size + col] ?? 0
      if (!count) continue
      const opacity = Math.min(0.92, 0.12 + 0.8 * Math.sqrt(count / max))
      const x = col * cellSize + gap / 2
      const y = 480 - (row + 1) * cellSize + gap / 2
      rects.push(`<rect class="density-cell" x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${(cellSize - gap).toFixed(2)}" height="${(cellSize - gap).toFixed(2)}" rx="2" fill="#45dbed" fill-opacity="${opacity.toFixed(2)}"/>`)
    }
  }
  return rects.join('')
}

function siteCentres(group: Group, data: Data, map: MapEntry | undefined): SiteCentre[] {
  const sites = data.tells.sites[group.map]
  if (!sites || !map) return []
  const width = map.bounds.max.x - map.bounds.min.x
  const height = map.bounds.max.y - map.bounds.min.y
  if (!width || !height) return []
  return sites.centers.map(([x, y], index) => ({
    letter: sites.letters[index] ?? String.fromCharCode(65 + index),
    nx: (x - map.bounds.min.x) / width,
    ny: (y - map.bounds.min.y) / height,
  }))
}

type LabelBox = { x: number; y: number; width: number; height: number }

function boxesIntersect(a: LabelBox, b: LabelBox): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
}

function spawnCallouts(map: MapEntry, dots: MapPoint[], sites: ReturnType<typeof placeLabels>): string {
  const accepted: LabelBox[] = sites.map(({ labelX, labelY }) => ({
    x: labelX - 13,
    y: labelY - 13,
    width: 26,
    height: 26,
  }))
  const output: string[] = []
  const order = (region: string) => (region.trim().toLowerCase() === 'spawn' ? 0 : region.trim().toLowerCase() === 'site' ? 2 : 1)
  const callouts = map.callouts
    .filter((item) => item.region.trim().toLowerCase() !== 'site')
    .sort((a, b) => order(a.region) - order(b.region))

  for (const callout of callouts) {
    const spawn = order(callout.region) === 0
    const label = callout.name.toUpperCase()
    const size = spawn ? 11 : 9
    const width = label.length * (size * 0.66) + 4
    const height = size + 4
    const originX = callout.ny * 480
    const x = spawn
      ? Math.max(6, Math.min(474 - width, originX))
      : Math.max(4 + width / 2, Math.min(476 - width / 2, originX))
    const originY = (1 - callout.nx) * 480
    const clampY = (y: number) => Math.max(height / 2 + 2, Math.min(478 - height / 2, y))
    const offsets = [0, ...Array.from({ length: 4 }, (_, index) => [-(index + 1) * 13, (index + 1) * 13]).flat()]
    let placed: { y: number; box: LabelBox } | undefined

    for (const offset of offsets) {
      const y = clampY(originY + offset)
      const left = spawn ? x : x - width / 2
      const box = { x: left, y: y - height / 2, width, height }
      const clearOfDots = dots.every((dot) => {
        const dx = Math.max(box.x - dot.x, 0, dot.x - (box.x + box.width))
        const dy = Math.max(box.y - dot.y, 0, dot.y - (box.y + box.height))
        return dx ** 2 + dy ** 2 >= ((dot.r ?? 2.4) + 1) ** 2
      })
      if (clearOfDots && accepted.every((other) => !boxesIntersect(box, other))) {
        placed = { y, box }
        break
      }
    }

    if (!placed) continue
    accepted.push(placed.box)
    output.push(`<text class="map-callout${spawn ? ' is-spawn' : ''}" x="${x}" y="${placed.y}" text-anchor="${spawn ? 'start' : 'middle'}" dominant-baseline="central" style="font-size:${size}px">${esc(label)}</text>`)
  }

  return output.join('')
}

function mapSection(group: Group, tell: Tell, data: Data, head = ''): string {
  const map = data.maps[group.map]
  if (!map) return `<section id="map-panel" class="detail-section"><h3>Plant spots on ${esc(title(group.map))}</h3><p class="note">Map layout unavailable.</p></section>`
  const centres = siteCentres(group, data, map)
  // The plants behind this tell are the big dots. One at the edge of the map moves in a little, so it stays whole.
  const inside = (value: number) => Math.max(6, Math.min(474, value))
  const own = tell.rows.map(({ at: [nx, ny], site }) => ({ x: inside(ny * 480), y: inside((1 - nx) * 480), r: 6, site }))
  const ownPlants = own.map(({ x, y, site }) => `<circle class="own-plant" cx="${x}" cy="${y}" r="5" fill="${plantColour(site)}"/>`).join('')
  const dots = [...map.plants.map(([nx, ny]) => ({ x: ny * 480, y: (1 - nx) * 480 })), ...own]
  const plants = map.plants.map(([nx, ny]) => {
    const site = nearestSite([nx, ny], centres)
    return `<circle class="plant-dot" cx="${ny * 480}" cy="${(1 - nx) * 480}" r="2.4" fill="${plantColour(site)}"/>`
  }).join('')
  const siteLabels = placeLabels(centres.map((centre) => ({
    letter: centre.letter,
    x: centre.ny * 480,
    y: (1 - centre.nx) * 480,
  })), dots, 480)
  const leaders = siteLabels
    .filter((label) => Math.hypot(label.x - label.labelX, label.y - label.labelY) > 20)
    .map((label) => `<line class="map-site-leader" x1="${label.x}" y1="${label.y}" x2="${label.labelX}" y2="${label.labelY}"/>`)
    .join('')
  const siteBadges = siteLabels.map((label) => `<g class="map-site-label" role="img" aria-label="Site ${esc(label.letter)}">
      <circle cx="${label.labelX}" cy="${label.labelY}" r="13" fill="${plantColour(label.letter)}"/>
      <text x="${label.labelX}" y="${label.labelY}" text-anchor="middle" dominant-baseline="central">${esc(label.letter)}</text>
    </g>`).join('')
  const callouts = spawnCallouts(map, dots, siteLabels)
  const area = tell.kind === 'zone' && tell.zone
    ? (() => {
      const rect = zoneRect(tell.zone)
      return `<rect class="cast-area" x="${rect.x}" y="${rect.y}" width="${rect.w}" height="${rect.h}"/>`
    })()
    : ''
  const sites = centres.map((centre) => `<span><i style="background:${plantColour(centre.letter)}"></i>${esc(centre.letter)}</span>`).join('')
  const caption = `Big dots: the plants of the ${tell.rows.length} rounds behind this tell. Small dots: every plant by any team on this map. Brighter tiles hold more plants and ability casts.${area ? ' The marked area is where the cast came from.' : ''}`
  return `<section id="map-panel" class="detail-section" aria-labelledby="map-heading">
    ${head}
    <h3 id="map-heading">Plant spots on ${esc(title(group.map))}</h3>
    <figure class="map-figure"><svg class="plant-map" viewBox="0 0 480 480" role="img" aria-label="Plant locations on ${esc(title(group.map))}">
      <rect class="map-background" width="480" height="480"/>
      ${densityRects(map)}${area}${plants}${ownPlants}${leaders}${siteBadges}${callouts}
    </svg><figcaption>${esc(caption)}</figcaption></figure>
    <div class="map-legend" aria-label="Site colours">${sites}</div>
  </section>`
}

function roundRow(row: Row, queue: State['queue'], sentence: string): string {
  const key = queueKey(row)
  return `<tr><td class="queue-cell"><label class="queue-hit-area"><input type="checkbox" data-queue="${esc(key)}"${queue[queuedKey(row, sentence)] ? ' checked' : ''} aria-label="Add round ${esc(row.round)} against ${esc(row.opp)} to the review queue"></label></td>
    <td>${esc(row.date)}</td><td>${esc(row.opp)}</td><td>${esc(row.number)}</td><td>${esc(row.round)}</td><td>${esc(row.site)}</td></tr>`
}

function roundTable(titleText: string, rows: Row[], queue: State['queue'], sentence: string, open: boolean, none: string): string {
  if (!rows.length) return `<div class="round-table no-rounds"><h4>${esc(titleText)} <span>0</span></h4><p class="note">${esc(none)}</p></div>`
  return `<details class="round-table"${open ? ' open' : ''}><summary>${esc(titleText)} <span>${rows.length.toLocaleString('en-US')}</span></summary>
    <div class="detail-table-wrap" tabindex="0" aria-label="${esc(titleText)} table">
      <table><thead><tr><th scope="col">Review</th><th scope="col">Date</th><th scope="col">Opponent</th><th scope="col">Game</th><th scope="col">Round</th><th scope="col">Planted at</th></tr></thead>
      <tbody>${rows.map((row) => roundRow(row, queue, sentence)).join('')}</tbody></table>
    </div></details>`
}

function roundsSection(tell: Tell, state: State, sentence: string): string {
  const { hits, misses } = rowsByHit(tell)
  return `<section id="rounds" class="detail-section" aria-labelledby="rounds-heading">
    <h3 id="rounds-heading">Rounds with this signal</h3>
    ${roundTable('Rounds that followed the tell', hits, state.queue, sentence, false, 'None.')}
    ${roundTable('Rounds that did not', misses, state.queue, sentence, true, `None. Every round with this signal went to ${tell.site}.`)}
    <div class="queue-actions"><button id="queue-misses" type="button"${misses.length ? '' : ' disabled'}>Add the rounds that did not follow to the review queue</button><button id="queue-all" type="button">Add all rounds</button></div>
  </section>`
}

export function renderDetail(state: State, data: Data): string {
  const group = state.team && state.map
    ? data.tells.groups.find((item) => item.team === state.team!.team && item.circuit === state.team!.circuit && item.map === state.map)
    : undefined
  const tell = group && state.selected !== null ? visibleTells(group, state)[state.selected] : undefined
  if (!group || !tell) {
    const any = group && visibleTells(group, { ...state, minGrade: 'watch', kind: 'all' }).length
    return `<p class="empty">${any ? 'Show more signals in the list to open a tell.' : 'No tell to open here. Pick another map or another team.'}</p>`
  }
  const map = data.maps[group.map]
  const holds = tell.holds
    ? 'Holds when any one series is removed.'
    : 'Depends on one series. Treat it as a lead.'
  const numbers = chanceNumbers(data.tells, tell)
  const head = `<header class="detail-head">
    <div class="hero-count" aria-hidden="true"><b data-count="${esc(tell.hits)}">${esc(tell.hits)}</b><span>/${esc(tell.rounds)}</span></div>
    <div class="hero-text"><h2>${keepWhole(esc(tellSentence(group, tell, map)))}</h2><span class="grade g-${esc(tell.grade)}">${esc(gradeInfo(tell.grade).label)}</span></div>
  </header>`
  return `
  ${siteSplit(group, tell)}
  <section id="shuffle" class="detail-section" aria-labelledby="shuffle-heading">
    <h3 id="shuffle-heading">Not a fluke?</h3>
    <div class="shuffle-tiles">
      <div class="tile real"><b>${esc(numbers.real.toLocaleString('en-US'))}</b><small>${esc(numbers.words)}</small></div>
      <div class="tile chance-tile"><b>${esc(numbers.chance)}</b><small>Expected by chance</small></div>
    </div>
    <p class="chance">${esc(chanceLineFor(data.tells, tell))}</p><p class="holds">${holds} ${esc(tell.series)} series behind this tell.</p>
    <p class="note">We shuffled the plant sites ${esc(numbers.trials.toLocaleString('en-US'))} times to find the chance count.</p>
  </section>
  ${strips(tell)}
  ${mapSection(group, tell, data, head)}
  ${roundsSection(tell, state, tellSentence(group, tell, map))}`
}

import {
  chanceLineFor,
  gradeInfo,
  keepWhole,
  reportLines,
  tellSentence,
  usualWords,
  type Data,
  type Group,
  type Tell,
} from './model.js'
import { groupByTell, questionsFor, sortQueue } from './queue-parts.js'
import type { QueueItem, State } from './state.js'

const esc = (value: unknown) => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
})[character]!)

function queueRow(item: QueueItem): string {
  return `<li class="queue-item">
    <div><p>${esc(item.date)} against ${esc(item.opp)} · game ${esc(item.number)}, round ${esc(item.round)} · planted at ${esc(item.site)}</p>
      <small>${keepWhole(esc(item.tell))}</small><p class="queue-outcome">${item.hit ? 'followed the tell' : 'did not follow'}</p></div>
    <button type="button" data-unqueue="${esc(item.key)}">Remove</button>
  </li>`
}

export function renderQueue(state: State, _data: Data): string {
  const items = sortQueue(Object.values(state.queue))
  const count = items.length
  const contents = count
    ? `<ol class="queue-list">${items.map(queueRow).join('')}</ol>`
    : '<p class="empty">Add rounds from a tell to build your review list.</p>'
  return `<section id="queue" aria-labelledby="queue-heading">
    <div class="section-heading"><h2 id="queue-heading" tabindex="-1">Review queue <span id="queue-count">(${count.toLocaleString('en-US')})</span></h2></div>
    ${contents}
    <div class="queue-actions"><button id="print-sheet" type="button"${count ? '' : ' disabled'}>Print the review sheet</button><button id="clear-queue" type="button"${count ? '' : ' disabled'}>Clear the queue</button></div>
  </section>`
}

function findTell(group: ReturnType<typeof groupByTell>[number], data: Data): { group: Group; tell: Tell } | undefined {
  for (const candidate of data.tells.groups) {
    if (candidate.team !== group.team || candidate.map !== group.map) continue
    const tell = candidate.tells.find((entry) => tellSentence(candidate, entry, data.maps[candidate.map]) === group.tell)
    if (tell) return { group: candidate, tell }
  }
}

function sheetTell(group: ReturnType<typeof groupByTell>[number], data: Data): string {
  const details = findTell(group, data)
  const usual = details ? usualWords(details.group, details.tell) : 'Usual site figures are unavailable.'
  const chance = details ? chanceLineFor(data.tells, details.tell) : 'Chance comparison is unavailable.'
  const rows = group.items.map((item, index) => `<tr>
      <td>${index + 1}</td><td>${esc(item.date)}</td><td>${esc(item.opp)}</td><td>${esc(item.number)}</td>
      <td>${esc(item.round)}</td><td>${esc(item.site)}</td><td>${item.hit ? 'Yes' : 'No'}</td>
      <td class="sheet-observation"><span aria-hidden="true">&nbsp;</span></td></tr>`).join('')
  const questions = questionsFor(group.items).map((question) => `<p class="sheet-question">${esc(question)}</p>`).join('')
  return `<section class="sheet-tell">
    <h2>${keepWhole(esc(group.tell))}</h2><p>${esc(usual)}</p><p>${esc(chance)}</p>
    <table><thead><tr><th scope="col">#</th><th scope="col">Date</th><th scope="col">Opponent</th><th scope="col">Game</th><th scope="col">Round</th><th scope="col">Planted at</th><th scope="col">Followed</th><th scope="col">What do we see?</th></tr></thead>
      <tbody>${rows}</tbody></table>${questions}
  </section>`
}

function currentDate(): string {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function renderSheet(state: State, data: Data): string {
  const groups = groupByTell(Object.values(state.queue))
  return `<section id="sheet" class="print-sheet" aria-label="Second Bell review sheet">
    <header class="sheet-header"><h1>Second Bell review sheet</h1><p>${esc(currentDate())}</p></header>
    ${groups.map((group) => sheetTell(group, data)).join('')}
    <p class="sheet-footer">Counts come from ${esc(data.tells.counts.rounds.toLocaleString('en-US'))} rounds of professional play. A tell is a lead to check on film, not a rule.</p>
  </section>`
}

function chanceValue(value: number): string {
  return (Math.round(value * 10) / 10).toLocaleString('en-US')
}

export function renderMethod(data: Data): string {
  const bars = data.tells.bars.map((bar) => `<li><strong>${esc(gradeInfo(bar.name).label)}:</strong> ${esc(gradeInfo(bar.name).text)}</li>`).join('')
  const shuffleRows = data.tells.bars.map((bar) => {
    const allSignals = data.tells.shuffle[bar.name]
    const timeSignals = data.tells.shuffleWithoutZones?.[bar.name]
    return `<tr><th scope="row">${esc(gradeInfo(bar.name).label)}</th>
      <td>${esc(allSignals.real.toLocaleString('en-US'))}</td><td>${esc(chanceValue(allSignals.chance_mean))}</td>
      <td>${timeSignals ? esc(timeSignals.real.toLocaleString('en-US')) : '—'}</td><td>${timeSignals ? esc(chanceValue(timeSignals.chance_mean)) : '—'}</td></tr>`
  }).join('')
  const report = [...reportLines(data.tells.report), ['Rounds used that have a plant', data.tells.counts.plantedRounds] as const]
    .map(([words, count]) => `<li>${esc(words)}: ${esc(count.toLocaleString('en-US'))}</li>`).join('')
  const trials = data.tells.shuffle[data.tells.bars[0].name]?.trials ?? 0

  return `<details class="method">
    <summary>How to read this</summary>
    <div class="method-content">
      <section><h3>What a tell is</h3><p>A tell is a thing a team does in the first 20 seconds that predicts the bomb site. A signal is one ability. The filter "When" asks at what time it is used: at any time in these 20 seconds, before 8 seconds, or between 8 and 20 seconds. The filter "Where from" asks from which of nine areas of the map it is cast.</p></section>
      <section><h3>Grades</h3><ul>${bars}</ul></section>
      <section><h3>Is it real or chance?</h3>
        <div class="method-table-wrap"><table><thead><tr><th scope="col" rowspan="2">Grade</th><th scope="colgroup" colspan="2">All signals</th><th scope="colgroup" colspan="2">Timing signals only</th></tr>
          <tr><th scope="col">Real</th><th scope="col">By chance (mean)</th><th scope="col">Real</th><th scope="col">By chance (mean)</th></tr></thead><tbody>${shuffleRows}</tbody></table></div>
        <p>We shuffle the plant sites inside each team and map ${esc(trials.toLocaleString('en-US'))} times and count how many tells that strong appear. If real counts sit far above the chance counts, luck alone does not explain them. One single tell can still be luck.</p>
      </section>
      <section><h3>What we left out</h3><p>Rounds with no plant, overtime rounds and rounds with a pause or a feed gap are not counted.</p><ul>${report}</ul></section>
      <section><h3>Limits</h3><p>A tell shows a link, not a reason. Teams change habits between patches. Check the rounds on film before you act.</p><p>A team keeps the name that the feed gave it in that match. Wadada (2025) and Wadadaa (2026) are listed apart for that reason.</p></section>
      <p><a href="public-data/DATA-NOTICE.md">Data notice</a></p>
    </div>
  </details>`
}
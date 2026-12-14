const root = document.querySelector<HTMLElement>('#app')!
const esc = (v: unknown) =>
  String(v).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  )
const el = (selector: string) => document.querySelector<HTMLElement>(selector)
const option = (id: number | string, text: string, current: number | string) =>
  '<option value="' +
  esc(id) +
  '" ' +
  (id === current ? 'selected' : '') +
  '>' +
  esc(text) +
  '</option>'
let cards: Card[] = [],
  historyMode = false,
  report: Record<string, number> = {},
  ix = 0
function redraw(source?: HTMLElement) {
  const oldId = source?.id || (document.activeElement as HTMLElement | null)?.id
  const x = window.scrollX,
    y = window.scrollY
  const keepDetails = !['study', 'contrast', 'reset'].includes(oldId || '')
  const expanded = keepDetails
    ? ['.evidence', '.method'].filter((selector) => el(selector)?.hasAttribute('open'))
    : []
  render()
  for (const selector of expanded) el(selector)?.setAttribute('open', '')
  if (oldId) document.getElementById(oldId)?.focus({ preventScroll: true })
  window.scrollTo(x, y)
}
function notice() {
  return (
    '<span class="source"' +
    (historyMode ? '' : ' data-practice') +
    '>' +
    (historyMode ? 'Historical study · Local use' : 'Practice · Invented data') +
    '</span>'
  )
}
function method(text: string) {
  return (
    '<details class="method"><summary>How to read this study</summary><p>' +
    text +
    '</p>' +
    (historyMode
      ? '<h3>Import checks</h3><ul>' +
        Object.entries(report)
          .map(([k, n]) => '<li>' + esc(k) + ' · ' + esc(n) + '</li>')
          .join('') +
        '</ul>'
      : '<p>Names and events in practice mode are invented. This exercise demonstrates the calculation. It does not describe a real match.</p>') +
    '</details>'
  )
}
function showRecovery() {
  cards = []
  historyMode = false
  report = {}
  chosen.clear()
  root.innerHTML =
    '<section role="alert"><h2>Study unavailable</h2><p>Check the local server and case file, then retry.</p><button id="retry">Retry</button></section>'
  el('#retry')?.addEventListener('click', (event) => {
    event.stopPropagation()
    location.reload()
  })
}
// A failed selection or redraw must never leave another study's print action available.
function onStudy(type: 'click' | 'change', handle: (event: Event) => void) {
  root.addEventListener(type, (event) => {
    if (!cards[ix]) return
    try {
      handle(event)
    } catch {
      showRecovery()
    }
  })
}

const label = (value: unknown) => typeof value === 'string' && value.trim().length > 0
const count = (n: number) => Number.isSafeInteger(n) && n >= 0
const counts = (values: Record<string, number>) =>
  !!values && typeof values === 'object' && !Array.isArray(values) && Object.values(values).every(count)

// Reject a partial study before a later selection can leave stale, printable evidence.
function hasCounts(d: Comparison) {
  return (
    !!d &&
    [d.n, d.hit, d.pairs, d.eligible, d.raw, d.anchors, d.singletons].every(count) &&
    d.n > 0 &&
    d.hit <= d.n &&
    [d.observed, d.mixed, d.difference].every(Number.isFinite) &&
    [-1, 0, 1].includes(d.sign) && (d.difference === 0 || Math.sign(d.difference) === d.sign) &&
    Array.isArray(d.games) &&
    d.games.length > 0 &&
    d.games.every((g) => g && [g.series, g.number, g.count, g.hit].every(count) && Number.isFinite(g.mixed))
  )
}

function usableStudy(c: Card) {
  if (
    !c ||
    ![c.team, c.map, c.side, c.circuit, c.patch, c.event].every(label) ||
    ![c.a, c.b, c.dates].every((v) => Array.isArray(v) && v.length === 2 && v.every(label)) ||
    typeof c.example !== 'boolean' ||
    typeof c.faced !== 'boolean' ||
    (c.rosters !== undefined && (!count(c.rosters) || c.rosters < 1)) ||
    !c.versions || typeof c.versions !== 'object' || Array.isArray(c.versions)
  ) return false
  return ['1', '2', '3', '5'].every((key) => {
    const d = c.versions[key]
    if (
      !hasCounts(d) ||
      (d.consistent !== undefined && typeof d.consistent !== 'boolean') ||
      !d.removed || typeof d.removed !== 'object' || Array.isArray(d.removed) ||
      !Array.isArray(d.examples) || d.examples.length !== d.n
    ) return false
    return (
      d.games.every((g) => Object.hasOwn(d.removed, g.series)) &&
      Object.entries(d.removed).every(
        ([series, v]) => /^[1-9][0-9]*$/.test(series) && (v === null || hasCounts(v)),
      ) &&
      d.examples.every(
        (v) =>
          v &&
          typeof v.hit === 'boolean' &&
          typeof v.mixedHit === 'boolean' &&
          label(v.date) &&
          [v.series, v.number, v.round, v.at, v.from].every(count) &&
          Array.isArray(v.b) &&
          v.b.every(count) &&
          Array.isArray(v.mixed) &&
          v.mixed.every(count),
      )
    )
  })
}

async function boot() {
  try {
    const r = await fetch('/cases', { cache: 'no-store' })
    if (!r.ok) return showRecovery()
    const d = await r.json()
    if (d?.kind !== 'practice' && d?.kind !== 'historical') return showRecovery()
    if (d.kind === 'historical' && !counts(d.report)) return showRecovery()
    if (!Array.isArray(d.cards) || !d.cards.length || !d.cards.every(usableStudy))
      return showRecovery()
    historyMode = d.kind === 'historical'
    cards = d.cards
    report = d.report ?? {}
    const param = Number(new URLSearchParams(location.search).get('case'))
    ix = Number.isInteger(param) && param >= 0 && param < cards.length ? param : 0
    const g = new URLSearchParams(location.search).get('gap')
    if (g && ['1', '2', '3', '5'].includes(g)) gap = g
    const omit = new URLSearchParams(location.search).get('drop')
    // Practice links can retain an enabled series omission. Keep historical URL scope unchanged.
    const available = cards[ix].versions[gap].removed
    if (
      !historyMode &&
      omit &&
      /^[1-9][0-9]*$/.test(omit) &&
      Object.hasOwn(available, omit) &&
      available[omit]
    ) {
      dropped = omit
    }
    render()
  } catch {
    showRecovery()
  }
}
function saveRoute() {
  const u = new URL(location.href)
  u.search = ''
  u.hash = ''
  if (ix) u.searchParams.set('case', String(ix))
  if (gap !== '2') u.searchParams.set('gap', gap)
  if (!historyMode && dropped) u.searchParams.set('drop', dropped)
  history.replaceState({}, '', u)
}
let verifying = false
async function refreshPermission() {
  if (!historyMode || verifying) return
  verifying = true
  try {
    const r = await fetch('/status', { cache: 'no-store', signal: AbortSignal.timeout(5000) })
    if (!r.ok || (await r.json()).kind !== 'historical') {
      cards = []
      historyMode = false
      root.replaceChildren()
      location.reload()
    }
  } catch {
    root.innerHTML = '<p>Offline. Reload to check study access.</p>'
    cards = []
    historyMode = false
  } finally {
    verifying = false
  }
}
window.addEventListener('pageshow', () => {
  if (historyMode) void refreshPermission()
})
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) void refreshPermission()
})
window.setInterval(() => {
  if (historyMode) void refreshPermission()
}, 15000)

type Example = {
  series: number
  round: number
  number: number
  date: string
  at: number
  b: number[]
  mixed: number[]
  hit: boolean
  mixedHit: boolean
  from: number
}
type Comparison = {
  hit: number
  n: number
  observed: number
  mixed: number
  difference: number
  sign: number
  eligible: number
  anchors: number
  raw: number
  pairs: number
  singletons: number
  consistent?: boolean
  removed: Record<string, Comparison | null>
  games: { series: number; number: number; count: number; hit: number; mixed: number }[]
  examples: Example[]
}
type Card = {
  team: string
  map: string
  circuit: string
  side: string
  patch: string
  a: string[]
  b: string[]
  event: string
  dates: string[]
  versions: Record<string, Comparison>
  example: boolean
  faced: boolean
  rosters?: number
}
let gap = '2',
  dropped = '',
  shuffled = false,
  selected = 0,
  kind = 'All',
  chosen = new Set<number>()
function selectCase(next: number) {
  ix = next
  dropped = ''
  selected = 0
  shuffled = false
  kind = 'All'
  chosen.clear()
  saveRoute()
}
function word(t: string) {
  return esc(t.replaceAll('-', ' '))
}
function identity(r: Example) {
  return `S${r.series} · G${r.number} · R${r.round}`
}
function render() {
  const c = cards[ix],
    base = c.versions[gap],
    data = base.removed[dropped] || base
  const indexed = base.examples
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => String(r.series) !== dropped)
  const list = indexed.filter(({ r }) => kind === 'All' || (kind === 'Followed') === r.hit)
  if (!list.some(({ i }) => i === selected)) selected = list[0]?.i ?? -1
  const ex = base.examples[selected]
  // The exact sign survives rounding. A sub-tenth gap still has a direction.
  const direction = data.sign === 0 ? 'No difference' : data.sign > 0 ? 'More often together' : 'Less often together'
  const gapLabel = (unit: string) =>
    data.difference === 0 && data.sign !== 0
      ? '&lt;0.1 ' + unit + (data.sign > 0 ? ' higher' : ' lower')
      : (data.sign > 0 ? '+' : '') + data.difference.toFixed(1) + ' ' + unit
  const other = cards.findIndex(
    (t) =>
      t.circuit === c.circuit && t.versions[gap].hit > 0 && t.versions[gap].hit < t.versions[gap].n,
  )
  const queued = indexed.filter(({ i }) => chosen.has(i))
  const strip = (label: string, times: number[], cls: string) =>
    `<div class="strip ${cls}"><span>${label}</span><div class="ruler">${times.map((t) => `<b style="left:${(t * 100) / 15}%" title="Second ${t}"></b>`).join('')}${!times.length ? '<em>No matching use in first 15 seconds</em>' : ''}</div><strong>${times.length ? times.map((n) => n + 's').join(' · ') : '—'}</strong></div>`
  const title = `${esc(c.team)} · ${esc(c.map)} · ${esc(c.side)}`
  const roster = c.rosters === undefined
    ? 'Roster count unavailable'
    : `${c.rosters} roster${c.rosters === 1 ? '' : 's'}`
  const context = [c.circuit, c.event, c.patch, c.dates.join(' to ')]
  const notes = []
  if (dropped) {
    context.unshift('Full original sample')
    context.push(roster)
    notes.push('Results exclude S' + dropped)
  } else if (historyMode) notes.push(roster)
  if (historyMode) {
    notes.push(c.faced ? 'Faced Cloud9 in this archive' : 'Circuit comparison')
    if (c.example) notes.push('Contrast case')
  }
  root.innerHTML = `<header><div class="brand"><img src="/mark.svg" alt="">Second Bell</div>${notice()}<button id="reset">Reset study</button></header>
 <div class="toolbar">
 <label><small>Recorded setup</small><select id="study">${cards.map((t, i) => option(i, [t.circuit, t.team, t.map, t.side, t.patch, t.a[1], t.b[1]].join(' / '), ix)).join('')}</select></label>
 <label><small>Gap after first use</small><select id="gap">${[1, 2, 3, 5].map((n) => option(String(n), n + ' second' + (n > 1 ? 's' : ''), gap)).join('')}</select></label>
 <label><small>Remove a series</small><select id="drop">${option('', 'Keep all', dropped)}${Object.keys(
   base.removed,
 )
   .map((n) =>
     base.removed[n]
       ? option(n, 'Without S' + n, dropped)
       : `<option disabled>Only series S${n}</option>`,
   )
   .join('')}</select></label></div>
 <div class="lead"><div><div class="eyebrow">${esc(context.join(' / '))}</div>
 <h1>${title}</h1><p>Does <b>${word(c.b[1])}</b> follow <b>${word(c.a[1])}</b> within ${gap}s more often than the clock alone suggests?</p>${notes.length ? `<small>${esc(notes.join(' · '))}</small>` : ''}</div>
 <div class="score"><small>Actual minus mixed</small><strong>${gapLabel('pp')}</strong>${direction}</div></div>
 <div class="layout"><div class="panel"><section class="compare">
 ${[
   ['Actual rounds', data.observed, data.hit + ' of ' + data.n + ' followed in time'],
   ['Mixed rounds', data.mixed, data.pairs + ' cross-round pairs'],
 ]
   .map(
     ([l, p, n]) =>
       `<div class="measure"><span>${l}</span><b>${p}%</b><div class="bar"><i style="width:${p}%"></i></div><small>${n}</small></div>`,
   )
   .join('')}
 <p class="muted">${!dropped && data.consistent ? 'Direction held after excluding each series.' : 'Descriptive only. Limited or variable evidence.'} Mixed pairs use the same game and side, pairing the first use with a different round’s timeline. No claim about intent.</p></section>
 <section class="viewer">
 <div class="row"><div><span class="eyebrow">Round viewer</span><h2>${ex ? identity(ex) : 'No matching rounds'}</h2></div><button class="push" id="shuffle" aria-pressed="${shuffled}">${shuffled ? 'Restore real timing' : 'Shuffle rounds'}</button></div>
 ${
   ex
     ? `<p class="muted">${esc(ex.date)} · ${shuffled ? 'Second timeline borrowed from R' + ex.from : 'Both timelines from the same round'}</p>
 <div class="timing"><div class="scale">${[0, 3, 6, 9, 12, 15].map((x) => `<span>${x}s</span>`).join('')}</div>
 ${strip(word(c.a[0]), [ex.at], 'a') + strip(word(c.b[0]), shuffled ? ex.mixed : ex.b, 'b')}</div>
 <div class="row"><b class="status">${(shuffled ? ex.mixedHit : ex.hit) ? 'Followed within ' + gap + 's' : 'No follow-up within ' + gap + 's'}</b>
 <button class="primary push" id="add" ${shuffled ? 'disabled' : ''}>${chosen.has(selected) ? 'Remove from queue' : 'Add to queue'}</button></div>
 <p class="muted">One-second bands from the end of freeze time. Scored at full precision. ${shuffled ? 'This rotation is illustrative. The rate above uses every other round.' : ''}</p>`
     : ''
 }
 </section>
 <details class="evidence"><summary>Coverage and per-game evidence</summary>
 <p>${data.eligible} rounds with both characters. ${data.eligible - data.anchors} without the first use in the first 10 seconds. ${data.singletons} isolated anchors excluded. Raw rate ${data.raw}/${data.anchors}.</p>
 <table><thead><tr><th>Series / game</th><th>Actual</th><th>Mixed</th></tr></thead><tbody>${data.games.map((k) => `<tr><td>S${k.series} / G${k.number}</td><td>${k.hit}/${k.count}</td><td>${k.mixed}%</td></tr>`).join('')}</tbody></table></details>
 </div>
 <aside class="panel list"><div class="row"><h2>Round index</h2><small class="push">${list.length} rounds</small></div>
 <div class="filters">${['All', 'Followed', 'Exceptions'].map((k, i) => `<button id="filter${i}" data-filter="${k}" ${(i === 1 && !data.hit) || (i === 2 && data.hit === data.n) ? 'disabled' : ''} aria-pressed="${kind === k}">${k}</button>`).join('')}</div>
 <div class="rounds">${list.map(({ r, i }) => `<button class="tab" id="r${i}" data-round="${i}" aria-pressed="${i === selected}"><span>${chosen.has(i) ? '✓ ' : ''}${identity(r)}</span><span>${r.hit ? 'Followed' : 'Exception'}</span></button>`).join('') || '<p>No rounds in this group.</p>'}</div>
 ${(data.hit === 0 || data.hit === data.n) && other >= 0 ? '<button id="contrast">Open a case with both outcomes</button>' : ''}
 </aside></div>
 <section class="queue"><div class="row"><h2>Review queue · ${queued.length} of ${data.n}</h2><button id="print" class="push" ${queued.length ? '' : 'disabled'}>Print review sheet</button></div>
 <p>On ${esc(c.map)}, what changes just before ${word(c.a[1])} in rounds with and without the follow-up?</p>
 ${queued.map(({ r, i }) => `<div class="row item"><b>${identity(r)}</b> ${esc(r.date)} · ${word(c.a[0])} ${r.at}s · ${word(c.b[0])} ${r.b.map((k) => k + 's').join(', ') || 'absent'} · ${r.hit ? 'followed' : 'exception'}<button class="push" data-remove="${i}">Remove</button></div>`).join('') || '<small>Choose actual rounds above. Try one of each type.</small>'}
 <div class="print-only proof"><h3>What to check on film</h3>
 <p><b>${data.hit} of ${data.n} comparable rounds (${data.observed}%)</b> had ${word(c.b[1])} after ${word(c.a[1])} within ${gap}s. The first use must start before 10s. Simultaneous uses do not count.</p>
 <p>The mixed rate was <b>${data.mixed}%</b> across ${data.pairs} different-round pairings, weighted equally per starting round. The gap was ${gapLabel('percentage points')}. Rates and differences round separately. Timing alone does not prove intent.</p>
 <p>${dropped ? 'Series S' + esc(dropped) + ' removed. ' : ''}S = series in this study, G = game, R = round. Times count from freeze end and round down to the start of each one-second band. The test uses full precision. Absent means no use in the first 15 seconds.</p>
 <h3>Review notes</h3><div class="ruled"></div></div></section>
 ${method('The first use in [0, 10) seconds is the anchor. Any strictly later matching teammate use within the chosen gap counts once. For each anchor, the mixed rate checks every other anchor round in the same game on the same side, then averages equally over anchors. pp means percentage points. Within each circuit, cases are chosen by usable anchor count. Opponents that faced Cloud9 in the archive appear first. Rates and differences round separately. The separately labeled contrast case illustrates hits and misses.')}`
}
onStudy('change', (e) => {
  const t = e.target as HTMLSelectElement
  if (t.id === 'study') selectCase(+t.value)
  if (t.id === 'gap') {
    gap = t.value
    kind = 'All'
    shuffled = false
    chosen.clear()
    saveRoute()
  }
  if (t.id === 'drop') {
    dropped = t.value
    saveRoute()
    kind = 'All'
    chosen.clear()
    shuffled = false
  }
  redraw(t)
})
onStudy('click', (e) => {
  const t = (e.target as HTMLElement).closest('button')
  if (!t) return
  const d = t.dataset
  if (t.id === 'print') {
    window.print()
    return
  }
  if (t.id === 'reset') {
    gap = '2'
    selectCase(0)
  }
  if (t.id === 'contrast') {
    const next = cards.findIndex(
      (c) =>
        c.circuit === cards[ix].circuit &&
        c.versions[gap].hit > 0 &&
        c.versions[gap].hit < c.versions[gap].n,
    )
    if (next >= 0) selectCase(next)
  }
  if (t.id === 'shuffle') shuffled = !shuffled
  if (d.filter) {
    kind = d.filter
    shuffled = false
  }
  if (d.round !== undefined) {
    selected = Number(d.round)
    shuffled = false
  }
  if (t.id === 'add') {
    if (chosen.has(selected)) chosen.delete(selected)
    else chosen.add(selected)
  }
  const removalIndex =
    d.remove === undefined
      ? -1
      : Array.from(root.querySelectorAll<HTMLButtonElement>('[data-remove]')).indexOf(t)
  if (d.remove !== undefined) chosen.delete(+d.remove)
  const pos = el('.rounds')?.scrollTop || 0
  redraw(t)
  if (removalIndex >= 0) {
    const remaining = root.querySelectorAll<HTMLButtonElement>('[data-remove]')
    const next = remaining[Math.min(removalIndex, remaining.length - 1)] ?? el('.queue h2')
    if (next) {
      if (!remaining.length) next.tabIndex = -1
      next.focus()
    }
  }
  if (d.round !== undefined || t.id === 'add' || t.id === 'shuffle') el('.rounds')!.scrollTop = pos
  if (d.round !== undefined && matchMedia('(max-width: 925px)').matches) {
    const viewer = el('.viewer')
    if (viewer) {
      viewer.tabIndex = -1
      viewer.setAttribute('aria-label', 'Selected round')
      viewer.focus({ preventScroll: true })
      viewer.scrollIntoView({ block: viewer.offsetHeight > innerHeight ? 'start' : 'center' })
    }
  }
})

void boot()

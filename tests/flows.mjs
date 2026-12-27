// Browser flow on the real public data. Silent: headless, muted. Run: node tests/flows.mjs
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import { createRequire } from 'node:module'
import { chromium } from 'playwright'
import { title } from '../web/model.js'

/** Runs in the page. Opens every fold, then lists the words and dates that a narrow column cuts in two. */
function cutWords() {
  for (const fold of document.querySelectorAll('details')) fold.open = true
  const cut = new Set()
  const walk = document.createTreeWalker(document.querySelector('#app'), NodeFilter.SHOW_TEXT)
  for (let text = walk.nextNode(); text; text = walk.nextNode()) {
    if (text.parentElement.closest('select, svg') || !text.parentElement.checkVisibility()) continue
    for (const word of text.data.matchAll(/\d{4}-\d\d-\d\d|[^\s/-]{2,}/gu)) {
      const range = document.createRange()
      range.setStart(text, word.index)
      range.setEnd(text, word.index + word[0].length)
      const tops = [...range.getClientRects()].map((box) => box.top)
      if (Math.max(...tops) - Math.min(...tops) > 5) cut.add(word[0])
    }
  }
  return [...cut]
}

// Safari on a Mac gives a list no inner space and lets it be 18 pixels high. Only a set height counts there. This puts that rule on the page.
function likeSafariOnMac() {
  const rule = new CSSStyleSheet()
  rule.replaceSync('select { min-height: 18px !important; padding: 0 !important; line-height: normal !important }')
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, rule]
}
function listHeights() {
  return [...document.querySelectorAll('select')].filter((list) => list.checkVisibility()).map((list) => `${list.id || 'list'} ${Math.round(list.getBoundingClientRect().height)}`)
}
/** Runs in the page. Lists the main numbers ("20 s", "A 36", "at A") that a line break parts in two. */
function tornNumbers(selector) {
  const torn = []
  for (const box of document.querySelectorAll(selector)) {
    if (!box.checkVisibility()) continue
    const letters = []
    const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT)
    for (let text = walk.nextNode(); text; text = walk.nextNode()) for (let i = 0; i < text.data.length; i += 1) letters.push([text, i])
    const line = letters.map(([text, i]) => text.data[i]).join('')
    const top = ([text, i]) => {
      const range = document.createRange()
      range.setStart(text, i)
      range.setEnd(text, i + 1)
      return range.getBoundingClientRect().top
    }
    for (const found of line.matchAll(/\d+ s\b|[A-C] \d+|\bat\s+[A-C]$/gu)) {
      if (Math.abs(top(letters[found.index]) - top(letters[found.index + found[0].length - 1])) > 9) torn.push(found[0].trim())
    }
  }
  return torn
}

/** Runs in the page. Lists the texts of the strip "Strongest elsewhere" that touch or cross the edge of their own box. */
function stripFaults() {
  const strip = document.querySelector('.ticker').getBoundingClientRect()
  return [...document.querySelectorAll('.ticker li')].flatMap((item) => {
    const box = item.getBoundingClientRect(), range = document.createRange()
    range.selectNodeContents(item.querySelector('.ticker-item'))
    const text = range.getBoundingClientRect(), right = Math.min(box.right, strip.right)
    return text.left >= box.left + 8 && text.right <= right - 8 && text.bottom <= strip.bottom ? [] : [`${item.textContent} (${Math.round(right - text.right)} px left at the right side)`]
  })
}

/** A sheet must print on one page, on A4 and on Letter paper, with no blank page after it. */
async function onePage(page, what) {
  await page.emulateMedia({ media: null })
  for (const format of ['A4', 'Letter']) {
    const file = (await page.pdf({ format })).toString('latin1')
    assert.equal(file.match(/\/Type\s*\/Page\b/g)?.length, 1, `${what}: number of pages on ${format} paper`)
  }
}

const require = createRequire(import.meta.url)
const axeSource = await fs.readFile(require.resolve('axe-core/axe.min.js'), 'utf8')
const port = Number(process.env.TEST_PORT || 19731)
const url = `http://127.0.0.1:${port}`
const folder = 'test-results/0.5.0'
const banned = /invented|practice data|sample|demo data/i
const run = spawn(process.env.PYTHON_EXE || 'python', ['serve.py', '--port', String(port)], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
// The server writes one log line per call. Read them, or the pipe fills up and the server stops.
run.stderr.resume()
const errors = []
let browser
try {
  await fs.mkdir(folder, { recursive: true })
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Server start timeout')), 8000)
    run.stdout.on('data', (d) => { if (String(d).includes(url)) { clearTimeout(timer); resolve() } })
    run.on('exit', () => { clearTimeout(timer); reject(Error('Launch failed')) })
  })
  assert.equal((await fetch(url + '/serve.py')).status, 404)
  assert.equal((await fetch(url + '/analysis/reader.py')).status, 404)
  const tells = await fetch(url + '/public-data/tells.json')
  assert.equal(tells.status, 200)
  assert.match(tells.headers.get('cache-control'), /no-store/)
  const tellsFile = await tells.json()
  // The page links to the data notice. The server gives it as plain text, so the browser shows it and saves no file.
  const notice = await fetch(url + '/public-data/DATA-NOTICE.md')
  assert.equal(notice.status, 200, 'the data notice opens')
  assert.equal(notice.headers.get('content-type'), 'text/plain; charset=utf-8')

  browser = await chromium.launch({ headless: true, args: ['--mute-audio', '--disable-gpu'] })
  const page = await browser.newPage({ viewport: { width: 1440, height: 950 }, reducedMotion: 'reduce' })
  const requests = []
  page.on('request', (r) => requests.push(r.url()))
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })

  // Happy path 1: the default screen is a real finding
  await page.goto(url)
  await page.waitForSelector('#lead h1.finding')
  const lead = await page.textContent('#lead')
  assert.match(await page.textContent('h1.finding'), /^When .+, .+ plants at .+ \d+ times in \d+\.$/)
  assert.match(lead, /Timing tells this strong, all teams: \d+\. By chance: about [\d.]+\./)
  // The banner holds the strongest timing tell. A tell by place can be higher in the same list, so the label must say which kind it is.
  const all = tellsFile.groups.flatMap((group) => group.tells)
  const higher = all.filter((tell) => tell.kind === 'zone' && tell.hits > 15).length
  assert.ok(higher > 0, 'the data holds a tell by place with more rounds than the banner')
  assert.equal(await page.textContent('#lead .eyebrow'), 'Strongest timing tell of all teams')
  // "to A" could mean that the ability flies to A. The line says what the team does.
  assert.deepEqual(await page.locator('.tell .t2').evaluateAll((lines) => lines.map((line) => line.textContent.trim()).filter((words) => !/ plants at [A-C]$/.test(words))), [], 'each line of the list says where the team plants')
  assert.match(await page.textContent('#map-panel figcaption'), /Brighter tiles hold more plants and ability casts\./, 'the map says what a bright tile is')
  // The map list counts the strong tells only, so it must not say "0 tells" above a list that shows two.
  assert.match(await page.locator('#map option:checked').textContent(), /^Lotus · \d+ strong$/)
  // Safari's engine draws a menu by the colour scheme of the page. Without this one it put our light text on a white box.
  assert.deepEqual(await page.locator('select').evaluateAll((menus) => menus.filter((menu) => getComputedStyle(menu).colorScheme !== 'dark').map((menu) => menu.id)), [], 'every menu uses the dark colour scheme')
  assert.doesNotMatch(await page.textContent('body'), banned)
  assert.ok(requests.every((u) => u.startsWith(url)), 'no request leaves the local server')
  // One name, one part of the page. The map menu and the map panel had the same name, so the menu got the padding of the panel.
  const names = await page.locator('[id]').evaluateAll((parts) => parts.map((part) => part.id))
  assert.deepEqual(names.filter((name, i) => names.indexOf(name) !== i), [], 'no name is used twice')
  assert.equal(new Set(await page.locator('.controls select').evaluateAll((menus) => menus.map((menu) => menu.offsetHeight))).size, 1, 'both menus have the same height')
  const mac = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await mac.goto(url)
  await mac.waitForSelector('#lead h1.finding')
  const heights = await mac.evaluate(listHeights)
  await mac.evaluate(likeSafariOnMac)
  assert.deepEqual(await mac.evaluate(listHeights), heights, 'each list keeps its height in Safari on a Mac')
  // Safari gives no focus to a button that a mouse presses. This does the same. The part that gets the focus next shows no frame then, and a key brings the frame back.
  await mac.evaluate(() => document.addEventListener('mousedown', (event) => event.preventDefault(), true))
  const frame = () => mac.evaluate(() => `${document.activeElement.id} ${getComputedStyle(document.activeElement).outlineStyle}`)
  await mac.click('#open-lead')
  assert.equal(await frame(), 'open-lead none', 'a mouse press leaves no frame in Safari')
  await mac.keyboard.press('Enter')
  assert.equal(await frame(), 'open-lead solid', 'a key brings the frame back')
  await mac.close()

  // Happy path 2: open the tell, read the evidence
  await page.click('#open-lead')
  await page.waitForSelector('#site-split')
  assert.ok(await page.locator('#site-split .site-row').count() >= 2)
  assert.equal(await page.locator('.strip-fig').count() >= 1, true)
  assert.equal(await page.locator('#map-panel svg').count(), 1)
  assert.ok(await page.locator('#rounds input[data-queue]').count() >= 1)

  // Broadcast look (0.5.0): score bug, bundled fonts, ticker, tell chips, nothing leaves the screen at the desktop sizes
  assert.equal(await page.locator('header.bug .brand').count(), 1)
  assert.ok(await page.locator('header.bug .team').count() === 1)
  assert.equal(await page.locator('.tell .mono').count() >= 2, true)
  assert.equal(await page.locator('#ticker .ticker-item').count(), 3)
  const fontOk = await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family).includes('Barlow Condensed') })
  assert.ok(fontOk, 'the bundled display font loads from this site')
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.brand')).fontFamily.startsWith('"Barlow Condensed"')), true)
  assert.equal(await page.textContent('.lead-count'), '15/16')
  for (const [width, height] of [[1920, 1080], [1366, 768], [1280, 720]]) {
    const desk = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
    await desk.goto(url)
    await desk.waitForSelector('#detail #site-split')
    const over = await desk.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    assert.ok(over <= 0, `width ${width} overflows by ${over}px`)
    const box = await desk.evaluate(() => { const r = document.querySelector('#map-panel svg').getBoundingClientRect(); return { top: r.top, width: r.width } })
    assert.ok(box.top < height && box.width > 300, `the map starts on the first screen at ${width}x${height}`)
    await desk.screenshot({ path: `${folder}/desktop-${width}.png` })
    await desk.close()
  }
  // The strongest tell elsewhere opens from the ticker
  await page.click('#elsewhere-0')
  await page.waitForFunction(() => !document.querySelector('#tells h2').textContent.startsWith('Teevee on'))
  assert.match(await page.textContent('#tells h2'), / on /)
  assert.match(await page.textContent('.detail-head h2'), /^When .+ times in \d+\.$/)
  // With motion on, the big number counts up and lands on the real count
  const moving = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await moving.goto(url)
  await moving.waitForSelector('.lead-count')
  await moving.waitForTimeout(1500)
  assert.equal(await moving.textContent('.lead-count'), '15/16')
  await moving.close()

  // Change team and map: the list follows
  const before = await page.textContent('#tells h2')
  await page.selectOption('#team', { label: 'Cloud9' })
  await page.waitForFunction((b) => document.querySelector('#tells h2').textContent !== b, before)
  assert.match(await page.textContent('#tells h2'), /^Cloud9 on /)
  await page.click('#self-1')
  assert.match(await page.textContent('#tells h2'), /^Cloud9 GC on /)

  // An empty type filter explains what it hides and offers an all-types recovery
  const emptyFilterGroup = tellsFile.groups.find((group) => {
    const likely = group.tells.filter((tell) => ['likely', 'proven', 'strict'].includes(tell.grade))
    const when = likely.filter((tell) => tell.kind !== 'zone').length
    const where = likely.filter((tell) => tell.kind === 'zone').length
    return (when === 0 && where > 0) || (where === 0 && when > 0)
  })
  assert.ok(emptyFilterGroup, 'real data has a likely-bar type-filter mismatch')
  const likely = emptyFilterGroup.tells.filter((tell) => ['likely', 'proven', 'strict'].includes(tell.grade))
  const kind = likely.some((tell) => tell.kind === 'zone') ? 'when' : 'where'
  const emptyLink = new URLSearchParams({ team: emptyFilterGroup.team, circuit: emptyFilterGroup.circuit, map: emptyFilterGroup.map, grade: 'likely', kind })
  const emptyPage = await browser.newPage({ viewport: { width: 1440, height: 950 }, reducedMotion: 'reduce' })
  emptyPage.on('pageerror', (e) => errors.push(e.message))
  await emptyPage.goto(`${url}/#${emptyLink}`)
  await emptyPage.waitForSelector('#tells-heading')
  const emptyText = await emptyPage.textContent('.empty-tells')
  const hiddenCount = likely.filter((tell) => kind === 'when' ? tell.kind === 'zone' : tell.kind !== 'zone').length
  assert.equal(emptyText, `No tell of this type for ${emptyFilterGroup.team} on ${title(emptyFilterGroup.map)} at this bar. The type filter hides ${hiddenCount} other ${hiddenCount === 1 ? 'tell' : 'tells'}.`)
  assert.equal(await emptyPage.textContent('#all-types'), 'Show all types')
  await emptyPage.click('#all-types')
  assert.equal(await emptyPage.locator('#kind-all').isChecked(), true)
  assert.equal(await emptyPage.evaluate(() => document.activeElement.id), 'kind-all', 'the keyboard focus moves to the filter, because the button is gone')
  assert.ok(await emptyPage.locator('#tells .tell').count() >= 1, 'showing all types reveals at least one tell')
  await emptyPage.close()

  // A share link for another team takes effect in the same open tab
  const hashPage = await browser.newPage({ viewport: { width: 1440, height: 950 }, reducedMotion: 'reduce' })
  hashPage.on('pageerror', (e) => errors.push(e.message))
  // This page cannot store anything, so the queue lives in the page only
  await hashPage.addInitScript(() => { Storage.prototype.setItem = () => { throw new DOMException('blocked', 'QuotaExceededError') } })
  await hashPage.goto(url + '/#team=Teevee&circuit=GC&map=lotus&tell=0&grade=watch&kind=all')
  await hashPage.waitForSelector('#tells-heading')
  await hashPage.click('#queue-all')
  const queuedRounds = await hashPage.locator('button[data-unqueue]').count()
  assert.ok(queuedRounds > 0, 'the rounds of the open tell are in the queue')
  const otherGroup = tellsFile.groups.find((group) => group.team !== 'Teevee' && group.tells.length > 0)
  assert.ok(otherGroup, 'real data includes a second team with tells')
  const otherLink = new URLSearchParams({ team: otherGroup.team, circuit: otherGroup.circuit, map: otherGroup.map, grade: 'likely', kind: 'all' })
  await hashPage.evaluate((hash) => { location.hash = hash }, `#${otherLink}`)
  await hashPage.waitForFunction((team) => document.querySelector('#tells-heading')?.textContent.startsWith(`${team} on `), otherGroup.team)
  assert.ok((await hashPage.textContent('#tells-heading')).startsWith(`${otherGroup.team} on `))
  assert.equal(await hashPage.locator('button[data-unqueue]').count(), queuedRounds, 'the review queue stays when a link opens in the same tab')
  await hashPage.close()

  // Review queue: add the rounds that did not follow, then print sheet text
  await page.click('#open-lead')
  await page.waitForSelector('#queue-misses')
  assert.equal(await page.locator('#clear-queue').isDisabled(), true, 'an empty queue has nothing to clear')
  await page.click('#queue-all')
  assert.equal(await page.locator('#clear-queue').isDisabled(), false)
  await onePage(page, 'all rounds of one tell')
  await page.click('#clear-queue')
  assert.equal(await page.locator('#clear-queue').isDisabled(), true)
  await page.click('#queue-misses')
  await page.waitForSelector('#queue [data-unqueue]')
  assert.ok(await page.locator('#queue [data-unqueue]').count() >= 1)
  const sheet = await page.evaluate(() => document.querySelector('#sheet').textContent)
  assert.match(sheet, /Second Bell review sheet/)
  assert.match(sheet, /Why did the rounds that did not follow/)
  await page.emulateMedia({ media: 'print' })
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#sheet')).display !== 'none'), true)
  assert.equal(await page.evaluate(() => document.querySelector('#lead').checkVisibility({ visibilityProperty: true })), false)
  // The write-in column is the widest one, and a date stays on one line
  const widths = await page.$$eval('#sheet thead th', (cells) => cells.map((cell) => cell.getBoundingClientRect().width))
  assert.equal(Math.max(...widths), widths.at(-1), `sheet columns ${widths.map(Math.round).join(' ')}`)
  await page.emulateMedia({ media: 'screen' })
  await onePage(page, 'the rounds that did not follow')
  await page.screenshot({ path: `${folder}/desktop.png`, fullPage: true })

  // Two tells can share rounds: queuing the second must not take rounds off the first tell's sheet
  const two = await browser.newPage({ viewport: { width: 1440, height: 950 }, reducedMotion: 'reduce' })
  two.on('pageerror', (e) => errors.push(e.message))
  await two.goto(url + '/#team=Teevee&circuit=GC&map=lotus&tell=0&grade=watch&kind=all')
  const sheetRows = () => two.$$eval('#sheet .sheet-tell', (parts) => Object.fromEntries(parts.map((part) => [part.querySelector('h2').textContent, part.querySelectorAll('tbody tr').length])))
  const openTell = async (index) => {
    await two.click(`#tell-${index}`)
    const sentence = await two.textContent('.detail-head h2')
    const keys = await two.$$eval('#rounds input[data-queue]', (inputs) => inputs.map((input) => input.dataset.queue))
    return { sentence, keys }
  }
  const first = await openTell(0)
  await two.click('#queue-all')
  const second = await openTell(1)
  const shared = second.keys.filter((key) => first.keys.includes(key))
  assert.ok(shared.length > 0, 'the two tells share at least one round')
  const tickedEarly = await two.locator('#rounds input[data-queue]:checked').count()
  await two.click('#queue-all')
  const both = { [first.sentence]: first.keys.length, [second.sentence]: second.keys.length }
  assert.deepEqual(await sheetRows(), both, 'each tell keeps all of its rounds on the sheet')
  assert.equal(tickedEarly, 0, 'a round queued for one tell is not ticked under another')
  await two.reload()
  await two.waitForSelector('#sheet .sheet-tell', { state: 'attached' })
  assert.deepEqual(await sheetRows(), both, 'the saved queue keeps both tells')
  // A queue saved by the older version used the round alone as its key: it must still tick and remove
  await two.evaluate((sentence) => {
    const saved = JSON.parse(sessionStorage.getItem('second-bell-queue')).filter((item) => item.tell === sentence)
    sessionStorage.setItem('second-bell-queue', JSON.stringify(saved.map((item) => ({ ...item, key: `${item.sid}/${item.number}/${item.round}` }))))
  }, first.sentence)
  await two.reload()
  await two.waitForSelector('#rounds input[data-queue]', { state: 'attached' })
  await openTell(0)
  assert.equal(await two.locator('#rounds input[data-queue]:checked').count(), first.keys.length, 'an older saved queue is still ticked')
  await two.locator('#rounds input[data-queue]:checked:visible').first().uncheck()
  assert.deepEqual(await sheetRows(), { [first.sentence]: first.keys.length - 1 }, 'an older saved round can be removed by its tick box')
  await two.close()

  // A tell that every round followed: no empty table, and no button that does nothing
  const full = tellsFile.groups.flatMap((group) => group.tells.map((tell) => ({ group, tell }))).find(({ tell }) => tell.hits === tell.rounds)
  assert.ok(full, 'the data holds a tell that every round followed')
  const clean = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
  clean.on('pageerror', (e) => errors.push(e.message))
  await clean.goto(`${url}/#${new URLSearchParams({ team: full.group.team, circuit: full.group.circuit, map: full.group.map, tell: '0', grade: 'watch', kind: 'all' })}`)
  await clean.waitForSelector('#rounds')
  for (let i = 0; await clean.locator(`#tell-${i}`).count(); i += 1) {
    await clean.click(`#tell-${i}`)
    if (await clean.locator('.detail-head .hero-count').textContent() === `${full.tell.hits}/${full.tell.rounds}`) break
  }
  assert.equal(await clean.locator('#rounds .round-table').nth(1).locator('table').count(), 0, 'no table without rounds')
  assert.equal(await clean.locator('#rounds .round-table').nth(1).locator('p').textContent(), `None. Every round with this signal went to ${full.tell.site}.`)
  assert.equal(await clean.locator('#queue-misses').isDisabled(), true, 'no round to add')
  assert.equal(await clean.locator('#queue-all').isDisabled(), false)
  await clean.close()
  // One tell below the bar is "1 lower tell"
  const strong = new Set(['proven', 'strict'])
  const one = tellsFile.groups.find((group) => group.tells.length === 1 && !strong.has(group.tells[0].grade))
  assert.ok(one, 'the data holds a map with one tell below the bar')
  const single = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
  await single.goto(`${url}/#${new URLSearchParams({ team: one.team, circuit: one.circuit, map: one.map, grade: 'proven', kind: 'all' })}`)
  assert.equal(await single.textContent('#lower'), 'Show 1 lower tell')
  await single.close()

  // Bad path 1: a broken hash does not break the page
  await page.goto(url + '/#team=Nobody&circuit=XX&map=nowhere&tell=99&grade=zzz&kind=qqq')
  await page.waitForSelector('#lead h1.finding')
  assert.match(await page.textContent('h1.finding'), /plants at/)
  // Bad path 2: the data cannot load
  const broken = await browser.newPage()
  await broken.route('**/public-data/tells.json', (route) => route.fulfill({ status: 500, body: 'no' }))
  await broken.goto(url)
  await broken.waitForSelector('[role="alert"]')
  assert.match(await broken.textContent('[role="alert"]'), /could not be loaded/i)
  await broken.close()

  // Phones: nothing leaves the screen. On every screen each word and date stays whole.
  // The strip at the end of the page shows each of its texts inside its own box. The filters stand in one row from 1500 px on.
  const cut = [], strip = []
  // On a phone a press on a tell shows its rounds, the tenth rank stands on one line, and an empty list says what to do next.
  const pocket = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
  await pocket.goto(`${url}/`)
  await pocket.locator('#grade-watch').check()
  assert.ok(await pocket.locator('.tell').count() >= 10, 'the first map lists ten tells')
  assert.deepEqual(await pocket.locator('.tell .rk').evaluateAll((ranks) => ranks.filter((rank) => { const text = document.createRange(); text.selectNodeContents(rank); const box = text.getBoundingClientRect(); return text.getClientRects().length > 1 || box.right > rank.nextElementSibling.getBoundingClientRect().left }).map((rank) => rank.textContent)), [], 'each rank stands on one line and clear of the sign beside it')
  await pocket.locator('#tell-3').click()
  const headTop = await pocket.locator('.detail-head').evaluate((head) => head.getBoundingClientRect().top)
  assert.ok(headTop >= -1 && headTop < 422, `the rounds of the tell are in view after the press, measured ${headTop}`)
  await pocket.locator('#team').selectOption({ label: 'Evolution (GC)' })
  assert.match(await pocket.locator('#detail').innerText(), /No tell to open here\. Pick another map or another team\./)
  await pocket.close()
  for (const width of [320, 360, 390, 412, 620, 768, 979, 1024, 1280, 1366, 1440, 1500, 1536, 1600, 1920]) {
    const phone = await browser.newPage({ viewport: { width, height: 800 }, reducedMotion: 'reduce' })
    await phone.goto(url)
    await phone.waitForSelector('#detail #site-split')
    await phone.evaluate(() => document.fonts.ready)
    const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    assert.ok(overflow <= 0, `width ${width} overflows by ${overflow}px`)
    const small = await phone.evaluate(() => [...document.querySelectorAll('button, select')].filter((e) => e.offsetParent && e.getBoundingClientRect().height < 43).map((e) => e.id || e.className))
    assert.deepEqual(small, [], `controls under 44px at ${width}: ${small}`)
    if (width === 390) await phone.screenshot({ path: `${folder}/mobile.png`, fullPage: true })
    // Each fact of a round is on the screen. On a phone the game, the round and the plant stood outside the right edge, and nothing said so.
    const outside = await phone.evaluate(() => {
      for (const fold of document.querySelectorAll('.round-table')) fold.open = true
      return [...document.querySelectorAll('.detail-table-wrap')].flatMap((wrap) => {
        const box = wrap.getBoundingClientRect()
        return [...wrap.querySelectorAll('tbody tr:first-child td')].filter((cell) => { const c = cell.getBoundingClientRect(); return c.width < 1 || c.left < box.left - 1 || c.right > box.right + 1 }).map((cell) => cell.textContent.trim() || 'tick box')
      })
    })
    assert.deepEqual(outside, [], `facts of a round outside the table at ${width}px`)
    const rows = await phone.evaluate(() => new Set([...document.querySelector('.controls').children].map((e) => Math.round(e.getBoundingClientRect().bottom))).size)
    if (width >= 1500) assert.equal(rows, 1, `the filters stand in ${rows} rows at ${width}px`)
    strip.push(...(await phone.evaluate(stripFaults)).map((fault) => `${width}: ${fault}`))
    for (const step of ['page', 'queue']) {
      if (step === 'queue') await phone.click('#queue-all')
      const words = await phone.evaluate(cutWords)
      if (words.length) cut.push(`${step} ${width}: ${words.join(' ')}`)
      const torn = await phone.evaluate(tornNumbers, '#lead-finding, .hero-text h2, .section-heading .meta, .t2, .queue-item small, .ticker-item em')
      if (torn.length) cut.push(`${step} ${width}: number parted: ${torn.join(', ')}`)
    }
    await phone.close()
  }
  assert.deepEqual(cut, [], 'no word is cut in two and no number is parted from its unit')
  assert.deepEqual(strip, [], 'every text of the strip at the end of the page is whole')

  // An iPhone zooms in on a box with small letters and stays zoomed. The page stops that there, and only there. The letters keep their size when a phone lies on its side.
  for (const [name, userAgent] of [['iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1'], ['other', undefined]]) {
    const hand = await browser.newPage({ viewport: { width: 390, height: 664 }, reducedMotion: 'reduce', ...(userAgent ? { userAgent } : {}) })
    await hand.goto(url)
    await hand.waitForSelector('#detail #site-split')
    const page = await hand.evaluate(() => ({ view: document.querySelector('meta[name="viewport"]').content, letters: getComputedStyle(document.documentElement).textSizeAdjust }))
    assert.equal(page.view.includes('maximum-scale=1'), name === 'iPhone', `${name}: ${page.view}`)
    assert.equal(page.letters, '100%', `${name}: the browser may change the size of the letters`)
    await hand.close()
  }

  // Labels: every strip label is whole and none overlap; every map label is inside the map and clear of the dots
  const firstGroupPerMap = new Map()
  for (const g of tellsFile.groups) if (g.tells.length && !firstGroupPerMap.has(g.map)) firstGroupPerMap.set(g.map, g)
  assert.ok(firstGroupPerMap.size >= 8, 'several maps have tells')
  for (const width of [1440, 390]) {
    const labelPage = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' })
    await labelPage.goto(url + '/#team=Teevee&circuit=GC&map=lotus&tell=1&grade=likely&kind=all')
    await labelPage.waitForSelector('.strip-fig')
    const faults = await labelPage.evaluate(() => {
      const out = []
      for (const fig of document.querySelectorAll('.strip-fig')) {
        const f = fig.getBoundingClientRect()
        const items = [...fig.querySelectorAll('.use-label, .strip-legend li')].map((e) => ({ t: e.textContent.trim().slice(0, 30), r: e.getBoundingClientRect() }))
        if (!items.length) out.push('strip has no labels')
        for (const a of items) if (a.r.left < f.left - 1 || a.r.right > f.right + 1 || a.r.top < f.top - 1 || a.r.bottom > f.bottom + 1) out.push('cut: ' + a.t)
        for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
          const a = items[i].r, b = items[j].r
          if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) out.push('overlap: ' + items[i].t + ' / ' + items[j].t)
        }
        // The times under the strip: all five can be read, and no ability line runs through one
        const times = [...fig.querySelectorAll('.strip-tick small')].map((e) => ({ t: e.textContent, r: e.getBoundingClientRect() }))
        const stage = fig.querySelector('.strip-stage').getBoundingClientRect()
        if (times.length !== 5) out.push(`${times.length} times`)
        for (const time of times) {
          if (time.r.bottom > stage.bottom || time.r.left < stage.left - 1 || time.r.right > stage.right + 1) out.push('cut time: ' + time.t)
          for (const line of fig.querySelectorAll('.use > i')) {
            const l = line.getBoundingClientRect()
            if (l.left < time.r.right && l.right > time.r.left && l.top < time.r.bottom - 0.5 && l.bottom > time.r.top + 0.5) out.push('line through ' + time.t)
          }
        }
      }
      return out
    })
    assert.deepEqual(faults, [], `strip labels at ${width}px: ${faults.slice(0, 4).join(' | ')}`)
    for (const [map, g] of firstGroupPerMap) {
      await labelPage.goto('about:blank')
      await labelPage.goto(`${url}/#team=${encodeURIComponent(g.team)}&circuit=${g.circuit}&map=${map}&tell=0&grade=watch&kind=all`)
      await labelPage.waitForSelector('svg.plant-map')
      const mapFaults = await labelPage.evaluate(() => {
        const svg = document.querySelector('svg.plant-map')
        const dots = [...svg.querySelectorAll('.plant-dot, .own-plant')].map((c) => ({ x: +c.getAttribute('cx'), y: +c.getAttribute('cy'), r: +c.getAttribute('r') }))
        const own = svg.querySelectorAll('.own-plant').length, rows = document.querySelectorAll('#rounds tbody tr').length
        const labels = [...svg.querySelectorAll('.map-site-label, .map-callout')].map((e) => ({ e, t: e.textContent.trim(), b: e.getBBox(), site: e.classList.contains('map-site-label') }))
        const out = []
        for (const l of labels) {
          if (l.b.x < 0 || l.b.y < 0 || l.b.x + l.b.width > 480 || l.b.y + l.b.height > 480) out.push('outside the map: ' + l.t)
          for (const d of dots) {
            const cx = Math.max(l.b.x, Math.min(d.x, l.b.x + l.b.width)), cy = Math.max(l.b.y, Math.min(d.y, l.b.y + l.b.height))
            if ((cx - d.x) ** 2 + (cy - d.y) ** 2 < d.r ** 2) { out.push('on a plant dot: ' + l.t); break }
          }
        }
        for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) {
          const a = labels[i].b, b = labels[j].b
          if (a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height) out.push('overlap: ' + labels[i].t + ' / ' + labels[j].t)
        }
        if (!labels.some((l) => l.site)) out.push('no site label')
        if (!own || own !== rows) out.push(`${own} big dots for ${rows} rounds`)
        return out
      })
      assert.deepEqual(mapFaults, [], `map labels on ${map} at ${width}px: ${mapFaults.join(' | ')}`)
    }
    await labelPage.close()
  }

  // Accessibility
  await page.evaluate(axeSource)
  const axe = await page.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] }))
  await fs.writeFile(`${folder}/accessibility.json`, JSON.stringify(axe.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })), null, 1))
  assert.deepEqual(axe.violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => v.id), [])
  assert.deepEqual(errors, [])
  console.log('Second Bell flows passed: default finding, open tell, team and map change, queue and sheet, broken hash, data failure, four phone widths, accessibility')
} finally {
  await browser?.close()
  run.kill()
}

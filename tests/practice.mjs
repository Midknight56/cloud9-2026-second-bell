import assert from 'node:assert/strict'
import { checkIllustration } from './illustration.mjs'
import fs from 'node:fs/promises'

// Use the invented response throughout. Never record a restricted screen.
export async function checkAccess({page, cases, url}) {
  assert.equal(cases.kind, 'practice')
  await page.setViewportSize({ width: 1440, height: 950 })
  assert.match((await page.request.get(url + '/status')).headers()['cache-control'], /no-store/)
  for (const status of [404, 503]) {
    await page.route('**/cases', route => route.fulfill({ status }))
    await page.goto(url)
    await page.locator('#retry').waitFor()
    assert.equal(await page.locator('#print').count(), 0)
    await page.unroute('**/cases')
    await page.locator('#retry').click()
    await page.locator('#study').waitFor()
  }
  const fixture = { ...cases, kind: 'historical', report: {} }
  await page.route('**/cases', route => route.fulfill({ json: fixture }))
  await page.route('**/status', route => route.fulfill({ json: { kind: 'historical' } }))
  await page.goto(url)
  await page.locator('#study').waitFor()
  await page.unroute('**/cases')
  await page.unroute('**/status')
  // On a restored page the server can already have withdrawn access.
  await page.evaluate(() => window.dispatchEvent(new Event('pageshow')))
  await page.locator('.source').filter({ hasText: 'Invented data' }).waitFor()
  const next = await page.context().browser().newPage()
  try {
    await next.clock.install()
    await next.route('**/cases', route => route.fulfill({ json: fixture }))
    let checks = 0
    let hung = false
    await next.route('**/status', route => {
      checks++
      return hung ? route.abort('failed') : route.fulfill({ json: { kind: 'historical' } })
    })
    await next.goto(url)
    await next.locator('#study').waitFor()
    hung = true
    const before = checks
    await next.clock.fastForward(15100)
    await next.getByText('Offline.', {exact:false}).waitFor({ timeout: 7000 })
    assert.ok(checks > before)
    for (const media of ['screen','print']) {
      await next.emulateMedia({ media })
      assert.equal(await next.locator('#study, #print, .proof, .home-print, .queue, #plan').count(), 0)
      assert.equal(await next.locator('#updates').textContent(), '')
    }
  } finally {
    await next.close()
  }
}

async function verifyArt(page, url, art) {
  const data = await page.request.get(url + '/' + art)
  assert.equal(data.status(), 200)
  assert.match(data.headers()['content-type'], /^image\/svg\+xml/)
  let release
  const blocked = new Promise(resolve => { release = resolve })
  let complete
  const arrived = page.waitForRequest('**/' + art, { timeout: 5000 })
  const finished = new Promise(resolve => { complete = resolve })
  await page.route('**/' + art, async route => {
    await blocked
    await route.fulfill({ status: 404 })
    complete()
  })
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.locator('#study').waitFor()
    await page.locator('.method summary').click()
    await page.locator('.method p').first().waitFor()
    await arrived
    release()
    await finished
    await page.locator('#reset').click()
  } finally {
    release()
    await page.unroute('**/' + art)
  }
  await page.waitForLoadState('load')
  assert.ok(await page.locator('#study').isVisible())
  await page.goto(url)
  await page.locator('#study').waitFor()
}

async function checkExpanded(page, folder) {
  const violations = await page.evaluate(async () => {
    const rules = await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa'] },
    })
    return rules.violations.map(v => [v.id, v.nodes[0].target, v.nodes[0].failureSummary])
  })
  await fs.writeFile(folder + '/expanded-accessibility.json', JSON.stringify(violations, null, 2))
  assert.deepEqual(violations, [])
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' })
  assert.ok(await page.locator('#study').isVisible())
  assert.equal(await page.evaluate(() => document.getAnimations().length), 0)
  await page.emulateMedia({ forcedColors: 'none', reducedMotion: 'reduce' })
}

async function smallScreen({page, url, cases, browser}, exercise) {
  const long = structuredClone(cases)
  long.cards[0].team = 'Name'.repeat(22)
  long.cards[0].map = 'Map'.repeat(24)
  await page.route('**/cases', route => route.fulfill({json:long}))
  await page.setViewportSize({width: 320, height: 640})
  await page.goto(url)
  await page.locator('#study').waitFor()
  assert.ok((await page.locator('.setup-detail').innerText()).includes(long.cards[0].team))
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
  await page.unroute('**/cases')
  const touch = await browser.newPage({isMobile: true, hasTouch: true, viewport:{width:390, height:844}})
  try {
    await touch.goto(url)
    await touch.locator('#study').waitFor()
    await exercise(touch)
    assert.ok(await touch.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
  } finally {
    await touch.close()
  }
}

export async function checkPractice(args) {
  const {page, url, folder} = args
  const field = (name) => page.locator(name)
  const choose = async (name, value) => field(name).selectOption(value)
  const count = async () => field('.item').count()
  const click = async (name) => field(name).click()
  const round = async (n) => click('[data-round="' + (n-1) + '"]')
  await page.setViewportSize({width:1440, height:950})
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await checkIllustration(page, url, folder)
  await verifyArt(page, url, 'light-table.svg')
  assert.match(await field('.score').innerText(), /\+54\.6 pp/)
  assert.ok(await page.evaluate(() => {
    const ruler = document.querySelector('.ruler').getBoundingClientRect()
    return [...document.querySelectorAll('.scale span')].every((tick, index) => {
      const rect = tick.getBoundingClientRect()
      return rect.bottom <= ruler.top && Math.abs(rect.left + rect.width / 2 - ruler.left - ruler.width * index / 5) < 1
    })
  }), 'Each time label fits on one line and lines up with its band')
  const unchanged = await field('.compare').innerText()
  const lane = await field('.strip.a').innerText()
  await field('#shuffle').focus()
  await page.keyboard.press('Space')
  assert.match(await field('#updates').textContent(),/borrowed from R2.*locked/)
  assert.equal(await field('.strip.a').innerText(),lane)
  assert.equal(await field('.compare').innerText(),unchanged)
  assert.equal(await field('.strip.b.exchanged').count(),1)
  assert.equal(await field('.strip.a.exchanged').count(),0)
  assert.equal(await field('#add').isDisabled(),true)
  await page.keyboard.press('Enter')
  assert.equal(await field('.strip').count(),2)
  assert.equal(await field('#add').isEnabled(),true)
  await choose('#drop','2')
  assert.match(await field('.compare').innerText(),/12 of 18/)
  await choose('#study','1')
  assert.match(await field('.score').innerText(),/0.0 pp/)
  await click('#shuffle')
  assert.match(await field('#updates').textContent(),/borrowed from R2/)
  await click('#shuffle')
  await click('#add')
  page.once('dialog', d=>d.dismiss())
  await click('#contrast')
  assert.equal(await count(),1)
  assert.equal(await field('#contrast:focus').count(),1)
  page.once('dialog', d=>d.accept())
  await click('#contrast')
  assert.equal(await field('.viewer:focus').count(),1)
  await click('#reset')
  await page.emulateMedia({ reducedMotion:'reduce' })
  await click('.method summary')
  await click('.evidence summary')
  assert.doesNotMatch(await field('.manual').innerText(), /archive|labeled contrast case/i)
  assert.doesNotMatch(await field('footer').innerText(), /historical/i)
  await round(2)
  assert.deepEqual(await field('.strip strong').allTextContents(),['3s','3s · 4s · 6s'])
  await field('#add').focus()
  await page.keyboard.press('Enter')
  for (const [name, next, old] of [['#study','2','0'],['#gap','5','2'],['#drop','2',''],['#reset']]) {
    await field(name).focus()
    page.once('dialog', d=>d.dismiss())
    if (next) await choose(name,next)
    else await page.keyboard.press('Enter')
    assert.equal(await field(name+':focus').count(),1)
    if (next) assert.equal(await field(name).inputValue(),old)
    assert.equal(await count(),1)
    assert.match(await field('.item').innerText(),/R2\b/)
    assert.equal(await field('details[open]').count(),2)
  }
  await click('#filter2')
  await round(3)
  assert.match(await field('.strip.b').innerText(),/No matching use in first 15 seconds/)
  await round(6)
  assert.deepEqual(await field('.strip strong').allTextContents(),['4s','9s'])
  await click('#add')
  assert.equal(await count(),2)
  assert.deepEqual(await field('.item b').allTextContents(),['S1 · G1 · R2','S1 · G1 · R6'])
  await checkExpanded(page,folder)
  await printSheet(page,folder,'handout')
  await page.screenshot({path:folder+'/two-rounds.png', fullPage:true})
  await click('#filter0')
  for(let i=0;i<27;i++) {
    if(i===1 || i===5) continue
    await round(i+1)
    await click('#add')
  }
  assert.equal(await count(),27)
  await printSheet(page,folder,'full-queue')
  page.once('dialog',d=>d.accept())
  await click('#reset')
  const duplicate = structuredClone(args.cases)
  for (const d of Object.values(duplicate.cards[0].versions)) {
    const origin = d.examples[0]
    const receiver = d.examples.find(r=>r.series===origin.series && r.number===origin.number && r.from===origin.round)
    origin.b = [2,2,2]
    receiver.mixed = [...origin.b]
  }
  await page.route('**/cases', r=>r.fulfill({json:duplicate}))
  await page.goto(url)
  assert.equal(await field('.strip.b .ruler b').innerText(),'3')
  assert.equal(await field('.strip.b strong').innerText(),'2s · 2s · 2s')
  await page.unroute('**/cases')
  await smallScreen(args,async touch => {
    await touch.locator('#toViewer').tap()
    assert.equal(await touch.locator('.viewer:focus').count(),1)
    await touch.locator('#shuffle').tap()
    assert.ok(await touch.locator('#add').isDisabled())
    await touch.locator('#shuffle').tap()
    await touch.locator('#add').tap()
    assert.equal(await touch.locator('.item').count(),1)
  })
}

async function printSheet(page, folder, file) {
  await page.emulateMedia({media:'print'})
  assert.ok(await page.locator('.print-only').first().isVisible())
  assert.equal(await page.locator('button:visible, select:visible, .screen-only:visible').count(),0)
  await page.pdf({path:folder+'/'+file+'.pdf', format:'A4',printBackground:false})
  await page.emulateMedia({media:'screen'})
}

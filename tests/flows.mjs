import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import { chromium } from 'playwright'
import { createRequire } from 'node:module'
import { checkPractice, checkAccess } from './practice.mjs'
const require = createRequire(import.meta.url)

const historical = Boolean(process.env.STUDY_SOURCE)
const port = Number(process.env.TEST_PORT || 19721)
const url = 'http://127.0.0.1:' + port
const run = spawn(
  process.env.PYTHON_EXE || 'python',
  [
    'serve.py',
    '--port',
    String(port),
    ...(historical ? ['--source', process.env.STUDY_SOURCE] : []),
  ],
  { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] },
)
const done = new Promise((resolve) => run.once('exit', resolve))
const errors = []
const folder = 'test-results/0.3.1'
let browser
try {
  await fs.mkdir(folder, { recursive: true })
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Server start timeout')), 8000)
    run.stdout.on('data', (data) => {
      if (data.toString().includes(url)) {
        clearTimeout(timer)
        resolve()
      }
    })
    run.on('exit', () => {
      clearTimeout(timer)
      reject(Error('Launch failed'))
    })
  })
  assert.equal((await fetch(url + '/serve.py')).status, 404)
  const response = await fetch(url + '/cases')
  assert.match(response.headers.get('cache-control'), /no-store/)
  const cases = await response.json()
  assert.equal(cases.kind, historical ? 'historical' : 'practice')
  browser = await chromium.launch({ headless: true, args: ['--disable-gpu'] })
  const page = await browser.newPage({
    viewport: { width: 1440, height: 950 },
    reducedMotion: 'reduce',
  })
  page.on('pageerror', (e) => errors.push(historical ? e.name : e.stack))
  page.on('request', (q) => {
    if (!q.url().startsWith(url + '/')) errors.push('remote dependency')
  })
  if (!historical) await page.addInitScript({ path: require.resolve('axe-core/axe.min.js') })
  await page.goto(url + '/?case=999999')
  await page.locator('#study').waitFor({ timeout: 8000 })
  const click = async (s) => page.locator(s).click({ timeout: 4000 })
  const select = async (s, v) => page.locator(s).selectOption(String(v), { timeout: 4000 })
  const label = async (s) => (await page.locator(s).innerText()).trim()
  const snap = async (name) => {
    if (!historical) await page.screenshot({ path: folder + '/' + name + '.png', fullPage: true })
  }
  const fit = async () =>
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
      true,
      'Viewport overflow',
    )
  assert.equal(await page.locator('#study').inputValue(), '0')
  assert.equal(await page.locator('#study option').count(), cases.cards.length)
  await fit()
  await snap('desktop')
  if (!historical) {
    const checks = await page.evaluate(async () => {
      const results = await window.axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
      })
      return results.violations.map((item) => ({
        rule: item.id,
        hits: item.nodes.length,
        selector: item.nodes[0].target,
        why: item.nodes[0].failureSummary?.slice(0, 175),
      }))
    })
    await fs.writeFile(folder + '/accessibility.json', JSON.stringify(checks, null, 2))
    assert.deepEqual(checks, [], 'Review accessibility.json')
  }
  await page.evaluate(() => (document.documentElement.style.fontSize = '32px'))
  await fit()
  await page.evaluate(() => document.documentElement.style.removeProperty('font-size'))
  for (let i = 0; i < cases.cards.length; i++) {
    await select('#study', i)
    assert.equal(await page.locator('#study').inputValue(), String(i))
    assert.ok(!(await label('main')).match(/undefined|NaN|\[object Object\]/))
    await fit()
  }
  await click('#reset')
  await click('#shuffle')
  assert.ok(await page.locator('#add').isDisabled())
  await snap('rotation')
  await click('#shuffle')
  const contrast = page.locator('#contrast')
  if (await contrast.count()) await click('#contrast')
  await click('#filter1')
  await click('#add')
  await click('#filter2')
  await click('#add')
  assert.equal(await page.locator('.item').count(), 2)
  await snap('queue')
  page.once('dialog', (dialog) => dialog.accept())
  await select('#gap', '3')
  assert.equal(await page.locator('.item').count(), 0)
  if (await page.locator('#drop option[value="1"]').count()) {
    const enabled = await page.locator('#drop option[value="1"]').isEnabled()
    if (enabled) {
      await select('#drop', 1)
      assert.ok((await label('.compare')).includes('rounds'))
      assert.equal(new URL(page.url()).searchParams.get('drop'), historical ? null : '1')
      const original = cases.cards[Number(await page.locator('#study').inputValue())]
      for (const media of ['screen', 'print']) {
        await page.emulateMedia({ media })
        const context = page.locator('.lead .eyebrow')
        assert.ok(await context.isVisible())
        const text = await context.textContent()
        assert.ok(/Full original sample/i.test(text))
        assert.ok(text.includes(original.event) && text.includes(original.dates.join(' to ')))
        assert.ok(text.includes(original.rosters + ' roster'))
        assert.ok(/Results exclude S1/i.test(await label('.lead .eyebrow ~ small')))
      }
      assert.ok(/Series S1 removed/i.test(await label('.proof')))
      await page.emulateMedia({ media: 'screen' })
      if (!historical) {
        const before = await label('.compare')
        await page.reload()
        await page.locator('#drop').waitFor()
        assert.equal(await page.locator('#drop').inputValue(), '1')
        assert.equal(await label('.compare'), before)
      }
    }
  }
  await select('#gap', '2')
  await select('#drop', '')
    assert.ok(!/Full original sample|Results exclude/i.test(await label('.lead')))
  await click('#filter1')
  await click('#add')
  await click('#filter2')
  await click('#add')
  assert.match(await page.locator('.proof').textContent(), /comparable rounds/)
  if (!historical) {
    await page.emulateMedia({media: 'print'})
    await page.pdf({ path: folder + '/filter-pair.pdf', format: 'A4', printBackground: false })
    await page.emulateMedia({media: 'screen'})
  }
  page.once('dialog', (dialog) => dialog.accept())
  await click('#reset')
  for (const [width, height] of [
    [980, 780],
    [720, 910],
    [390, 844],
    [320, 640],
  ]) {
    await page.setViewportSize({ width, height })
    await fit()
    if (width === 390) await snap('mobile')
    if (!historical && width <= 390) {
      await page.locator('.evidence summary').click()
      await page.locator('.method summary').click()
      await click('#filter2')
      await page.locator('[data-round="5"]').click()
      assert.equal(await page.locator('.viewer:focus').count(), 1)
      const view = await page.locator('.viewer').boundingBox()
      assert.ok(view.y < height && view.y + view.height > 0)
      await click('#add')
      assert.equal(await page.locator('details[open]').count(), 2)
      await click('[data-remove]')
      assert.equal(await page.locator('.queue h2:focus').count(), 1)
      await click('#reset')
      assert.equal(await page.locator('details[open]').count(), 0)
    }
  }
  await page.keyboard.press('Tab')
  assert.ok(await page.evaluate(() => document.activeElement !== document.body))
  await select('#study', 1)
  await page.reload()
  await page.waitForFunction(() => document.querySelector('#study')?.value === '1', undefined, {
    timeout: 6000,
  })
  await page.route('**/cases', (route) => route.fulfill({ status: 503, body: 'test' }))
  await page.reload()
  await page.locator('#retry').waitFor({ timeout: 5000 })
  await page.unroute('**/cases')
  await click('#retry')
  await page.locator('#study').waitFor({ timeout: 5000 })
  if (historical) {
    await page.route('**/status', (r) => r.abort('failed'))
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await page.getByText('Offline.', { exact: false }).waitFor({ timeout: 8000 })
    assert.equal(await page.locator('#study').count(), 0)
  }
  if (!historical) {
      await page.goto(url)
      await click('#add')
      assert.ok(await page.locator('#print').isEnabled())
      // Fail one redraw after validation, with a printable study already on screen.
      await page.locator('#app').evaluate((root) => {
        Object.defineProperty(root, 'innerHTML', {
          configurable: true,
          set() {
            delete this.innerHTML
            throw new Error('Simulated render failure')
          },
        })
      })
      page.once('dialog', (dialog) => dialog.accept())
      await select('#study', 1)
      await page.locator('#retry').waitFor({ timeout: 5000 })
      assert.equal(await page.locator('#study, #print, .queue, .proof').count(), 0)
    for (const [sign, score, direction, print] of [
      [-1, '<0.1 pp lower', 'Less often together', '<0.1 percentage points lower'],
      [1, '<0.1 pp higher', 'More often together', '<0.1 percentage points higher'],
      [0, '0.0 pp', 'No difference', '0.0 percentage points'],
    ]) {
      const small = structuredClone(cases)
      // 47 invented openings. One actual hit, with 45, 46 or 47 mixed hits
      // out of 47 * 46. The exact difference is smaller than 0.05 points.
      const n = 47
      const examples = Array.from({ length: n }, (_, i) => ({
        series: 1, number: 1, date: '2026-04-10', round: i + 1, at: i === n - 1 ? 5 : 0,
        b: [...(i === 0 ? [1] : []), ...(i < 1 - sign ? [6] : [])], hit: i === 0,
      }))
      for (const [i, example] of examples.entries()) {
        const next = examples[(i + 1) % n]
        Object.assign(example, { from: next.round, mixed: next.b, mixedHit: example.at === 5 && next.b.includes(6) })
      }
      const pairs = n * (n - 1)
      const mixed = Math.round((46 - sign) * 1000 / pairs) / 10
      for (const version of Object.values(small.cards[0].versions)) {
        Object.assign(version, {
          examples, n, raw: 1, hit: 1, anchors: n, eligible: n, pairs, singletons: 0,
          difference: 0, sign, observed: 2.1, mixed, consistent: false, removed: {1: null},
          games: [{series: 1, number: 1, count: n, hit: 1, mixed, pairs: 46 - sign, rotation: Number(sign !== 1)}],
        })
      }
      await page.route('**/cases', (r) => r.fulfill({ json: small }))
      await page.goto(url)
      await page.locator('#add').waitFor()
      const text = await page.locator('.score').textContent()
      assert.ok(text.includes(score) && text.includes(direction))
      await click('#add')
      assert.ok((await page.locator('#app').textContent()).includes(print))
      await page.unroute('**/cases')
    }
    // The same pair of displayed second bands can represent either outcome.
    const bandCases = JSON.parse(execFileSync(process.env.PYTHON_EXE || 'python',
      ['tests/band_cases.py'], {windowsHide:true,encoding:'utf8'}))
    await page.route('**/cases', r=>r.fulfill({json:bandCases}))
    await page.goto(url+'/?gap=1')
    await page.locator('#study').waitFor({timeout:5000})
    for (const [i, expected] of [false,true,true,false].entries()) {
      await click('#r'+i)
      assert.deepEqual(await page.locator('.strip strong').allTextContents(),['0s',i<2?'0s':'1s'])
      assert.equal((await label('.viewer .status')).startsWith('Followed'), expected)
    }
    await click('#r1')
    await click('#shuffle')
    assert.match(await label('.viewer .status'), /No follow-up/)
    await select('#gap',2)
    await click('#r1')
    await click('#shuffle')
    assert.match(await label('.viewer .status'), /Followed/)
    await select('#gap',5)
    await click('#r4')
    assert.match(await label('.viewer .status'), /Followed/)
    await page.unroute('**/cases')
    const missing = structuredClone(cases)
    delete missing.cards[1].versions['5'].removed
      const malformed = structuredClone(cases)
      malformed.cards[1].a[1] = 42
      const corrupt = [
        d => { d.hit = 0 },
        d => { d.anchors = d.eligible + 1 },
        d => { d.games[0].hit-- },
        d => { d.games[0].rotation++ },
        d => { d.pairs-- },
        d => { d.mixed += 1 },
        d => { d.removed['1'].games[0].hit-- },
        d => { d.removed['2'].eligible++ },
        d => { d.removed['3'] = null },
        d => { d.consistent = !d.consistent },
      ].map(change => {
        const broken = structuredClone(cases)
        change(broken.cards[0].versions['2'])
        return broken
      })
      const mixedJump = structuredClone(bandCases)
      for (const d of Object.values(mixedJump.cards[0].versions)) {
        // The real round stays a hit at every gap. The borrowed lane goes from
        // a miss to a hit at 2s, which a 0s -> 0s pair rules out.
        d.examples[2].b = [0]
        d.examples[1].mixed = [0]
      }
      const badDates = [
        c => { c.dates.reverse() },
        c => { c.dates[1] = '2026-04-31' },
        c => { c.dates[0] = '2026-02-29' },
        c => { for (const d of Object.values(c.versions)) d.examples[0].date = '2026-04-09' },
        c => { for (const d of Object.values(c.versions)) d.examples[0].date = '2026-04-13' },
        c => { for (const d of Object.values(c.versions)) d.examples[0].date = '2026-04-11' },
      ].map(change => {
        const broken = structuredClone(cases)
        change(broken.cards[0])
        return broken
      })
      const contradictory = [
        v => {
          for (const d of Object.values(v)) {
            d.examples[0].b = [0]
            d.examples[8].mixed = [0]
          }
        },
        v => { v['2'].examples[0].at = 9 },
        v => { v['2'] = v['1'] },
        v => { v['2'].examples[0].at = 1 },
        v => { v['2'].examples[0].date = '2026-04-11' },
        v => { v['2'].examples[0].b = [2,2]; v['2'].examples[8].mixed = [2,2] },
        v => { for (const d of Object.values(v)) d.examples[0].at = 9 },
        v => { v['3'].examples[0].mixedHit = false; v['3'].examples[2].mixedHit = true },
        v => { v['5'].examples[3].mixedHit = true; v['5'].examples[5].mixedHit = false },
        v => { v['2'].examples[4].hit = false; v['2'].examples[5].hit = true },
        v => { v['2'].eligible++; v['2'].removed['1'].eligible++; v['2'].removed['2'].eligible++ },
      ].map(change => {
        const broken = structuredClone(cases)
        change(broken.cards[0].versions)
        return broken
      })
      for (const data of [malformed, missing, mixedJump, ...badDates, ...corrupt, ...contradictory, { ...cases, kind: 'unknown' }]) {
      await page.route('**/cases', (r) => r.fulfill({ json: data }))
        await page.goto(url) // Start at the intact first card.
      await page.locator('#retry').waitFor({ timeout: 5000 })
        assert.equal(await page.locator('#study, #print, .queue, .proof').count(), 0)
      await page.unroute('**/cases')
    }
      await click('#retry')
      await page.locator('#study').waitFor({ timeout: 5000 })
  }
  if (!historical) {
    await checkPractice({ page, cases, url, folder, browser })
    await checkAccess({ page, cases, url })
  }
  assert.deepEqual(errors, [])
  console.log(
    'PASS',
    cases.kind,
    cases.cards.length,
    'case paths, 5 layouts, 200% desktop text, controls, retry and private file checks',
  )
} finally {
  if (browser) await browser.close()
  run.kill()
  await done
}

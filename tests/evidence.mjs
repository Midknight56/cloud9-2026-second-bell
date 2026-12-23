// Pictures of every main screen on the real public data. Silent: headless, muted. Run: node tests/evidence.mjs
import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import { chromium } from 'playwright'
const version = JSON.parse(await fs.readFile('package.json', 'utf8')).version
const folder = `docs/evidence/${version}`
const port = Number(process.env.TEST_PORT || 19733)
const url = `http://127.0.0.1:${port}`
const run = spawn(process.env.PYTHON_EXE || 'python', ['serve.py', '--port', String(port)], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
// The server writes one log line per call. Read them, or the pipe fills up and the server stops.
run.stderr.resume()
let browser
try {
  await fs.mkdir(folder, { recursive: true })
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('Server start timeout')), 8000)
    run.stdout.on('data', (d) => { if (String(d).includes(url)) { clearTimeout(timer); resolve() } })
    run.on('exit', () => { clearTimeout(timer); reject(Error('Launch failed')) })
  })
  browser = await chromium.launch({ headless: true, args: ['--mute-audio', '--disable-gpu'] })
  const shot = async (page, name, options = {}) => { await page.waitForTimeout(400); await page.screenshot({ path: `${folder}/${name}.png`, ...options }) }
  const open = async (width, height, hash = '') => {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
    page.on('pageerror', (e) => { throw e })
    await page.goto(url + '/' + hash)
    await page.waitForSelector('#detail #site-split')
    await page.evaluate(() => document.fonts.ready)
    return page
  }
  for (const [width, height] of [[1920, 1080], [1440, 900], [1366, 768], [1280, 720]]) {
    const page = await open(width, height)
    await shot(page, `main-screen-${width}`)
    if (width === 1920) await shot(page, 'main-screen-1920-full', { fullPage: true })
    await page.close()
  }
  const phone = await open(390, 844)
  await shot(phone, 'main-screen-390', { fullPage: true })
  await phone.close()

  const own = await open(1920, 1080, '#team=Cloud9&circuit=VCT&grade=likely&kind=all')
  await own.click('#self-1')
  await shot(own, 'cloud9-tells-1920')
  await own.click('#open-lead')
  await own.click('#queue-all')
  await own.waitForSelector('#queue [data-unqueue]')
  await own.locator('#queue').scrollIntoViewIfNeeded()
  await shot(own, 'review-queue-1920')
  await own.emulateMedia({ media: 'print' })
  await shot(own, 'print-sheet', { fullPage: true })
  await own.emulateMedia({ media: 'screen' })
  await own.locator('details.method summary').click()
  await own.locator('details.method').scrollIntoViewIfNeeded()
  await shot(own, 'how-to-read-1920')
  await own.close()
  console.log(`Evidence pictures written to ${folder}`)
} finally {
  await browser?.close()
  run.kill()
}

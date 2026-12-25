// Gallery pictures and thumbnail: real screens of the packaged build. Run: node docs/film/gallery.mjs <outDir>
// Needs the packaged zip unzipped to <films>/second-bell/build (see film.mjs).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { serve, closeShot, phoneShot } from './lib.mjs'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const BUILD = process.env.FILM_BUILD || path.join(REPO, '..', '..', 'cloud9-2026-films', 'second-bell', 'build')
const OUT = process.argv[2]
fs.mkdirSync(path.join(OUT, 'gallery'), { recursive: true })
const server = await serve([BUILD, REPO], 19841)
const base = 'http://127.0.0.1:19841'
const browser = await chromium.launch({ headless: true, args: ['--mute-audio', '--disable-gpu', '--hide-scrollbars'] })
const mk = async (w, h, scale) => { const c = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale }); return c.newPage() }
const file = (name) => path.join(OUT, 'gallery', name)
const to = async (p, y) => { await p.evaluate((y) => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, y) }, y); await p.waitForTimeout(250) }
const at = async (p, sel, off = 90) => { const y = await p.locator(sel).first().evaluate((el, o) => el.getBoundingClientRect().top + scrollY - o, off); await to(p, Math.max(0, y)) }
const shot = (p, name) => p.screenshot({ path: path.join(OUT, 'gallery', name) })

const p = await mk(1440, 810, 2)
await p.addInitScript(() => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '#detail { position: static !important; max-height: none !important; overflow: visible !important }'; document.head.append(s) }))
await p.goto(base + '/'); await p.waitForSelector('#lead h1.finding'); await p.waitForTimeout(500)
await shot(p, '01.png')                                                              // the first screen: the lead finding, the list and the map
await p.click('#open-lead'); await p.waitForSelector('#site-split'); await p.waitForTimeout(400)
await closeShot(p, file('02.png'), ['.controls', '.tell-list li:nth-child(4)'])      // team, map and the ranked list
await closeShot(p, file('03.png'), ['#site-split', '#shuffle'])                      // the usual share against the share with the signal, and the chance count
await closeShot(p, file('04.png'), ['#strips'])                                      // two rounds on a strip
await closeShot(p, file('05.png'), ['#map-panel'], { ratio: 5 / 4 })                                   // plant map
await p.click('#queue-misses'); await p.waitForSelector('#queue [data-unqueue]'); await p.waitForTimeout(300)
await closeShot(p, file('06.png'), ['#rounds', '#queue'])                            // the round that broke the pattern, in the review queue
await p.click('#queue-all'); await p.waitForTimeout(300); await p.emulateMedia({ media: 'print' }); await to(p, 0)
await p.evaluate(() => { document.body.style.padding = '26px 34px' }); await closeShot(p, file('07.png'), ['#sheet'], { least: 1000 }); await p.evaluate(() => { document.body.style.padding = '' }); await p.emulateMedia({ media: 'screen' })   // printed sheet
await to(p, 0); await p.click('#self-0'); await p.waitForTimeout(600); await at(p, '.controls', 10); await shot(p, '08.png')   // Cloud9 on its own tells
await p.click('details.method summary'); await p.waitForTimeout(300); await closeShot(p, file('09.png'), ['details.method table'], { least: 1100 })   // chance table
const s = await mk(1440, 810, 4 / 3)
await phoneShot(s, file('10.png'), base + '/docs/film/scene.html?s=none', base + '/', [
  async (f) => { await f.waitForSelector('#lead h1.finding') },
  async (f) => { await f.click('#open-lead'); await f.waitForSelector('#map-panel'); await f.evaluate(() => document.querySelector('#map-panel').scrollIntoView()) },
  async (f) => { await f.click('#open-lead'); await f.waitForSelector('#strips'); await f.evaluate(() => document.querySelector('#site-split').scrollIntoView()) },
])
// pictures of the facts, from the film's own scenes: the fault before and after, the outside check, the tools
for (const [name, query] of [['11.png', 'fault&fixed=1'], ['12.png', 'outside'], ['13.png', 'tools']]) {
  await s.goto(base + '/docs/film/scene.html?s=' + query + '&still=1'); await s.waitForTimeout(3200); await shot(s, name)
}
// thumbnail: 3:2, the product on the finding
const t = await mk(1620, 1080, 1)
await t.goto(base + '/'); await t.waitForSelector('#lead h1.finding'); await t.waitForTimeout(500)
await t.screenshot({ path: path.join(OUT, 'thumbnail.png') })
await browser.close(); server.close()
console.log('ok')

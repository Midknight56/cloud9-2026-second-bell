// Gallery pictures and thumbnail: real screens of the packaged build. Run: node docs/film/gallery.mjs <outDir>
// Needs the packaged zip unzipped to <films>/second-bell/build (see film.mjs).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { serve } from './lib.mjs'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const BUILD = process.env.FILM_BUILD || path.join(REPO, '..', '..', 'cloud9-2026-films', 'second-bell', 'build')
const OUT = process.argv[2]
fs.mkdirSync(path.join(OUT, 'gallery'), { recursive: true })
const server = await serve([BUILD], 19841)
const base = 'http://127.0.0.1:19841'
const browser = await chromium.launch({ headless: true, args: ['--mute-audio', '--disable-gpu', '--hide-scrollbars'] })
const mk = async (w, h, scale) => { const c = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale }); return c.newPage() }
const to = async (p, y) => { await p.evaluate((y) => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, y) }, y); await p.waitForTimeout(250) }
const at = async (p, sel, off = 90) => { const y = await p.locator(sel).first().evaluate((el, o) => el.getBoundingClientRect().top + scrollY - o, off); await to(p, Math.max(0, y)) }
const shot = (p, name) => p.screenshot({ path: path.join(OUT, 'gallery', name) })

const p = await mk(1920, 1080, 1)
await p.addInitScript(() => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '#detail { position: static !important; max-height: none !important; overflow: visible !important }'; document.head.appendChild(s) }))
await p.goto(base + '/'); await p.waitForSelector('#lead h1.finding'); await p.waitForTimeout(500)
await shot(p, '01.png')                                                    // the lead finding
await p.click('#open-lead'); await p.waitForSelector('#site-split'); await at(p, '#tells', 20); await shot(p, '02.png')   // team, map, tell list and the open tell
await at(p, '#site-split', 100); await shot(p, '03.png')                    // plant split bars
await at(p, '#strips', 100); await shot(p, '04.png')                        // two rounds on a strip
await at(p, 'section#map-panel', 80); await shot(p, '05.png')                     // plant map
await at(p, '#rounds', 140); await p.click('#queue-misses'); await p.waitForSelector('#queue [data-unqueue]'); await at(p, '#queue', 140); await shot(p, '06.png') // review queue
await p.emulateMedia({ media: 'print' }); await to(p, 0); await shot(p, '07.png'); await p.emulateMedia({ media: 'screen' })  // printed sheet
await to(p, 0); await p.click('#self-0'); await p.waitForTimeout(600); await at(p, '.controls', 10); await shot(p, '08.png')       // Cloud9 on its own tells
await at(p, 'details.method', 80); await p.click('details.method summary'); await at(p, 'details.method table', 150); await shot(p, '09.png') // chance table
const q = await mk(390, 844, 2)
await q.goto(base + '/'); await q.waitForSelector('#lead h1.finding'); await q.waitForTimeout(500); await q.screenshot({ path: path.join(OUT, 'gallery', '10.png') })
// thumbnail: 3:2, the product on the finding
const t = await mk(1620, 1080, 1)
await t.goto(base + '/'); await t.waitForSelector('#lead h1.finding'); await t.waitForTimeout(500)
await t.screenshot({ path: path.join(OUT, 'thumbnail.png') })
await browser.close(); server.close()
console.log('ok')

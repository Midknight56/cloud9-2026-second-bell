// Second Bell film. Run: node docs/film/film.mjs   (needs dist/second-bell-<version>.zip built by package_release.py)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { serve, openFilm, openApp, openScene, say, click, moveTo, show, top, zoomTo, zoomOut, sleep, finishFilm } from './lib.mjs'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const OUT = process.env.FILM_OUT || path.join(REPO, '..', '..', 'cloud9-2026-films', 'second-bell')
const BUILD = path.join(OUT, 'build')
const PORT = 19821
const words = (s) => s.replace(/<[^>]+>/g, '').trim().split(/\s+/).length
const pace = (html) => words(html) / 2.25 + 0.95   // seconds for one caption: spoken at a calm pace with a pause after

const server = await serve([BUILD, REPO], PORT)
const base = `http://127.0.0.1:${PORT}`
const scene = (query) => `${base}/docs/film/scene.html?s=${query}`   // pictures of the facts, in the app's own colours. The numbers come from the repo's files
const film = await openFilm({ outDir: OUT })
const { page } = film
await openScene(film, scene('none'))
await film.start()
await sleep(0.2)

// One beat: show the caption, run the action, then wait until the spoken line has had its time.
async function beat(html, action = async () => {}, min = pace(html)) {
  const t = Date.now() / 1000
  await say(film, html)
  await action()
  const left = min - (Date.now() / 1000 - t)
  if (left > 0) await sleep(left)
}

await beat('To scout the next opponent, this analyst <b>stayed up multiple nights</b>, going through footage by hand.', async () => { await openScene(film, scene('story')) })
await beat('Second Bell is for <b>Cloud9 VALORANT coaches</b>. It reads 13,659 real rounds and finds each team\'s tells.', async () => {
  await openApp(film, base + '/', '#lead h1.finding'); await sleep(0.5); await moveTo(film, '#lead h1.finding', 1400, -300, 20)
})
await beat('A tell hints to the defence <b>where the plant will go</b>, before the plant happens.', async () => { await zoomTo(film, '#lead', 1.3, 1100, 0.36, 'left'); await moveTo(film, '#lead h1.finding', 1000, 250, 40) })
await beat('When Neon uses Fast Lane before eight seconds, the team Teevee plants at Lotus A, <b>15 times in 16</b>.', async () => { await sleep(2.6); await zoomOut(film); await click(film, '#open-lead', { ms: 1000 }) })
await beat('Usually Teevee plants at A in 36 of 70 rounds. With this signal it is <b>15 of 16</b>.', async () => { await show(film, '#site-split', 1200, 200); await zoomTo(film, '#site-split', 1.6); await moveTo(film, '.site-row.is-tell .signal-bar .bar', 1000) })
await beat('Here are two real rounds. In one, the tell held. In the other, it did not.', async () => { await zoomOut(film, 500); await show(film, '#strips', 1000, 200); await zoomTo(film, '#strips', 1.45); await moveTo(film, '.strip-fig >> nth=0', 900, 0, 40); await sleep(0.9); await moveTo(film, '.strip-fig >> nth=1', 900, 0, 40) })
await beat('Each line on the strip is an ability use. The bright one is <b>Neon\'s Fast Lane</b>.', async () => { await moveTo(film, '.strip-legend li.signal >> nth=0', 1100) })
await beat('The big dots are the plants of <b>these 16 rounds</b>. Small dots show where all teams plant on Lotus.', async () => { await zoomOut(film, 500); await show(film, 'section#map-panel', 1200, 90); await moveTo(film, '.map-site-label:has-text("A")', 1200, 0, 34) })
await beat('One round did not follow the tell. Add it to the <b>review queue</b>.', async () => { await show(film, '#rounds', 700, 140); await click(film, '#queue-misses', { ms: 700 }); await zoomTo(film, '#queue', 1.4, 800, 0.5) })
await beat('The printed sheet names <b>the rounds to watch</b>: date, opponent, game and round.', async () => {
  await moveTo(film, '#print-sheet', 900); await sleep(0.4)
  await zoomOut(film, 1); await page.emulateMedia({ media: 'print' }); await page.evaluate(() => { scrollTo(0, 0); document.body.style.zoom = 1.5; document.body.style.padding = '22px 30px' }); await sleep(5.8)
}, 7.5)
await beat('Pick the next opponent and a map. Here are <b>Sentinels on Split</b>.', async () => {
  await page.emulateMedia({ media: 'screen' }); await page.evaluate(() => { document.body.style.zoom = ''; document.body.style.padding = ''; scrollTo(0, 0) })
  await moveTo(film, '#team', 900); await sleep(0.3); await page.selectOption('#team', { label: 'Sentinels' }); await sleep(0.7)
  await moveTo(film, '#map', 800); await sleep(0.2); await page.selectOption('#map', 'split'); await sleep(1); await show(film, '#tells', 900, 40)
}, 7)
await beat('Omen\'s Dark Cover from A Main, <b>the box on the map</b>, goes with A, 13 times in 14. Breach\'s Fault Line from B Garage goes with B, <b>14 times in 15</b>.', async () => {
  await show(film, '#tells', 900, 40); await moveTo(film, '.tell-list li:nth-child(1) .tell', 700, 0, 30); await sleep(0.7); await moveTo(film, '#map-panel .cast-area', 900); await sleep(3.4); await click(film, '.tell-list li:nth-child(2) .tell', { ms: 900 }); await page.evaluate(() => window.__film.scrollTo(scrollY + 290, 1000))
})
await beat('Now our own team. Press <b>Our tells: Cloud9</b> to see what an opponent could read.', async () => { await top(film, 600); await click(film, '#self-0', { ms: 1200 }); await show(film, '#tells', 1000, 40) })
await beat('Cloud9 has tells too: Omen\'s Dark Cover from C Lobby goes with C, <b>10 times in 12</b>. A habit to change.', async () => { await moveTo(film, '.tell-list li:first-child .tell', 1100, 0, 30) })
await beat('Is it luck? We shuffled the plant sites 200 times. Luck makes about half a timing tell this strong. All teams together have <b>4</b>.', async () => {
  await show(film, 'details.method', 900, 80); await click(film, 'details.method summary', { ms: 900 }); await sleep(0.6); await show(film, 'details.method table', 1000, 220); await zoomTo(film, 'details.method table', 1.35, 900, 0.4, 'left'); await moveTo(film, 'details.method table tr:last-child td:nth-last-child(2)', 1000, 26, 8)
})
await beat('We checked <b>417 rounds</b> against public match pages. Every winner and side matched. Three endings differ.', async () => { await openScene(film, scene('outside')) })
await beat('<b>Junie</b> wrote the pieces from task files. <b>PyCharm</b> and <b>WebStorm</b> checked the code. <b>JetBrains Air</b> found three faults our tests had missed.', async () => { await openScene(film, scene('tools')) })
await beat('This printed sheet said 16 times in 17, but it listed <b>only 3 rounds</b>. A second tell had taken the other 14.', async () => { await openScene(film, scene('fault')) }, 7.8)
await beat('A new test failed. After the fix, <b>all 17 rounds</b> are there, and the test passes.', async () => { await openScene(film, scene('fault&fixed=1')) }, 8.2)
await beat('Each tell shows its count, its usual share and its grade. The coach decides what to trust.', async () => {
  await openApp(film, base + '/', '#lead h1.finding'); await sleep(0.6); await zoomTo(film, '#tells', 1.3, 1200, 0.62); await moveTo(film, '.tell-list li:nth-child(1) .tell', 1200, 60, 30)
})
await sleep(1.2)
const r = await finishFilm(film, OUT)
console.log(JSON.stringify(r, null, 1))
fs.copyFileSync(path.join(OUT, 'take.srt'), path.join(REPO, 'docs/film/captions.srt'))
server.close()

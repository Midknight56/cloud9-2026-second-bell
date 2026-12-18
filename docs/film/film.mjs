// Second Bell film. Run: node docs/film/film.mjs   (needs dist/second-bell-<version>.zip built by package_release.py)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { serve, openFilm, say, click, moveTo, show, top, sleep, finishFilm } from './lib.mjs'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const OUT = process.env.FILM_OUT || path.join(REPO, '..', '..', 'cloud9-2026-films', 'second-bell')
const BUILD = path.join(OUT, 'build')
const PORT = 19821
const words = (s) => s.replace(/<[^>]+>/g, '').trim().split(/\s+/).length
const pace = (html) => words(html) / 2.2 + 1.1   // seconds for one caption: spoken at a calm pace with a pause after

const log = fs.readFileSync(path.join(REPO, 'docs/JETBRAINS-LOG.md'), 'utf8').split('\n').filter((l) => l.startsWith('| 2026'))
const tasks = log.filter((l) => l.includes('Junie task')).length
const reviews = log.filter((l) => l.includes('Junie review')).length

const server = await serve([BUILD, REPO], PORT)
const base = `http://127.0.0.1:${PORT}`
const viewer = (file, extra = '') => `${base}/docs/film/viewer.html?file=${encodeURIComponent(file)}${extra}`
const film = await openFilm({ outDir: OUT })
const { page } = film
await film.start()
await page.goto(base + '/')
await page.waitForSelector('#lead h1.finding')
await sleep(0.6)

// One beat: show the caption, run the action, then wait until the spoken line has had its time.
async function beat(html, action = async () => {}, min = pace(html)) {
  const t = Date.now() / 1000
  await say(film, html)
  await action()
  const left = min - (Date.now() / 1000 - t)
  if (left > 0) await sleep(left)
}

await beat('Second Bell is for <b>Cloud9 VALORANT coaches</b>. This tell comes from real pro matches.', async () => { await moveTo(film, '#lead h1.finding', 1400, -300, 20) })
await beat('The contest brief says coaches lose countless hours <b>scrubbing through footage by hand</b>.', async () => { await show(film, '#tells', 1100, 60); await moveTo(film, '.tell-list li:nth-child(2) .tell', 1000) })
await beat('A tell shows the defence <b>where the plant will go</b>, before the plant happens.', async () => { await top(film, 900); await moveTo(film, '#lead h1.finding', 1000, 250, 40) })
await beat('When Neon uses Fast Lane before eight seconds, the team Teevee plants at Lotus A, <b>15 times in 16</b>.', async () => { await sleep(3.2); await click(film, '#open-lead', { ms: 1100 }) })
await beat('Usually Teevee picks A in 51 percent of rounds. With this signal it is <b>94 percent</b>.', async () => { await show(film, '#site-split', 1200); await moveTo(film, '.site-row.is-tell .signal-bar .bar', 1100) })
await beat('Here are two real rounds. In one, the tell held. In the other, it did not.', async () => { await show(film, '#strips', 1200); await moveTo(film, '.strip-fig >> nth=0', 1000, 0, 40) })
await beat('Each line on the strip is an ability use. The bright one is <b>Neon\'s Fast Lane</b>.', async () => { await moveTo(film, '.strip-legend li.signal >> nth=0', 1100) })
await beat('The map shows every plant on Lotus, coloured by site. A is on the right.', async () => { await show(film, 'section#map', 1200, 90); await moveTo(film, '.map-site-label >> nth=0', 1200) })
await beat('Every dot is a real plant, from 277 series of pro play on this map and others.', async () => { await moveTo(film, 'section#map svg', 1200, 80, 40) })
await beat('One round did not follow the tell. Add it to the <b>review queue</b>.', async () => { await show(film, '#rounds', 1200, 140); await click(film, '#queue-misses', { ms: 1200 }) })
await beat('The coach prints one sheet, with a question for each round.', async () => {
  await show(film, '#queue', 1000, 100); await sleep(1.2)
  await page.emulateMedia({ media: 'print' }); await page.evaluate(() => scrollTo(0, 0)); await sleep(3.6)
  await page.emulateMedia({ media: 'screen' }); await top(film, 800)
}, 7.5)
await beat('Now our own team. Press <b>Our tells: Cloud9</b> to see what an opponent could read.', async () => { await top(film, 600); await click(film, '#self-0', { ms: 1200 }); await show(film, '#tells', 1000, 40) })
await beat('Cloud9 has tells too. The strongest here: Omen\'s Dark Cover from C Lobby, <b>10 times in 12</b>.', async () => { await moveTo(film, '.tell-list li:first-child .tell', 1100, 0, 30) })
await beat('Filter by <b>when</b> a signal happens, or where the cast starts.', async () => { await click(film, '#kind label:has(#kind-when)', { ms: 1000 }) })
await beat('Strong and up keeps only tells that hold when any one series is removed.', async () => { await click(film, '#grade label:has(#grade-proven)', { ms: 1000 }) })
await beat('Is it real? We shuffle the plant sites 200 times. <b>30 tells</b> are this strong. Chance gives less than one.', async () => {
  await show(film, 'details.method', 900, 80); await click(film, 'details.method summary', { ms: 900 }); await sleep(0.6); await show(film, 'details.method table', 1000, 160)
})
await beat('We checked <b>417 rounds</b> against public match pages. Every winner and side matched. Three round endings differ, and are listed.', async () => {
  await page.goto(viewer('docs/OUTSIDE-CHECK.md', '&from=1&to=24&what=' + encodeURIComponent('public match pages, written by others')))
  await sleep(0.5)
})
await beat('<b>Junie</b>, JetBrains\' coding agent, wrote each piece from a task file, test first.', async () => {
  await page.goto(viewer('docs/tasks/03-tells.md', '&from=1&to=22&what=' + encodeURIComponent('one task file')))
}, 5.2)
await beat(`Every run is in the log: <b>${tasks} tasks</b> and ${reviews} reviews.`, async () => {
  await page.goto(viewer('docs/JETBRAINS-LOG.md', '&from=1&to=26&what=' + encodeURIComponent('the tool log')))
}, 4.8)
await beat('The repo\'s own rules for the agent sit in the repo.', async () => {
  await page.goto(viewer('.junie/guidelines.md', '&from=1&to=22&what=' + encodeURIComponent('rules for the agent')))
}, 4.6)
await beat('PyCharm found no problems in the analysis code. WebStorm listed 19 notes about template text.', async () => {
  await page.goto(viewer('docs/film/inspections.txt', '&what=' + encodeURIComponent('JetBrains code checks')))
}, 6.8)
await beat('Second Bell shows the chance count beside every tell, so a coach knows what to trust.', async () => {
  await page.goto(base + '/'); await page.waitForSelector('#lead h1.finding'); await sleep(0.4)
}, 7)
await sleep(1.2)
const r = await finishFilm(film, OUT)
console.log(JSON.stringify(r, null, 1))
fs.copyFileSync(path.join(OUT, 'take.srt'), path.join(REPO, 'docs/film/captions.srt'))
server.close()

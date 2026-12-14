import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import fs from 'node:fs/promises'
import { checkIllustration } from './illustration.mjs'

const origin = 'http://127.0.0.1:' + process.argv[2]
const out = process.argv[3]
const browser = await chromium.launch({headless:true, args:['--disable-gpu']})
try {
  const page = await browser.newPage({viewport:{width:1440,height:950}})
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', route => {
    if (!route.request().url().startsWith(origin+'/')) {
      errors.push('Unexpected network dependency')
      return route.abort()
    }
    return route.continue()
  })
  const study = page.locator('#study')
  const data = await (await page.request.get(origin+'/cases')).json()
  assert.equal(data.kind,'practice')
  const artwork = await page.request.get(origin+'/light-table.svg')
  assert.equal(artwork.status(),200)
  assert.match(artwork.headers()['content-type'],/^image\/svg\+xml/)
  for (const [i, card] of data.cards.entries()) {
    await page.goto(origin+'/?case='+i)
    await study.waitFor({timeout:5000})
    assert.equal(await study.inputValue(), String(i))
    assert.ok((await page.locator('main').innerText()).includes(card.map))
    assert.match(await page.locator('.source').innerText(), /invented data/i)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth+1))
  }
  const artFolder = out+'/extracted-art'
  await fs.mkdir(artFolder,{recursive:true})
  await checkIllustration(page,origin,artFolder)
  await page.locator('#reset').click()
  await page.locator('#shuffle').click()
  assert.ok(await page.locator('#add').isDisabled())
  await page.locator('#shuffle').click()
  for (const round of [1,5]) {
    await page.locator('[data-round="'+round+'"]').click()
    await page.locator('#add').click()
  }
  assert.equal(await page.locator('.item').count(),2)
  await page.emulateMedia({media:'print'})
  assert.equal(await page.locator('button:visible, select:visible').count(),0)
  await page.pdf({path:out+'/extracted.pdf',format:'A4', printBackground:false})
  await page.emulateMedia({media:'screen'})
  await page.route('**/cases', route => route.fulfill({status:503}))
  await page.reload()
  await page.locator('#retry').waitFor({timeout:5000})
  assert.equal(await page.locator('#print').count(),0)
  await page.unroute('**/cases')
  await page.locator('#retry').click()
  await study.waitFor({timeout:5000})
  assert.deepEqual(errors,[])
  console.log(data.cards.length+' extracted presets, illustration, print and recovery passed')
} finally {
  await browser.close()
}

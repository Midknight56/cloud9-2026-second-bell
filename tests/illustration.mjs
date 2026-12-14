import assert from 'node:assert/strict'
import fs from 'node:fs/promises'

const art = '/light-table.svg'
const mark = '.editor-art'
const neighbors = 'button, select, h1, .score, .lead > :first-child, .title .eyebrow, .title p, .chart, .strip'

async function frame(page) {
  const target = page.locator(mark)
  await target.waitFor({ timeout: 5000 })
  assert.equal(await target.getAttribute('aria-hidden'), 'true')
  return target.evaluate((el, neighbors) => {
    const box = e => {
      const r = e.getBoundingClientRect()
      return [r.x + scrollX, r.y + scrollY, r.width, r.height]
    }
    const [x, y, w, h] = box(el)
    const controls = [...document.querySelectorAll(neighbors)].map(box).filter(r => r[2] && r[3])
    const overlap = controls.some(([a,b,c,d]) => x < a+c && a < x+w && y < b+d && b < y+h)
    return {x, y, w, h, controls, overlap, outside: x < 0 || x+w > innerWidth+1}
  }, neighbors)
}

// Compare pixels painted by Chromium at actual CSS size with the identical empty
// slot. Checking only a URL or an HTTP response would miss a transparent SVG.
async function pixels(page, clean, fallback) {
  return page.evaluate(async ([a,b]) => {
    const read = async bytes => {
      const image = await createImageBitmap(new Blob([new Uint8Array(bytes)], {type:'image/png'}))
      const c = document.createElement('canvas')
      c.width = image.width
      c.height = image.height
      const ctx = c.getContext('2d')
      ctx.drawImage(image,0,0)
      image.close()
      return ctx.getImageData(0,0,c.width,c.height).data
    }
    const normal = await read(a), blank = await read(b)
    if (normal.length !== blank.length) return null
    let changed = 0, warm = 0, cool = 0
    for (let i = 0; i < normal.length; i += 4) {
      const [r,g,b] = [normal[i],normal[i+1],normal[i+2]]
      if (Math.abs(r-blank[i])+Math.abs(g-blank[i+1])+Math.abs(b-blank[i+2]) < 55) continue
      changed++
      if (r > 185 && g > 105 && r > b + 90) warm++
      if (b > 138 && g > 155 && r+60 < b) cool++
    }
    return {size:normal.length/4, changed, warm, cool}
  }, [Array.from(clean),Array.from(fallback)])
}

export async function checkIllustration(page, url, folder) {
  const svg = await page.request.get(url + art)
  assert.equal(svg.status(),200)
  assert.match(svg.headers()['content-type'],/^image\/svg\+xml/)
  assert.doesNotMatch(await svg.text(),/<(?:script|image|text|foreignObject)\b|href="[^#]/i)
  const current = page.viewportSize()
  const widths = [current.width, 390, 320]
  const good = new Map(), results = []
  const screenshot = () => page.locator(mark).screenshot({animations:'disabled'})
  await page.goto(url)
  for (const width of widths) {
    await page.setViewportSize({width,height:900})
    const state = await frame(page)
    assert.ok(state.w >= 62 && !state.overlap && !state.outside)
    const picture = await screenshot()
    good.set(width,{state,picture})
    await fs.writeFile(folder+'/illustration-'+width+'.png', picture)
  }
  for (const width of [580, 650, 651, 925, 926, 1119, 1120]) {
    await page.setViewportSize({width,height:880})
    const r = await frame(page)
    assert.ok(r.w >= 62 && !r.overlap && !r.outside)
  }
  await page.setViewportSize(current)
  await page.locator('.method summary').click()
  await page.locator('.manual p').first().waitFor()
  assert.ok(await page.locator('.manual').evaluate((node, path) =>
    getComputedStyle(node,'::before').backgroundImage.includes(path), art))
  await page.locator('.manual').screenshot({path:folder+'/illustrated-guide.png'})
  await page.emulateMedia({media:'print'})
  assert.ok(await page.locator(mark).isHidden())
  await page.emulateMedia({media:'screen'})
  for (const response of [
    {status:404},
    {status:200, contentType:'image/svg+xml', body:'<svg xmlns="http://www.w3.org/2000/svg"><path'}
  ]) {
    await page.route('**'+art, route => route.fulfill(response))
    try {
      const request = page.waitForResponse(r => r.url() === url + art && r.status() === response.status,
        {timeout:5000})
      await page.goto(url)
      await request
      for (const width of widths) {
        await page.setViewportSize({width,height:900})
        const {state,picture} = good.get(width)
        assert.deepEqual(await frame(page), state)
        const p = await pixels(page,picture,await screenshot())
        assert.ok(p && p.changed > p.size * .24 && p.warm > p.size * .075 && p.cool > p.size * .075,
          JSON.stringify({width,...p}))
        results.push({width, status:response.status, pixels:p})
      }
      await page.locator('#shuffle').click()
      assert.equal(await page.locator('#shuffle').getAttribute('aria-pressed'),'true')
      await page.setViewportSize(current)
    } finally {
      await page.unroute('**'+art)
    }
  }
  await fs.writeFile(folder+'/illustration.json',JSON.stringify(results,null,2)+'\n')
  await page.goto(url)
  await page.locator('#study').waitFor()
}

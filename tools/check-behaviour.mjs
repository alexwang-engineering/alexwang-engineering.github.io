// Opens the pages in Chromium and checks what they do, not only how they are written.
//
//   node tools/check-behaviour.mjs
import assert from 'node:assert/strict'
import { base, browser, server } from './serve.mjs'

let failures = 0
async function check(name, run) {
  try {
    await run()
    console.log(`✓ ${name}`)
  } catch (error) {
    failures++
    console.log(`✗ ${name}\n    ${error.message}`)
  }
}

// A page without the network beyond this site, closed again after use.
async function open(path, use, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce', ...options })
  await context.route(url => url.protocol !== 'blob:' && !url.href.startsWith(base), route => route.abort())
  const page = await context.newPage()
  try {
    await page.goto(base + path, { waitUntil: 'load' })
    await use(page, context)
  } finally {
    await context.close()
  }
}
const phone = { viewport: { width: 320, height: 640 } }

await check('no page is wider than a 320 px phone', async () => {
  for (const path of ['', '404.html', 'creative.html', 'tiger/']) {
    await open(path, async page => {
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320, path || 'index.html')
    }, phone)
  }
})

await check('a button is tall enough for its text', async () => {
  for (const path of ['', 'creative.html', '404.html']) {
    await open(path, async page => {
      const cut = await page.$$eval('.btn', all => all.filter(b => b.scrollHeight > b.clientHeight + 1).map(b => b.textContent))
      assert.deepEqual(cut, [], path)
    }, phone)
  }
})

await check('the email address stays on one line', async () => {
  for (const path of ['', 'creative.html']) {
    await open(path, async page => {
      const lines = await page.$eval('.mail', mail => mail.getBoundingClientRect().height / parseFloat(getComputedStyle(mail).lineHeight))
      assert.ok(lines < 1.5, `${path}: ${lines} lines`)
    }, phone)
  }
})

await check('the list of projects leads to every project', async () => {
  for (const path of ['', 'creative.html']) {
    await open(path, async page => {
      assert.deepEqual(await page.$$eval('.jump a', all => all.map(a => a.hash.slice(1))), await page.$$eval('.proj', all => all.map(p => p.id)))
      await page.click('.jump li:last-child a')
      const [top, header] = await page.evaluate(() => [document.querySelector('.proj:last-of-type .ph').getBoundingClientRect().top, document.querySelector('.top').getBoundingClientRect().bottom])
      assert.ok(top >= header && top < 300, `${path}: heading at ${top}, header ends at ${header}`)
    })
  }
})

await check('the header marks the section on screen', async () => {
  await open('', async page => {
    const current = () => page.$$eval('.top nav a[aria-current]', all => all.map(a => a.textContent))
    assert.deepEqual(await current(), [])
    for (const [id, label] of [['approach', 'How I work'], ['projects', 'Projects'], ['contact', 'Contact'], ['experience', 'Experience']]) {
      await page.evaluate(id => document.getElementById(id).scrollIntoView(), id)
      await page.waitForFunction(label => document.querySelector('.top nav a[aria-current]')?.textContent === label, label)
      assert.equal((await current()).length, 1)
    }
  })
})

await check('the email address can be copied', async () => {
  for (const path of ['', 'creative.html']) {
    await open(path, async (page, context) => {
      await context.grantPermissions(['clipboard-read', 'clipboard-write'])
      await page.click('#copy')
      await page.waitForFunction(() => document.getElementById('copied').textContent === 'Copied.')
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), await page.textContent('.mail'))
    })
  }
})

await check('the tank viewer shows the model, or says why it cannot', async () => {
  await open('tiger/', async page => {
    await page.waitForFunction(() => document.getElementById('status').hidden, null, { timeout: 60000 })
    assert.notEqual(await page.textContent('#m-hull'), '–')
  })
  const context = await browser.newContext()
  const page = await context.newPage()
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null })
  await page.goto(`${base}tiger/`)
  await page.waitForFunction(() => document.getElementById('status').textContent.includes('cannot show 3D'))
  await context.close()
})

await check('a phone starts with the smaller tank model', async () => {
  await open('tiger/', async page => {
    await page.waitForFunction(() => document.getElementById('status').hidden, null, { timeout: 60000 })
    assert.equal(await page.textContent('#s-file'), 'Tiger_I_LOD1.glb')
    assert.equal(await page.getAttribute('[data-lod="1"]', 'aria-pressed'), 'true')
  }, phone)
})

await check('the tank can be looked at from every side without a mouse', async () => {
  await open('tiger/', async page => {
    await page.waitForFunction(() => document.getElementById('status').hidden, null, { timeout: 60000 })
    const camera = () => page.evaluate(() => { const v = window.__viewer; const d = v.camera.position.clone().sub(v.controls.target); return [d.x, d.y, d.z, d.length()] })
    for (const [view, axis, sign] of [['front', 2, 1], ['side', 0, 1], ['back', 2, -1], ['top', 1, 1]]) {
      await page.focus(`[data-view=${view}]`)
      await page.keyboard.press('Enter')
      await page.waitForTimeout(600)
      const at = await camera()
      assert.ok(at[axis] * sign > 0.95 * at[3], `${view}: ${at}`)
    }
    const before = (await camera())[3]
    await page.click('[data-zoom="0.8"]')
    await page.waitForTimeout(300)
    assert.ok((await camera())[3] < before * 0.9)
  })
})

await check('a tank model that did not load can be tried again', async () => {
  await open('tiger/', async page => {
    await page.waitForFunction(() => document.getElementById('status').hidden, null, { timeout: 60000 })
    await page.route('**/*.glb', route => route.abort())
    await page.click('[data-lod="2"]')
    await page.waitForFunction(() => document.getElementById('status').textContent === 'Could not load Tiger_I_LOD2.glb.')
    await page.click('#collision')
    await page.waitForFunction(() => document.getElementById('collision-note').textContent.startsWith('Could not load'))
    assert.equal(await page.isChecked('#collision'), false)
    await page.unroute('**/*.glb')
    await page.click('#retry')
    await page.waitForFunction(() => document.getElementById('status').hidden, null, { timeout: 60000 })
    assert.equal(await page.textContent('#s-file'), 'Tiger_I_LOD2.glb')
    assert.ok(await page.isHidden('#retry'))
  })
})

await check('a touch screen gets the touch instructions', async () => {
  await open('tiger/', async page => {
    assert.ok(await page.isVisible('.touch'))
    assert.ok(await page.isHidden('.mouse'))
    assert.ok((await page.locator('#reset').boundingBox()).height >= 44)
  }, { ...phone, hasTouch: true, isMobile: true })
})

await check('the tank turns by itself only when asked', async () => {
  await open('tiger/', async page => {
    await page.waitForFunction(() => document.getElementById('status').hidden, null, { timeout: 60000 })
    const x = () => page.evaluate(() => window.__viewer.camera.position.x)
    const still = await x()
    await page.waitForTimeout(400)
    assert.equal(await x(), still)
    await page.check('#turn')
    await page.waitForTimeout(600)
    assert.notEqual(await x(), still)
    await page.click('#reset')
    assert.equal(await page.isChecked('#turn'), false)
  })
})

await check('every screenshot opens in full size', async () => {
  for (const path of ['', 'creative.html']) {
    await open(path, async page => {
      const [pictures, links] = await page.evaluate(() => [[...document.querySelectorAll('figure img')].map(i => i.getAttribute('src')), [...document.querySelectorAll('.full a')].map(a => a.getAttribute('href'))])
      assert.deepEqual(links, pictures)
    })
  }
})

await check('the full-size link follows the chosen look of Nebula', async () => {
  await open('creative.html', async page => {
    await page.click('[data-img=vinyl]')
    assert.ok((await page.getAttribute('#neb-full', 'href')).endsWith('img/nebula-vinyl.jpg'))
  })
})

await check('a look of Nebula is fetched before its button is pressed', async () => {
  await open('creative.html', async page => {
    const [response] = await Promise.all([page.waitForResponse(/nebula-flow.*webp/), page.hover('[data-img=flow]')])
    assert.ok(response.ok())
  })
})

await check('the pages print black on white', async () => {
  for (const path of ['', 'creative.html']) {
    await open(path, async page => {
      await page.emulateMedia({ media: 'print' })
      assert.equal(await page.$eval('body', b => getComputedStyle(b).backgroundColor), 'rgb(255, 255, 255)')
      assert.ok(await page.isHidden('.top'))
      const pale = await page.$$eval('p, li, h1, h2, h3, dd', all => all.filter(e => e.offsetParent && parseInt(getComputedStyle(e).color.slice(4)) > 110).map(e => e.textContent.slice(0, 40)))
      assert.deepEqual(pale, [])
    })
  }
})

await check('the shrine scene speaks English and Chinese', async () => {
  await open('shenmu/?skip&lang=en', async page => {
    await page.waitForFunction(() => document.getElementById('dock').classList.contains('show'), null, { timeout: 90000 })
    assert.equal(await page.textContent('#now'), 'Spring, early morning')
    const chinese = await page.$$eval('#dock, #intro .txt, #hint, .title p', all => all.flatMap(e => [e.textContent, ...[...e.querySelectorAll('[aria-label],[title]')].map(x => (x.getAttribute('aria-label') || '') + (x.title || ''))]).join(' ').replaceAll('中文', '').match(/[\u4e00-\u9fff]+/g))
    assert.equal(chinese, null)
    await page.click('#moreBtn')
    await page.click('#dock .lang')
    assert.equal(await page.textContent('#now'), '春天的清晨')
    assert.equal(await page.textContent('#auto'), '四季流转')
    assert.equal(await page.evaluate(() => document.documentElement.lang), 'zh-CN')
  })
  await open('shenmu/', async page => assert.equal(await page.textContent('#goQuiet'), 'Enter quietly'), { locale: 'en-GB' })
  await open('shenmu/', async page => assert.equal(await page.textContent('#goQuiet'), '安静进入'), { locale: 'zh-CN' })
})

await check('both 3D pages lead back to the place they were opened from', async () => {
  for (const path of ['shenmu/', 'tiger/']) {
    await open(path, async page => {
      await page.click('.back')
      await page.waitForURL(/creative\.html#(shenmu|tiger)$/)
    })
  }
})

await check('the 3D pages do not wait for fonts from elsewhere', async () => {
  for (const path of ['shenmu/', 'tiger/']) {
    const context = await browser.newContext()
    await context.route(/fonts\.googleapis/, () => {})   // never answers
    const page = await context.newPage()
    await page.goto(base + path, { waitUntil: 'commit' })
    await page.waitForFunction(() => document.querySelector('h1')?.getBoundingClientRect().height > 0 && performance.getEntriesByName('first-contentful-paint').length, null, { timeout: 15000 })
    await context.close()
  }
})

await check('the shrine scene asks twice for a model and then offers to try again', async () => {
  await open('shenmu/?lang=en', async page => {
    let asked = 0
    await page.route('**/fox.json', route => { asked++; return asked === 1 ? route.abort() : route.continue() })
    await page.reload()
    await page.waitForFunction(() => !document.getElementById('goQuiet').disabled, null, { timeout: 90000 })
    assert.equal(asked, 2)
    await page.route('**/cat.json', route => route.abort())
    await page.reload()
    await page.waitForFunction(() => !document.getElementById('again').hidden, null, { timeout: 90000 })
  })
})

await check('the keyboard turns and zooms the shrine scene', async () => {
  await open('shenmu/?skip&lang=en', async page => {
    await page.waitForFunction(() => document.getElementById('dock').classList.contains('show'), null, { timeout: 90000 })
    await page.waitForTimeout(500)
    const at = () => page.evaluate(() => [window.__cam.position.x, window.__cam.position.y, window.__cam.position.z])
    const a = await at()
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(500)
    const b = await at()
    assert.ok(Math.hypot(b[0] - a[0], b[2] - a[2]) > 2, `${a} ${b}`)
    await page.keyboard.press('-')
    await page.waitForTimeout(500)
    assert.ok(Math.hypot(...await at()) > Math.hypot(...b) + 1)
  })
})

await check('the flight up the steps can be skipped', async () => {
  await open('shenmu/?lang=en', async page => {
    await page.waitForFunction(() => !document.getElementById('goQuiet').disabled, null, { timeout: 90000 })
    assert.ok(await page.isHidden('#skip'))
    await page.click('#goQuiet')
    await page.click('#skip')
    await page.waitForFunction(() => document.getElementById('dock').classList.contains('show'), null, { timeout: 4000 })
    assert.ok(await page.isHidden('#skip'))
  }, { reducedMotion: 'no-preference' })
})

await check('a link opens the shrine scene at a season and time', async () => {
  await open('shenmu/?skip&lang=en&season=2&time=3', async page => {
    await page.waitForFunction(() => document.getElementById('dock').classList.contains('show'), null, { timeout: 90000 })
    assert.equal(await page.textContent('#now'), 'Autumn, night')
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.click('#moreBtn')
    await page.click('#link')
    await page.waitForFunction(() => document.getElementById('said').textContent === 'Link copied.')
    assert.ok((await page.evaluate(() => navigator.clipboard.readText())).endsWith('/shenmu/?season=2&time=3'))
  })
})

await check('the scene can be saved as a picture', async () => {
  await open('shenmu/?skip&lang=en', async page => {
    await page.waitForFunction(() => document.getElementById('dock').classList.contains('show'), null, { timeout: 90000 })
    await page.click('#moreBtn')
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#pic')])
    assert.equal(download.suggestedFilename(), 'sacred-tree.png')
    const { statSync } = await import('node:fs')
    assert.ok(statSync(await download.path()).size > 100000, 'an empty picture is much smaller')
  })
})

await check('the CV can be reached from the start and from the contact section', async () => {
  await open('', async page => {
    for (const place of ['.hero', '#contact']) assert.equal(await page.getAttribute(`${place} a[href$=".pdf"]`, 'href'), 'cv/Alex_Wang_CV.pdf', place)
    const response = await page.request.get(`${base}cv/Alex_Wang_CV.pdf`)
    assert.equal((await response.body()).subarray(0, 5).toString(), '%PDF-')
  })
})

await check('the bottom of a page leads back to the top', async () => {
  for (const path of ['', 'creative.html']) {
    await open(path, async page => {
      await page.click('footer a[href="#top"]')
      await page.waitForFunction(() => scrollY === 0)
    })
  }
})

await check('the header on a phone reaches every section and the Outside study page', async () => {
  await open('', async page => {
    await page.evaluate(() => document.getElementById('contact').scrollIntoView())
    await page.waitForFunction(() => document.querySelector('.top nav a[aria-current]')?.textContent === 'Contact')
    const box = await page.locator('.top nav a[aria-current]').boundingBox()
    assert.ok(box.x >= 0 && box.x + box.width <= 320, JSON.stringify(box))
    await page.evaluate(() => scrollTo(0, 0))
    await page.waitForFunction(() => document.querySelector('.top nav').scrollLeft === 0)
    await page.click('.top nav a[href="creative.html"]')
    await page.waitForURL(/creative/)
  }, phone)
})

await check('the programme on a phone marks what is happening now', async () => {
  for (const [date, now] of [['2027-01-15', ['MSc Engineering with Management Now']], ['2028-03-01', []]]) {
    const context = await browser.newContext(phone)
    const page = await context.newPage()
    await page.clock.setFixedTime(new Date(`${date}T12:00:00Z`))
    await page.goto(base)
    assert.deepEqual(await page.$$eval('.proglist li:has(em) b', all => all.map(b => b.textContent)), now)
    await context.close()
  }
})

await check('a mistyped address gets a link to what it names', async () => {
  for (const [path, href] of [['projects/Tonight.html', '/creative.html#tonight'], ['cv.pdf', '/cv/Alex_Wang_CV.pdf'], ['nothing-here', null]]) {
    await open(path, async page => {
      assert.equal(await page.isVisible('#guess'), href !== null, path)
      if (href) assert.equal(await page.getAttribute('#guess a', 'href'), href)
    })
  }
})

await check('high contrast still shows which look is chosen', async () => {
  await open('creative.html', async page => {
    await page.emulateMedia({ forcedColors: 'active' })
    const colour = selector => page.$eval(selector, e => getComputedStyle(e).backgroundColor)
    assert.notEqual(await colour('.tabs [aria-pressed=true]'), await colour('.tabs [aria-pressed=false]'))
  })
})

await check("the scene's first row of controls stays one row", async () => {
  await open('shenmu/?skip&lang=en', async page => {
    await page.waitForFunction(() => document.getElementById('dock').classList.contains('show'), null, { timeout: 90000 })
    const tops = await page.$$eval('.row1 > .pill', all => all.map(b => Math.round(b.getBoundingClientRect().top)))
    assert.equal(new Set(tops).size, 1, String(tops))
  })
})

await check('the size check says how far the model is from the real tank', async () => {
  await open('tiger/', async page => {
    await page.waitForFunction(() => document.getElementById('status').hidden, null, { timeout: 60000 })
    for (const row of await page.$$eval('tbody tr', all => all.map(r => [...r.cells].map(c => c.textContent)))) {
      const mm = Number(row[3].replace('−', '-').replace(' mm', ''))
      assert.ok(Math.abs(mm - (row[2] - row[1]) * 1000) <= 1, row.join(' '))
    }
  })
})

await check('the tank can be saved as a picture', async () => {
  await open('tiger/', async page => {
    await page.waitForFunction(() => document.getElementById('status').hidden, null, { timeout: 60000 })
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#picture')])
    assert.equal(download.suggestedFilename(), 'tiger-i.png')
    const { statSync } = await import('node:fs')
    assert.ok(statSync(await download.path()).size > 50000)
  })
})

await check('without JavaScript the 3D pages say what is missing', async () => {
  for (const path of ['shenmu/', 'tiger/']) {
    await open(path, async page => {
      const link = page.locator('noscript a, #noscript a, .nojs a').first()
      assert.ok(await link.isVisible(), path)
    }, { javaScriptEnabled: false })
  }
})

await check('the shrine scene remembers the painted look', async () => {
  await open('shenmu/?skip&lang=en', async page => {
    await page.waitForFunction(() => document.getElementById('dock').classList.contains('show'), null, { timeout: 90000 })
    await page.click('#moreBtn')
    await page.click('#fx')
    await page.reload()
    await page.waitForFunction(() => document.getElementById('dock').classList.contains('show'), null, { timeout: 90000 })
    assert.equal(await page.getAttribute('#fx', 'aria-pressed'), 'false')
  })
})

await check('the other page is fetched when its link is reached', async () => {
  for (const [path, link] of [['', 'creative.html'], ['creative.html', './']]) {
    await open(path, async page => {
      assert.equal(await page.$('#next'), null)
      await page.hover(`.top nav a[href="${link}"]`)
      assert.equal(await page.getAttribute('#next', 'href'), link)
    })
  }
})

// --- end of checks ---

await browser.close()
server.close()
if (failures) process.exit(1)

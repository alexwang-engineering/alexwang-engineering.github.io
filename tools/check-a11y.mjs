// Opens every page in Chromium at a phone and a desktop width and runs axe.
// Fails on any WCAG 2.x A/AA finding, on a link or button whose text is the
// same colour as its fill, on Label in Name (WCAG 2.5.3, which
// axe ships as experimental and leaves off), and on content outside
// landmarks or a page with no <main>.
//
//   npm ci --prefix tools && npx --prefix tools playwright install chromium
//   node tools/check-a11y.mjs index.html 404.html creative.html ...
//
// CHROME_PATH=/path/to/chrome uses an installed browser instead.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { extname, join, normalize, resolve } from 'node:path'

const require = createRequire(new URL('./package.json', import.meta.url))
const { chromium } = require('playwright')
const AXE = await readFile(require.resolve('axe-core/axe.min.js'), 'utf8')

const ROOT = resolve(new URL('..', import.meta.url).pathname)
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.pdf': 'application/pdf', '.ico': 'image/x-icon', '.mp4': 'video/mp4' }

const server = createServer(async (req, res) => {
  let path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname))
  if (path.endsWith('/')) path += 'index.html'
  const file = join(ROOT, path)
  if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return }
  try {
    const body = await readFile(file)
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body)
  } catch {
    res.writeHead(404).end()
  }
})
await new Promise(ok => server.listen(0, '127.0.0.1', ok))
const base = `http://127.0.0.1:${server.address().port}/`

const pages = process.argv.slice(2)
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {})
let failures = 0
for (const width of [390, 1280]) {
  const context = await browser.newContext({ viewport: { width, height: 900 } })
  // Offline: the check is about the page itself, not fonts or embeds elsewhere.
  await context.route(url => !url.href.startsWith(base), route => route.abort())
  const page = await context.newPage()
  for (const p of pages) {
    await page.goto(base + p, { waitUntil: 'load' })
    await page.waitForTimeout(500)
    await page.addScriptTag({ content: AXE })
    const violations = await page.evaluate(async () => {
      const result = await window.axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'] },
        rules: { 'label-content-name-mismatch': { enabled: true }, region: { enabled: true }, 'landmark-one-main': { enabled: true } },
      })
      const found = result.violations.map(v => `${v.id} (${v.impact}): ${v.help}\n      ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join('\n      ')}`)
      // axe can leave a control whose text is painted in its own fill colour as "needs review"; treat that as a failure.
      const hidden = [...document.querySelectorAll('a, button')].filter(e => {
        const c = getComputedStyle(e)
        return e.textContent.trim() && e.getClientRects().length && c.backgroundColor !== 'rgba(0, 0, 0, 0)' && c.color === c.backgroundColor
      }).map(e => e.textContent.trim().slice(0, 40))
      if (hidden.length) found.push(`text-same-as-fill (serious): text is the same colour as its button\n      ${hidden.slice(0, 3).join('\n      ')}`)
      return found
    })
    if (violations.length) {
      failures += violations.length
      console.log(`✗ ${p} at ${width} px\n    ${violations.join('\n    ')}`)
    } else {
      console.log(`✓ ${p} at ${width} px`)
    }
  }
  await context.close()
}
await browser.close()
server.close()
if (failures) {
  console.log(`\n${failures} accessibility finding(s).`)
  process.exit(1)
}

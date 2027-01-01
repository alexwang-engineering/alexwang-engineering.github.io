// Opens every page in Chromium at a phone and a desktop width and runs axe.
// Fails on any WCAG 2.x A/AA finding, on Label in Name (WCAG 2.5.3, which
// axe ships as experimental and leaves off), and on content outside
// landmarks or a page with no <main>.
//
//   npm ci --prefix tools && npx --prefix tools playwright install chromium
//   node tools/check-a11y.mjs index.html 404.html creative.html ...
import { AXE, base, browser, server } from './serve.mjs'

const pages = process.argv.slice(2)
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
      return result.violations.map(v => `${v.id} (${v.impact}): ${v.help}\n      ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join('\n      ')}`)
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

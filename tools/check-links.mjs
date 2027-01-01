// Fails if a link inside the site points at a file or a #section that does not exist,
// or if the sitemap and the pages' canonical addresses disagree.
//
//   node tools/check-links.mjs index.html creative.html ...
import { existsSync, readFileSync } from 'node:fs'

const site = 'https://alexwang-engineering.github.io/'
// Other projects published under the same address; they live in their own repositories.
const elsewhere = ['project-controls-dashboard/', 'calorie-snap/', 'toolradar/', 'music-planet/']
const pages = process.argv.slice(2)
const problems = []
const toFile = url => {
  const path = decodeURIComponent(url.pathname.slice(1))
  return path === '' || path.endsWith('/') ? `${path}index.html` : path
}
const isElsewhere = url => elsewhere.some(path => url.pathname.startsWith(`/${path}`))
let checked = 0

for (const page of pages) {
  const html = readFileSync(page, 'utf8')
  for (const [, href] of html.matchAll(/<a\b[^>]*?\shref="([^"]+)"/g)) {
    const url = new URL(href.replaceAll('&amp;', '&'), site + page)
    if (!url.href.startsWith(site) || isElsewhere(url)) continue
    checked++
    const file = toFile(url)
    if (!existsSync(file)) problems.push(`${page}: ${href} -> ${file} does not exist`)
    else if (url.hash && !readFileSync(file, 'utf8').includes(`id="${url.hash.slice(1)}"`)) problems.push(`${page}: ${href} -> no id "${url.hash.slice(1)}" in ${file}`)
  }
}
const listed = [...readFileSync('sitemap.xml', 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1])
for (const loc of listed) {
  const url = new URL(loc)
  if (isElsewhere(url)) continue
  checked++
  const file = toFile(url)
  if (!existsSync(file)) problems.push(`sitemap.xml: ${loc} -> ${file} does not exist`)
  else if (!readFileSync(file, 'utf8').includes(`<link rel="canonical" href="${loc}">`)) problems.push(`${file}: canonical address is not ${loc}`)
}
for (const problem of problems) console.error(problem)
console.log(`${checked} internal links checked, ${problems.length} broken`)
process.exit(problems.length ? 1 : 0)

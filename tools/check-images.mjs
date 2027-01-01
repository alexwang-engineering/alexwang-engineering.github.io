// Fails if a page points at an image file that is not in the repository.
// A <picture> source that 404s shows a broken image instead of falling back
// to the JPEG, so every WebP and JPEG path must exist.
import { readFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'

const pages = process.argv.slice(2)
const site = 'https://alexwang-engineering.github.io/'
let missing = 0
let checked = 0
for (const page of pages) {
  const html = readFileSync(page, 'utf8')
  const refs = [
    ...[...html.matchAll(/(?:src|content|href)="([^"]+\.(?:jpe?g|png|webp|svg))"/g)].map((m) => m[1]),
    // A srcset lists candidates as "path width, path width".
    ...[...html.matchAll(/\ssrcset="([^"]+)"/g)].flatMap((m) => m[1].split(',').map((c) => c.trim().split(/\s+/)[0])),
  ]
  for (const ref of refs) {
    let file
    if (ref.startsWith(site)) file = ref.slice(site.length)
    else if (/^[a-z]+:/.test(ref)) continue
    else file = ref.startsWith('/') ? ref.slice(1) : join(dirname(page), ref)
    checked++
    if (!existsSync(file)) {
      console.error(`${page}: ${ref} -> ${file} does not exist`)
      missing++
    }
  }
}
// The Nebula tabs on creative.html swap to img/nebula-<mode>{-720.webp,.webp,.jpg} in script.
for (const mode of ['galaxy', 'aurora', 'planet', 'flow', 'vinyl']) {
  for (const ext of ['webp', '720.webp', 'jpg']) {
    checked++
    const file = ext === '720.webp' ? `img/nebula-${mode}-720.webp` : `img/nebula-${mode}.${ext}`
    if (!existsSync(file)) {
      console.error(`creative.html tabs: ${file} does not exist`)
      missing++
    }
  }
}
console.log(`${checked} image references checked, ${missing} missing`)
process.exit(missing ? 1 : 0)

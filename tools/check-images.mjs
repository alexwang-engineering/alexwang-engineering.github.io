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
// The size written in the page must be the size of the JPEG, or the text jumps while it loads.
const jpegSize = file => {
  const b = readFileSync(file)
  for (let i = 2; i < b.length;) {
    if (b[i + 1] >= 0xc0 && b[i + 1] <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(b[i + 1])) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]
    i += 2 + b.readUInt16BE(i + 2)
  }
}
for (const page of pages) {
  for (const [tag, src] of readFileSync(page, 'utf8').matchAll(/<img\b[^>]*?\ssrc="([^"]+\.jpg)"[^>]*>/g)) {
    const size = jpegSize(join(dirname(page), src))
    const written = ['width', 'height'].map(name => Number(tag.match(new RegExp(`\\s${name}="(\\d+)"`))?.[1]))
    checked++
    if (String(size) !== String(written)) {
      console.error(`${page}: ${src} is ${size.join(' x ')}, the page says ${written.join(' x ')}`)
      missing++
    }
  }
}
console.log(`${checked} image references checked, ${missing} wrong`)
process.exit(missing ? 1 : 0)

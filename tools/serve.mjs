// Serves the repository on a free local port and opens Chromium, for the browser checks.
// CHROME_PATH=/path/to/chrome uses an installed browser instead of Playwright's own.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { extname, join, normalize, resolve } from 'node:path'

const require = createRequire(new URL('./package.json', import.meta.url))
const { chromium } = require('playwright')
export const AXE = await readFile(require.resolve('axe-core/axe.min.js'), 'utf8')

const ROOT = resolve(new URL('..', import.meta.url).pathname)
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.pdf': 'application/pdf', '.ico': 'image/x-icon', '.mp4': 'video/mp4' }

export const server = createServer(async (req, res) => {
  let path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname))
  if (path.endsWith('/')) path += 'index.html'
  const file = join(ROOT, path)
  if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return }
  try {
    const body = await readFile(file)
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body)
  } catch {
    // As on GitHub Pages: an unknown address shows 404.html.
    res.writeHead(404, { 'content-type': TYPES['.html'] }).end(await readFile(join(ROOT, '404.html')))
  }
})
await new Promise(ok => server.listen(0, '127.0.0.1', ok))
export const base = `http://127.0.0.1:${server.address().port}/`

export const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
  // The 3D pages need WebGL, which a machine without a graphics card only has in software.
  args: process.env.CI ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [],
})

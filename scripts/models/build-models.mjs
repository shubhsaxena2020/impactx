// Builds public/models/*.glb + previews procedurally with three.js inside headless Chromium.
// Usage: node scripts/models/build-models.mjs   (run trace-logo.mjs / prep-map.mjs first if data/ is missing)
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '../..')
const require = createRequire(import.meta.url)
const { chromium } = require('playwright-core')
const mime = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json' }
const roots = [['/three/', path.join(root, 'node_modules/three/')], ['/', path.join(here, 'builder/')]]
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0])
  for (const [prefix, dir] of roots) {
    if (url.startsWith(prefix)) {
      const f = path.join(dir, url === '/' ? 'index.html' : url.slice(prefix.length))
      if (f.startsWith(dir) && fs.existsSync(f) && fs.statSync(f).isFile()) {
        res.writeHead(200, { 'content-type': mime[path.extname(f)] ?? 'application/octet-stream' })
        return fs.createReadStream(f).pipe(res)
      }
    }
  }
  res.writeHead(404).end()
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const port = server.address().port
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const page = await browser.newPage()
page.on('console', (m) => console.log('[page]', m.text()))
page.on('pageerror', (e) => console.log('[pageerror]', e.message))
await page.goto(`http://127.0.0.1:${port}/`)
await page.waitForFunction('window.ready === true', null, { timeout: 30000 })
const data = {
  logo: JSON.parse(fs.readFileSync(path.join(here, 'data/logo-paths.json'), 'utf8')).parts,
  map: JSON.parse(fs.readFileSync(path.join(here, 'data/up-districts.json'), 'utf8')),
}
const out = await page.evaluate((d) => window.buildAll(d), data)
const outDir = path.join(root, 'public/models')
fs.mkdirSync(path.join(outDir, 'previews'), { recursive: true })
for (const [name, v] of Object.entries(out)) {
  const glb = Buffer.from(v.glb, 'base64')
  fs.writeFileSync(path.join(outDir, `${name}.glb`), glb)
  fs.writeFileSync(path.join(outDir, 'previews', `${name}.png`), Buffer.from(v.png.split(',')[1], 'base64'))
  console.log(name, (glb.length / 1024).toFixed(0) + ' KB')
}
await browser.close(); server.close()

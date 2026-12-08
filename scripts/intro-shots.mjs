// Screenshots each intro section at desktop + mobile. Needs the dev server on :5182.
import { createRequire } from 'node:module'
import fs from 'node:fs'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright-core')
const stops = process.argv[2] ? process.argv[2].split(',').map(Number) : [0, 0.27, 0.34, 0.51, 0.74, 0.97]
const sizes = process.argv[3] ? [process.argv[3]] : ['1440x900', '375x812']
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] })
for (const size of sizes) {
  const [w, h] = size.split('x').map(Number)
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  const errors = []
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(m.type() + ': ' + m.text()) })
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  page.on('request', (r) => { const u = new URL(r.url()); if (!['127.0.0.1', 'localhost'].includes(u.hostname) && u.protocol.startsWith('http')) errors.push('EXTERNAL ' + r.url()) })
  await page.goto('http://127.0.0.1:5182/intro', { waitUntil: 'load' })
  await page.waitForFunction('window.__ocean', null, { timeout: 60000 }).catch(() => errors.push('no handle'))
  await page.waitForTimeout(3500)
  for (const p of stops) {
    await page.evaluate((p) => window.scrollTo(0, p * (document.documentElement.scrollHeight - innerHeight)), p)
    await page.waitForTimeout(3200)
    const name = `docs/intro-shots/${size}-${String(Math.round(p * 100)).padStart(3, '0')}.png`
    await page.screenshot({ path: name })
    const st = await page.evaluate(() => window.__ocean?.stats())
    console.log(name, JSON.stringify(st))
  }
  console.log(size, 'console:', [...new Set(errors)].slice(0, 12))
  await ctx.close()
}
await browser.close()

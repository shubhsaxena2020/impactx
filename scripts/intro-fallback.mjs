// Captures the still background used when WebGL fails. Needs the dev server on :5182.
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright-core')
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
await page.goto('http://127.0.0.1:5182/intro')
await page.waitForFunction('window.__ocean', null, { timeout: 60000 })
await page.waitForTimeout(4000)
await page.addStyleTag({ content: '.ix-panel,.ix-nav,.ix-pincard,.ix-chip,.ix-progress{display:none!important}' })
await page.waitForTimeout(300)
await page.screenshot({ path: 'public/intro/ocean-fallback.jpg', type: 'jpeg', quality: 72 })
await browser.close()

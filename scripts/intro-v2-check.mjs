import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'

// Run with the already-started, owned dev server. This script never starts another port.
const origin = 'http://127.0.0.1:5182'
const out = 'docs/intro-v2/shots'
await mkdir(out, { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-gpu', '--use-angle=d3d11'],
})
const evidence = {
  origin,
  capturedAt: new Date().toISOString(),
  captures: [],
  performance: [],
  errors: [],
  external: [],
}
try {
  for (const [name, width, height] of [
    ['desktop', 1440, 900],
    ['mobile', 375, 812],
  ]) {
    const page = await browser.newPage({ viewport: { width, height } })
    page.on('pageerror', (error) => evidence.errors.push(`${name}: ${error.message}`))
    page.on('console', (message) => {
      if (/Intro renderer fallback|WebGL.*context|THREE.*Error/i.test(message.text())) {
        evidence.errors.push(`${name}: ${message.text()}`)
        console.log(message.text())
      }
    })
    page.on('request', (request) => {
      if (/^https?:/.test(request.url()) && new URL(request.url()).origin !== origin)
        evidence.external.push(request.url())
    })
    await page.goto(origin)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForFunction(() => !!window.__ocean)
    await page.waitForTimeout(7000)
    async function capture(label, selector, align = 'top') {
      const section = page.locator(selector)
      const dimensions = await section.evaluate((element) => {
        const r = element.getBoundingClientRect()
        return { top: scrollY + r.top, height: r.height }
      })
      const stride = height - 120
      const count =
        align === 'center' ? 1 : Math.max(1, Math.ceil((dimensions.height - 30) / stride))
      for (let tile = 0; tile < count; tile++) {
        const y =
          align === 'center'
            ? dimensions.top + dimensions.height / 2 - height / 2
            : dimensions.top - 88 + tile * stride
        await page.evaluate((y) => scrollTo(0, y), y)
        await page.waitForTimeout(250)
        if ((await page.locator('canvas.ix-canvas').count()) !== 1)
          throw new Error(`${name}/${label}: renderer entered fallback`)
        if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth))
          throw new Error(`${name}/${label}: horizontal overflow`)
        const file = `${name}-${label}${count > 1 ? `-${tile + 1}` : ''}.png`
        await page.screenshot({ path: `${out}/${file}` })
        evidence.captures.push({ file, width, height, section: selector, tile: tile + 1 })
      }
    }
    await capture('hero', '#home', 'center')
    await capture('problem', '#problem')
    for (const chapter of ['post', 'match', 'check-in', 'service', 'help']) {
      await capture(`kit-${chapter}`, `#kit-${chapter}`, name === 'desktop' ? 'center' : 'top')
    }
    if (name === 'desktop') {
      const y = await page
        .locator('#kit-post')
        .evaluate(
          (element) =>
            scrollY + element.getBoundingClientRect().top + element.clientHeight - innerHeight / 2,
        )
      await page.evaluate((y) => scrollTo(0, y), y)
      await page.waitForTimeout(300)
      await page.screenshot({ path: `${out}/desktop-kit-exploded.png` })
      evidence.captures.push({
        file: 'desktop-kit-exploded.png',
        width,
        height,
        section: 'kit transition',
        tile: 1,
      })
    }
    await capture('projects', '#projects')
    for (const agent of ['Project', 'Team', 'Match', 'Help', 'Impact']) {
      await page.getByRole('tab', { name: agent, exact: true }).click()
      await capture(`agents-${agent.toLowerCase()}`, '#agents')
    }
    for (const role of ['Organisation', 'Volunteer', 'Community member']) {
      await page.getByRole('tab', { name: role, exact: true }).click()
      await capture(`how-${role.toLowerCase().replaceAll(' ', '-')}`, '#how-it-works')
    }
    for (const [label, selector] of [
      ['trust', '#trust'],
      ['service', '#verified-service'],
      ['organisations', '#organisations'],
      ['architecture', '#architecture'],
      ['faq', '#faq'],
      ['walk', '#walk-the-bridge'],
      ['footer', '.ix-footer'],
    ])
      await capture(label, selector)
    await page
      .locator('#faq details')
      .first()
      .evaluate((element) => (element.open = true))
    await capture('faq-open', '#faq')
    for (const [label, selector] of [
      ['hero', '#home'],
      ['kit', '#kit-match'],
      ['walk', '#walk-the-bridge'],
    ]) {
      await page.locator(selector).scrollIntoViewIfNeeded()
      await page.waitForTimeout(1500)
      const result = await page.evaluate(async () => {
        const intervals = []
        let previous = performance.now()
        const end = previous + 5000
        await new Promise((resolve) => {
          function sample(now) {
            intervals.push(now - previous)
            previous = now
            if (now < end) requestAnimationFrame(sample)
            else resolve()
          }
          requestAnimationFrame(sample)
        })
        const sorted = [...intervals].sort((a, b) => a - b)
        const mean = intervals.reduce((a, b) => a + b, 0) / intervals.length
        const gl = document.querySelector('.ix-canvas').getContext('webgl2')
        const extension = gl.getExtension('WEBGL_debug_renderer_info')
        return {
          fps: 1000 / mean,
          meanMs: mean,
          p95Ms: sorted[Math.floor(sorted.length * 0.95)],
          gpu: extension ? gl.getParameter(extension.UNMASKED_RENDERER_WEBGL) : 'unavailable',
          renderer: window.__ocean.stats(),
          scene: window.__ocean.inspect(),
        }
      })
      evidence.performance.push({ viewport: name, section: label, ...result })
    }
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.waitForTimeout(1000)
    await capture('reduced-motion-kit', '#kit-match', name === 'desktop' ? 'center' : 'top')
    await page.close()
    console.log(
      `Captured ${name}: ${evidence.captures.filter((c) => c.file.startsWith(name)).length} screenshots`,
    )
  }
} finally {
  await writeFile(`${out}/manifest.json`, JSON.stringify(evidence, null, 2) + '\n')
  await browser.close()
}
if (evidence.errors.length || evidence.external.length)
  throw new Error(JSON.stringify({ errors: evidence.errors, external: evidence.external }))
console.log(
  JSON.stringify(
    evidence.performance.map(({ viewport, section, fps, p95Ms }) => ({
      viewport,
      section,
      fps,
      p95Ms,
    })),
    null,
    2,
  ),
)

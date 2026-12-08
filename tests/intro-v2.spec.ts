import { test, expect } from './test'
import { demoCounts, runExample } from '../src/intro/demo'

test('district boundaries, empty districts, project pins and page anchors are usable', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('.ix-district')).toHaveCount(75)
  const missing = await page
    .locator('.ix-root a[href^="#"]')
    .evaluateAll((links) =>
      links
        .map((link) => link.getAttribute('href')!)
        .filter((href) => !document.getElementById(href.slice(1))),
    )
  expect(missing).toEqual([])
  await page.locator('.ix-district-select select').selectOption('Saharanpur')
  await expect(page.locator('.ix-project-list')).toContainText('No seeded project in Saharanpur')
  await page.getByRole('button', { name: 'Show projects in Varanasi' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.ix-project-list-head')).toContainText('Varanasi')
  await expect(page.locator('.ix-project-list .ix-project-card')).not.toHaveCount(0)
  await page.locator('.ix-project-list .ix-project-card').first().click()
  await expect(page).toHaveURL(/\/projects\/project-/)
})

test('deck framing keeps a group of volunteers visible and every section within a phone viewport', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  await page.waitForFunction(() => !!(window as any).__ocean)
  for (const selector of [
    '#home',
    '#problem',
    '#projects',
    '#agents',
    '#how-it-works',
    '#trust',
    '#verified-service',
    '#organisations',
    '#architecture',
    '#faq',
    '#walk-the-bridge',
  ]) {
    await page
      .locator(selector)
      .evaluate((element) => scrollTo(0, scrollY + element.getBoundingClientRect().top))
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      .toBe(true)
  }
  await expect
    .poll(() => page.evaluate(() => (window as any).__ocean.inspect().visibleVolunteers))
    .toBeGreaterThanOrEqual(6)
  expect(await page.locator('canvas.ix-canvas').count()).toBe(1)
})

test('bridge dissection reverses exactly in one context and keeps the reference scene', async ({
  page,
}) => {
  test.setTimeout(180_000) // software WebGL in headless Chromium is slow under load
  await page.goto('/')
  await page.waitForFunction(() => !!(window as any).__ocean)
  const bounds = await page.locator('#bridge-story').evaluate((element) => ({
    start: scrollY + element.getBoundingClientRect().top - 76,
    length: innerHeight * 5,
  }))
  const inspect = () => page.evaluate(() => (window as any).__ocean.inspect())
  const seek = async (t: number) => {
    await page.evaluate((y) => scrollTo(0, y), bounds.start + bounds.length * t)
    await expect.poll(async () => (await inspect()).bridge.progress).toBeCloseTo(t, 2)
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    )
  }
  await seek(0.5)
  await expect.poll(async () => (await inspect()).bridge.spread).toBe(1)
  const forward = (await inspect()).bridge
  await seek(0.999)
  const beforeExit = await page.evaluate(() => (window as any).__ocean.project('pylons'))
  await seek(1)
  const afterExit = await page.evaluate(() => (window as any).__ocean.project('pylons'))
  expect(Math.hypot(beforeExit.x - afterExit.x, beforeExit.y - afterExit.y)).toBeLessThan(5)
  // seek() accepts progress within 0.005 of the target, so the tail of the reassembly can be a hair above 0.
  await expect.poll(async () => (await inspect()).bridge.spread).toBeLessThan(0.01)
  await seek(0.5)
  expect((await inspect()).bridge).toEqual(forward)
  await seek(0)
  await expect.poll(async () => (await inspect()).bridge.spread).toBeLessThan(0.01)
  const scene = await inspect()
  expect(scene.volunteers).toHaveLength(14)
  expect(scene.waterSegments).toBe(720)
  expect(scene.traffic).toBeGreaterThan(100)
  expect(scene.bridge.parts).toHaveLength(15)
  await expect(page.locator('canvas.ix-canvas')).toHaveCount(1)
})

test('seed counters, five truthful console tabs, role tracks and real links work', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  for (const [label, count] of Object.entries(demoCounts)) {
    await expect(page.locator('.ix-seed-stats')).toContainText(`${count}`)
    await expect(page.locator('.ix-seed-stats')).toContainText(label)
  }
  await expect(page.locator('.ix-seed-stats')).toContainText(/demo/i)
  for (const name of ['Project', 'Team', 'Match', 'Help', 'Impact']) {
    await page.getByRole('tab', { name, exact: true }).click()
    await expect(page.locator('#agent-output')).toContainText('AI draft, you confirm.')
    await expect(page.locator('#agent-output')).toContainText('check_safety')
  }
  await expect(page.locator('#agent-output')).toContainText('0 hours')
  await page.getByRole('tab', { name: 'Match', exact: true }).click()
  await expect(page.locator('#agent-output')).toContainText(
    `${runExample('match').data.matches![0].score}`,
  )
  for (const [name, steps] of [
    ['Organisation', 4],
    ['Volunteer', 4],
    ['Community member', 3],
  ] as const) {
    await page.getByRole('tab', { name, exact: true }).click()
    await expect(page.locator('.ix-track-step')).toHaveCount(steps)
    await expect(page.locator('#role-track')).toContainText('People decide')
  }
  await expect(page.locator('.ix-static-story')).toBeVisible()
  await page.getByRole('link', { name: 'Open this service record' }).click()
  await expect(page).toHaveURL(/\/verify\/SS-DEMO-2026/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/verified/i)
})

test('motion preference changes preserve the context and context loss leaves a complete page', async ({
  page,
}) => {
  await page.goto('/')
  await page.waitForFunction(() => !!(window as any).__ocean)
  await page.locator('.ix-canvas').evaluate((canvas) => (canvas.id = 'original-context'))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('.ix-static-story')).toBeVisible()
  await expect(page.locator('#original-context')).toHaveCount(1)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(page.locator('.ix-static-story')).toHaveCount(0)
  await expect(page.locator('#original-context')).toHaveCount(1)
  await page.locator('.ix-canvas').evaluate((canvas) => {
    ;(canvas as HTMLCanvasElement)
      .getContext('webgl2')!
      .getExtension('WEBGL_lose_context')!
      .loseContext()
  })
  await expect(page.locator('.ix-canvas')).toHaveCount(0)
  await expect(page.locator('.ix-static-story')).toBeVisible()
  await expect(page.locator('.ix-bridge-mappings article')).toHaveCount(8)
  await expect(page.getByRole('heading', { name: 'How it works.', exact: true })).toBeVisible()
})

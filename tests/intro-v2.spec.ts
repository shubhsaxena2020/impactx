import { test, expect } from './test'
import { runExample } from '../src/intro/demo'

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

test('bridge story holds the bridge still, moves only the camera and reverses exactly', async ({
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
  await seek(0)
  const assembled = (await inspect()).bridge.parts
  await seek(0.2)
  const first = await inspect()
  await seek(0.56)
  const third = await inspect()
  for (const scene of [first, third]) {
    expect(scene.bridge.spread).toBe(0)
    expect(scene.bridge.parts).toEqual(assembled)
  }
  expect(third.bridge.chapter).toBe(2)
  const moved = Math.hypot(...first.camera.map((v: number, i: number) => v - third.camera[i]))
  expect(moved).toBeGreaterThan(100)
  await seek(0.999)
  const beforeExit = await page.evaluate(() => (window as any).__ocean.project('pylons'))
  await seek(1)
  const afterExit = await page.evaluate(() => (window as any).__ocean.project('pylons'))
  expect(Math.hypot(beforeExit.x - afterExit.x, beforeExit.y - afterExit.y)).toBeLessThan(5)
  await seek(0.56)
  expect((await inspect()).bridge).toEqual(third.bridge)
  const scene = await inspect()
  expect(scene.volunteers).toHaveLength(14)
  expect(scene.waterSegments).toBe(720)
  expect(scene.traffic).toBeGreaterThan(100)
  expect(scene.bridge.parts).toHaveLength(15)
  await expect(page.locator('canvas.ix-canvas')).toHaveCount(1)
})

test('five truthful console tabs, role tracks and real links work', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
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
    await expect(page.locator('#role-track .ix-arrow-link')).toBeVisible()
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

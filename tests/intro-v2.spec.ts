import { test, expect } from './test'
import { demoCounts, runExample } from '../src/intro/demo'

test('kit scrubs all five modules in both directions in one WebGL context', async ({ page }) => {
  await page.goto('/')
  await page.waitForFunction(() => !!(window as any).__ocean)
  const stops = await page.locator('.ix-chapter').evaluateAll((chapters) =>
    chapters.map((chapter) => {
      const rect = chapter.getBoundingClientRect()
      return scrollY + rect.top + rect.height / 2 - innerHeight / 2
    }),
  )
  const inspect = () => page.evaluate(() => (window as any).__ocean.inspect())
  for (const chapter of [0, 1, 2, 3, 4, 3, 2, 1, 0]) {
    await page.evaluate((y) => scrollTo(0, y), stops[chapter])
    await expect.poll(async () => (await inspect()).kit.module).toBe(chapter)
    expect((await inspect()).kit.spread).toBeLessThan(0.002)
  }
  const midway = (stops[0] + stops[1]) / 2
  await page.evaluate((y) => scrollTo(0, y), midway)
  await expect.poll(async () => (await inspect()).kit.spread).toBeGreaterThan(0.99)
  const forward = (await inspect()).kit
  await page.evaluate((y) => scrollTo(0, y), stops[4])
  await expect.poll(async () => (await inspect()).kit.module).toBe(4)
  await page.evaluate((y) => scrollTo(0, y), midway)
  await expect.poll(async () => (await inspect()).kit.progress).toBeCloseTo(forward.progress, 4)
  expect((await inspect()).kit).toEqual(forward)
  expect((await inspect()).volunteers).toHaveLength(14)
  expect((await inspect()).waterSegments).toBe(600)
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
  await expect(page.locator('.ix-chapter')).toHaveCount(5)
  await expect(page.getByRole('heading', { name: 'How it works.', exact: true })).toBeVisible()
})

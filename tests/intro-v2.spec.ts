import { test, expect } from './test'
import { demoCounts, runExample } from '../src/intro/demo'

test('bridge dissection reverses exactly in one context and keeps the reference scene', async ({
  page,
}) => {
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
  }
  await seek(0.5)
  await expect.poll(async () => (await inspect()).bridge.spread).toBe(1)
  const forward = (await inspect()).bridge
  await seek(1)
  await expect.poll(async () => (await inspect()).bridge.spread).toBe(0)
  await seek(0.5)
  expect((await inspect()).bridge).toEqual(forward)
  await seek(0)
  await expect.poll(async () => (await inspect()).bridge.spread).toBe(0)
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

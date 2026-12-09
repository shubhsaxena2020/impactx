import { test, expect } from './test'
import type { Page } from '@playwright/test'

const SHOTS = process.env.IX_SHOTS

/** Diagnostic screenshots (IX_SHOTS only); software WebGL can make them slow, so never fail on them. */
async function shot(page: Page, path: string) {
  await page.screenshot({ path, timeout: 45_000 }).catch(() => {})
}

async function seekBridge(page: Page, t: number) {
  const y = await page.locator('#bridge-story').evaluate((element, t) => {
    return scrollY + element.getBoundingClientRect().top - 76 + innerHeight * 5 * t
  }, t)
  await page.evaluate((y) => scrollTo(0, y), y)
  await expect
    .poll(
      async () => (await page.evaluate(() => (window as any).__ocean.inspect())).bridge.progress,
    )
    .toBeCloseTo(t, 1)
  await page.waitForTimeout(250)
}

for (const size of [
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
]) {
  test(`bridge left column highlights per chapter and fits at ${size.width}x${size.height}`, async ({
    page,
  }) => {
    test.setTimeout(300_000)
    await page.setViewportSize(size)
    await page.goto('/')
    await page.waitForFunction(() => !!(window as any).__ocean)
    // The 3D callout labels are gone.
    expect(await page.locator('.ix-bridge-label, [data-bridge-anchor]').count()).toBe(0)
    const chapters: [number, number][] = [
      [0.1, 0],
      [0.38, 1],
      [0.56, 2],
      [0.74, 3],
    ]
    const expected = [
      ['pylons', 'cables'],
      ['hangers', 'road'],
      ['girders', 'piers'],
      ['lamps', 'rail'],
    ]
    for (const [t, chapter] of chapters) {
      await seekBridge(page, t)
      const current = await page
        .locator('.ix-bridge-mappings article[data-current="true"]')
        .evaluateAll((els) => els.map((el) => el.getAttribute('data-bridge-item')))
      expect(current).toEqual(expected[chapter])
      const off = page.locator('.ix-bridge-mappings article[data-state="off"]')
      await expect(off).toHaveCount(6)
      await expect
        .poll(async () => Number(await off.first().evaluate((el) => getComputedStyle(el).opacity)))
        .toBeLessThan(0.6)
      // The whole left column sits inside the pinned viewport.
      const box = await page.locator('.ix-bridge-content').evaluate((el) => {
        const head = el.querySelector('.ix-bridge-heading')!.getBoundingClientRect()
        const list = el.querySelector('.ix-bridge-narrative')!.getBoundingClientRect()
        return { top: head.top, bottom: list.bottom, vh: innerHeight }
      })
      expect(box.top).toBeGreaterThanOrEqual(70)
      expect(box.bottom).toBeLessThanOrEqual(box.vh)
      if (SHOTS) await shot(page, `${SHOTS}/bridge-${size.width}-c${chapter}.png`)
    }
    await seekBridge(page, 0.95)
    const bottom = await page
      .locator('.ix-bridge-narrative')
      .evaluate((el) => el.getBoundingClientRect().bottom)
    expect(bottom).toBeLessThanOrEqual(size.height)
    if (SHOTS) await shot(page, `${SHOTS}/bridge-${size.width}-c4.png`)
  })
}

test('bridge left column on a phone', async ({ page }) => {
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  await page.waitForFunction(() => !!(window as any).__ocean)
  for (const [t, name] of [
    [0.1, 'c0'],
    [0.56, 'c2'],
    [0.95, 'c4'],
  ] as const) {
    await seekBridge(page, t)
    const bottom = await page
      .locator('.ix-bridge-narrative')
      .evaluate((el) => el.getBoundingClientRect().bottom)
    expect(bottom).toBeLessThanOrEqual(812)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    if (SHOTS) await shot(page, `${SHOTS}/bridge-375-${name}.png`)
  }
})

test('agent workbench has no inner scroll container and tabs still work', async ({ page }) => {
  test.setTimeout(300_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page.locator('#agents').scrollIntoViewIfNeeded()
  const workbench = page.locator('.ix-console')
  await expect(workbench).toBeVisible()
  for (const name of ['Project', 'Team', 'Match', 'Help', 'Impact']) {
    await page.getByRole('tab', { name, exact: true }).click()
    await expect(page.locator('#agent-output')).toContainText('check_safety')
    const scrollers = await workbench.evaluate((root) =>
      [root, ...root.querySelectorAll<HTMLElement>('*')]
        .filter((el) => {
          const o = getComputedStyle(el).overflowY
          return (o === 'auto' || o === 'scroll') && el.scrollHeight > el.clientHeight + 1
        })
        .map((el) => el.className),
    )
    expect(scrollers).toEqual([])
    const { sh, ch, oy } = await workbench.evaluate((el) => ({
      sh: el.scrollHeight,
      ch: el.clientHeight,
      oy: getComputedStyle(el).overflowY,
    }))
    expect(sh).toBe(ch)
    expect(['auto', 'scroll']).not.toContain(oy)
  }
  if (SHOTS) {
    await workbench.scrollIntoViewIfNeeded()
    await page.waitForTimeout(1200)
    await shot(page, `${SHOTS}/agents-1440.png`)
  }
})

test('FAQ cards are spaced and open smoothly', async ({ page }) => {
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page.locator('#faq').scrollIntoViewIfNeeded()
  const items = page.locator('.ix-faq-list details')
  await expect(items).toHaveCount(6)
  await page.waitForTimeout(1500)
  const gaps = await items.evaluateAll((els) =>
    els
      .slice(1)
      .map((el, i) => el.getBoundingClientRect().top - els[i].getBoundingClientRect().bottom),
  )
  for (const gap of gaps) expect(gap).toBeGreaterThanOrEqual(12)
  const pad = await items
    .first()
    .locator('summary')
    .evaluate((el) => parseFloat(getComputedStyle(el).paddingLeft))
  expect(pad).toBeGreaterThanOrEqual(20)
  const before = await items.first().evaluate((el) => el.getBoundingClientRect().height)
  await items.first().locator('summary').click()
  await page.waitForTimeout(800)
  const after = await items.first().evaluate((el) => el.getBoundingClientRect().height)
  expect(after).toBeGreaterThan(before)
  if (SHOTS) {
    await shot(page, `${SHOTS}/faq-1440.png`)
    await page.setViewportSize({ width: 375, height: 812 })
    await page.locator('#faq').scrollIntoViewIfNeeded()
    await page.waitForTimeout(800)
    await shot(page, `${SHOTS}/faq-375.png`)
  }
})

test('smooth scrolling is on for the intro only and anchors still land on their sections', async ({
  page,
}) => {
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await expect(page.locator('html')).toHaveClass(/lenis/)
  await expect(page.locator('.ix-console')).toBeAttached() // lazy section settled before measuring
  for (const [name, id] of [
    ['Projects', 'projects'],
    ['Agents at work', 'agents'],
    ['How it works', 'how-it-works'],
    ['The idea', 'bridge-story'],
  ] as const) {
    await page.locator('.ix-nav').getByRole('link', { name, exact: true }).click()
    await expect
      .poll(
        () =>
          page.evaluate(
            (id) => Math.round(document.getElementById(id)!.getBoundingClientRect().top),
            id,
          ),
        { timeout: 25_000 },
      )
      .toBeLessThanOrEqual(80)
  }
  await page.goto('/login')
  await expect(page.locator('html')).not.toHaveClass(/lenis/)
})

test('reduced motion turns smooth scrolling off', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('html')).not.toHaveClass(/lenis/)
})

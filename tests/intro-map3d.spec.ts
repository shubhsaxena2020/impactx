import type { Page } from '@playwright/test'
import { test, expect } from './test'

declare global {
  interface Window {
    __upMap?: {
      inspect: () => {
        selected: string
        hovered: string
        pins: number
        districts: number
        ready: boolean
        selectedLift: number
      }
      screenOf: (name: string) => { x: number; y: number } | null
    }
  }
}

// The intro page is scroll-driven and re-measures its layout while it loads, so keep nudging the
// map into view until it holds still.
async function scrollToMap(page: Page) {
  await page.goto('/')
  await page.locator('#projects').waitFor({ state: 'attached', timeout: 30000 })
  for (let i = 0; i < 6; i++) {
    await page.evaluate(() => {
      const el = document.querySelector('#projects')!
      scrollTo(0, scrollY + el.getBoundingClientRect().top - 60)
    })
    await page.waitForTimeout(350)
  }
}
const inspect = (page: Page) => page.evaluate(() => window.__upMap!.inspect())

test.describe('3D Uttar Pradesh map', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
  })

  test('renders a non-blank canvas without a surrounding card and without console errors', async ({
    page,
  }) => {
    const errors: string[] = []
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    page.on('pageerror', (e) => errors.push(e.message))
    await scrollToMap(page)
    await expect.poll(async () => (await inspect(page).catch(() => null))?.ready).toBe(true)
    const info = await inspect(page)
    expect(info.districts).toBe(75)
    expect(info.pins).toBeGreaterThan(5)

    const canvas = page.locator('.ix-map3d-gl')
    await expect(canvas).toBeVisible()
    await expect(page.locator('.ix-map3d-canvas')).toHaveAttribute('role', 'img')
    await expect(page.locator('.ix-map3d-canvas')).toHaveAttribute('aria-label', /3D map of Uttar Pradesh/)
    // no card: the map wrapper has no background or border
    const box = await page.locator('.ix-map-free').evaluate((el) => {
      const s = getComputedStyle(el)
      return { bg: s.backgroundColor, border: s.borderTopWidth }
    })
    expect(box.bg).toBe('rgba(0, 0, 0, 0)')
    expect(box.border).toBe('0px')

    const png = (await canvas.screenshot()).toString('base64')
    const blue = await page.evaluate(async (b64) => {
      const img = new Image()
      img.src = `data:image/png;base64,${b64}`
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const ctx = c.getContext('2d')!
      ctx.drawImage(img, 0, 0)
      let n = 0
      for (let y = 0; y < c.height; y += 8)
        for (let x = 0; x < c.width; x += 8) {
          const [r, g, bl] = ctx.getImageData(x, y, 1, 1).data
          if (bl > r + 40 && bl > 90 && g < bl) n++
        }
      return n
    }, png)
    expect(blue).toBeGreaterThan(80)
    expect(errors.filter((e) => !/GL Driver|favicon|Failed to load resource/.test(e))).toEqual([])
  })

  test('the district select drives the 3D highlight and the project card', async ({ page }) => {
    await scrollToMap(page)
    await expect.poll(async () => (await inspect(page).catch(() => null))?.ready).toBe(true)
    await page.locator('.ix-district-select select').selectOption('Varanasi')
    await expect(page.locator('.ix-project-list-head')).toContainText('Varanasi')
    await expect.poll(async () => (await inspect(page)).selected).toBe('Varanasi')
    await expect.poll(async () => (await inspect(page)).selectedLift).toBeGreaterThan(0.15)
    await expect(page.locator('.ix-map3d-sel')).toContainText('Varanasi')
    await expect(page.locator('.ix-map3d-sel')).toContainText(/\d+ projects?/)
    // a district with no seeded project still highlights and says so
    await page.locator('.ix-district-select select').selectOption('Saharanpur')
    await expect(page.locator('.ix-project-list')).toContainText('No seeded project in Saharanpur')
    await expect.poll(async () => (await inspect(page)).selected).toBe('Saharanpur')
    await expect(page.locator('.ix-map3d-sel')).toContainText('No project yet')
  })

  test('clicking a district on the canvas selects it and updates the card', async ({ page }) => {
    await scrollToMap(page)
    await expect.poll(async () => (await inspect(page).catch(() => null))?.ready).toBe(true)
    // let the select settle on a different district first
    await page.locator('.ix-district-select select').selectOption('Barabanki')
    await expect.poll(async () => (await inspect(page)).selected).toBe('Barabanki')
    const pos = await page.evaluate(() => window.__upMap!.screenOf('Agra'))
    expect(pos).not.toBeNull()
    await page.mouse.move(pos!.x, pos!.y)
    await expect.poll(async () => (await inspect(page)).hovered).toBe('Agra')
    await expect(page.locator('.ix-map3d-hover')).toContainText('Agra')
    await page.mouse.click(pos!.x, pos!.y)
    await expect.poll(async () => (await inspect(page)).selected).toBe('Agra')
    await expect(page.locator('.ix-project-list-head')).toContainText('Agra')
    await expect(page.locator('.ix-district-select select')).toHaveValue('Agra')
  })

  test('falls back to the 2D SVG map when WebGL is unavailable', async ({ page }) => {
    await page.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (type: string, ...rest: unknown[]) {
        if (/webgl/i.test(type)) return null
        return (orig as (...a: unknown[]) => unknown).call(this, type, ...rest)
      } as typeof orig
    })
    await page.goto('/')
    await expect(page.locator('.ix-district')).toHaveCount(75)
    await expect(page.locator('.ix-map3d-gl')).toHaveCount(0)
    await page.locator('.ix-district-select select').selectOption('Saharanpur')
    await expect(page.locator('.ix-project-list')).toContainText('No seeded project in Saharanpur')
    await page.getByRole('button', { name: 'Show projects in Varanasi' }).focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('.ix-project-list-head')).toContainText('Varanasi')
  })
})

test('stays usable at phone width with the map above the card', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await scrollToMap(page)
  await expect.poll(async () => (await inspect(page).catch(() => null))?.ready).toBe(true)
  const [map, card] = await Promise.all([
    page.locator('.ix-map3d').boundingBox(),
    page.locator('.ix-project-list').boundingBox(),
  ])
  expect(map!.y + map!.height).toBeLessThanOrEqual(card!.y + 1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

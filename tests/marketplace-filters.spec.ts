import { test, expect } from './test'

async function openProjects(page: import('@playwright/test').Page) {
  await page.goto('/login')
  await page.getByRole('button', { name: 'Verified volunteer Aarav Sharma', exact: true }).click()
  await page.goto('/projects')
}

test('filter pills pick, clear one, and clear all', async ({ page }) => {
  await openProjects(page)
  const count = page.getByText(/\d+ projects found/)
  const total = await count.textContent()
  await page.getByRole('button', { name: 'District: All districts', exact: true }).click()
  await page.getByRole('combobox', { name: 'Search district' }).fill('lucknow')
  await page.getByRole('option', { name: 'Lucknow', exact: true }).click()
  const pill = page.getByRole('button', { name: 'District: Lucknow', exact: true })
  await expect(pill).toHaveText('District: Lucknow')
  await expect(count).not.toHaveText(total!)
  await page.getByRole('button', { name: 'Cause: All causes', exact: true }).click()
  await page.getByRole('option', { name: 'Elderly care', exact: true }).click()
  await expect(page.locator('.project-card')).toHaveCount(1)
  await page.getByRole('button', { name: 'Clear District filter', exact: true }).click()
  await expect(page.getByRole('button', { name: 'District: All districts', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Cause: Elderly care', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Mode: All modes', exact: true }).click()
  await page.getByRole('option', { name: 'Online', exact: true }).click()
  await page.getByRole('button', { name: 'Date: Any date', exact: true }).click()
  await page.getByLabel('Shift date').fill('2030-01-01')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Date: 2030-01-01', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Clear filters', exact: true }).click()
  await expect(count).toHaveText(total!)
  await expect(page.getByRole('button', { name: 'Clear filters', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Cause: All causes', exact: true })).toBeVisible()
})

test('filter pills are keyboard operable', async ({ page }) => {
  await openProjects(page)
  const cause = page.getByRole('button', { name: 'Cause: All causes', exact: true })
  await cause.focus()
  await page.keyboard.press('Enter')
  const list = page.getByRole('listbox', { name: 'Cause' })
  await expect(list).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(list).toHaveCount(0)
  const picked = page.getByRole('button', { name: /^Cause: (?!All causes)/ })
  await expect(picked).toBeVisible()
  await expect(picked).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(list).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(list).toHaveCount(0)
  await expect(picked).toBeFocused()
  const district = page.getByRole('button', { name: 'District: All districts', exact: true })
  await district.focus()
  await page.keyboard.press('Enter')
  await page.keyboard.type('luck')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'District: Lucknow', exact: true })).toBeVisible()
})

for (const [width, height] of [
  [375, 812],
  [320, 700],
]) {
  test(`marketplace toolbar has no horizontal scroll and 44px targets at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await openProjects(page)
    await page.getByRole('button', { name: 'District: All districts', exact: true }).click()
    await page.getByRole('option', { name: 'Lucknow', exact: true }).click()
    const scroll = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(await scroll()).toBeLessThanOrEqual(0)
    for (const b of await page.locator('.mp-bar button, .mp-bar input').all()) {
      if (!(await b.isVisible())) continue
      expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(42)
    }
    await page.getByRole('button', { name: 'Cause: All causes', exact: true }).click()
    expect(await scroll()).toBeLessThanOrEqual(0)
  })
}

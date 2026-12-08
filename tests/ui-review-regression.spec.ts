import { test, expect } from './test'
import AxeBuilder from '@axe-core/playwright'
import { reviewCapture } from './ui-review-capture'

async function seriousIssues(page: import('@playwright/test').Page) {
  const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
  return audit.violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? ''))
    .map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target) }))
}

for (const width of [1440, 375]) {
  test(`active success notifications are readable and clear navigation at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 375 ? 812 : 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/signup/volunteer')
    await page.getByLabel('First name').fill('Review')
    await page.getByLabel('Last name').fill('Volunteer')
    await page.getByLabel('Email', { exact: true }).fill('review@example.com')
    await page.getByLabel('Password', { exact: true }).fill('longenough1')
    await page.getByLabel('District').selectOption('Lucknow')
    await page.getByLabel(/agree to the SevaSetu terms/).check()
    await page.getByRole('button', { name: 'Create my account' }).click()
    const toast = page.locator('[data-sonner-toast][data-type="success"]')
    await expect(toast).toBeVisible()
    await expect(toast).toHaveCSS('color', 'rgb(0, 107, 45)')
    await reviewCapture(page, `success-toast-onboarding-${width}`, false)
    expect(await seriousIssues(page)).toEqual([])
    await page.goto('/login')
    await page.getByRole('button', { name: 'Verified volunteer Aarav Sharma', exact: true }).click()
    await page.getByRole('button', { name: /Save Safer UPI/ }).first().click()
    await expect(toast).toBeVisible()
    await expect(toast).toHaveCSS('color', 'rgb(0, 107, 45)')
    if (width === 375) {
      const bottom = await toast.evaluate((el) => el.getBoundingClientRect().bottom)
      const navTop = await page.locator('.sv-tabbar').evaluate((el) => el.getBoundingClientRect().top)
      expect(bottom).toBeLessThanOrEqual(navTop)
    }
    await reviewCapture(page, `success-toast-shell-${width}`, false)
    expect(await seriousIssues(page)).toEqual([])
  })
}

test('marketplace search combines words across project fields', async ({ page }) => {
  await page.goto('/projects')
  const search = page.getByRole('searchbox', { name: 'Search', exact: true })
  await search.fill('  Lucknow   digital  ')
  await expect(page.getByRole('link', { name: 'Women’s digital confidence desk', exact: true })).toBeVisible()
  await search.fill('no-such-project')
  await expect(page.getByText(/Try fewer search words/)).toBeVisible()
  await page.getByRole('button', { name: 'Clear filters', exact: true }).click()
  await expect(search).toBeEmpty()
  await expect(page.getByRole('link', { name: 'Women’s digital confidence desk', exact: true })).toBeVisible()
})

test('mobile volunteering dialog keeps actions visible while the fields scroll', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/signup/volunteer')
  await page.getByLabel('First name').fill('Review')
  await page.getByLabel('Last name').fill('Volunteer')
  await page.getByLabel('Email', { exact: true }).fill('review@example.com')
  await page.getByLabel('Password', { exact: true }).fill('longenough1')
  await page.getByLabel('District').selectOption('Lucknow')
  await page.getByLabel(/agree to the SevaSetu terms/).check()
  await page.getByRole('button', { name: 'Create my account' }).click()
  await expect(page).toHaveURL(/create-profile\/start/)
  await page.goto('/create-profile/experience')
  await page.getByRole('button', { name: 'Add volunteering', exact: true }).click()
  const save = page.getByRole('button', { name: 'Save', exact: true })
  await reviewCapture(page, 'dialog-actions-mobile', false)
  expect(await save.evaluate((el) => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(812)
  await save.click()
  await expect(page.getByText('Enter your role.')).toBeVisible()
  expect(await save.evaluate((el) => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(812)
  await page.getByLabel('Your role', { exact: true }).fill('Weekend tutor')
  await page.getByLabel('What did you do?').fill('Helped children practise reading.')
  expect(await save.evaluate((el) => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(812)
  await reviewCapture(page, 'dialog-validation-mobile', false)
  expect(await seriousIssues(page)).toEqual([])
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Add volunteering', exact: true })).toBeFocused()
  await page.goto('/create-profile/education')
  await page.getByRole('button', { name: 'Add education', exact: true }).click()
  await save.click()
  await expect(page.getByLabel('School or college')).toHaveAttribute('aria-invalid', 'true')
  expect(await save.evaluate((el) => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(812)
  await reviewCapture(page, 'education-validation-mobile', false)
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Add education', exact: true })).toBeFocused()
})

for (const width of [1440, 375]) {
test(`account menu and modal sheets have usable focus and pass axe at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: width === 375 ? 812 : 900 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/login')
  await page.getByRole('button', { name: 'Verified volunteer Aarav Sharma', exact: true }).click()
  const account = page.getByRole('button', { name: 'Account menu for Aarav Sharma', exact: true }).filter({ visible: true })
  await account.click()
  await reviewCapture(page, `account-menu-${width}`, false)
  expect(await seriousIssues(page)).toEqual([])
  await page.keyboard.press('Escape')
  await expect(account).toBeFocused()
  const saathi = page.getByRole('navigation', { name: 'Main' }).filter({ visible: true })
    .getByRole('button', { name: 'Saathi', exact: true })
  await saathi.click()
  await expect(page.getByRole('dialog', { name: 'Saathi', exact: true })).toBeVisible()
  await reviewCapture(page, `modal-focus-${width}`, false)
  expect(await page.locator('#main').evaluate((el) => !!el.closest('[inert]'))).toBe(true)
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Tab')
    expect(await page.getByRole('dialog').evaluate((el) => el.contains(document.activeElement))).toBe(true)
  }
  expect(await seriousIssues(page)).toEqual([])
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(saathi).toBeFocused()
})
}

test('every home banner keeps readable headings on its dark surface', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/login')
  await page.getByRole('button', { name: 'Verified volunteer Aarav Sharma', exact: true }).click()
  for (let slide = 1; slide <= 3; slide++) {
    await page.getByRole('button', { name: new RegExp(`^Show slide ${slide}:`) }).click()
    await expect(page.locator('.sv-slide[data-active="true"] h2')).toHaveCSS('color', 'rgb(255, 255, 255)')
  }
  expect(await seriousIssues(page)).toEqual([])
})

test('mobile profile notice leaves room for readable copy and actions', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/login')
  await page.getByRole('button', { name: 'Verified volunteer Aarav Sharma', exact: true }).click()
  const notice = page.locator('.sv-banner').first()
  expect(await notice.locator('p').evaluate((el) => el.getBoundingClientRect().width)).toBeGreaterThan(230)
  await expect(notice.getByRole('link', { name: 'Complete profile', exact: true })).toBeVisible()
  await expect(notice.getByRole('button', { name: 'Dismiss notice' })).toBeVisible()
  await reviewCapture(page, 'home-notice-mobile', false)
})

test('mobile bio example can expand without making every volunteer scroll through it', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/login')
  await page.getByRole('button', { name: 'New volunteer', exact: true }).click()
  await page.goto('/create-profile/bio')
  const example = page.getByRole('complementary', { name: 'Example volunteer profile' })
  const toggle = example.getByRole('button', { name: 'See an example bio', exact: true })
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  expect(await example.evaluate((el) => el.getBoundingClientRect().height)).toBeLessThan(110)
  await reviewCapture(page, 'bio-example-collapsed-mobile')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await expect(example.getByText('Meera K.', { exact: true })).toBeVisible()
  await reviewCapture(page, 'bio-example-expanded-mobile')
})

test('phone login exposes demo accounts immediately and preserves the next destination', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/login?next=%2Fvolunteer%2Fcertificates')
  const jump = page.getByRole('link', { name: 'Explore a demo account — no sign-up needed' })
  await expect(jump).toBeInViewport()
  await jump.click()
  await expect(page.locator('#demo-accounts')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Verified volunteer Aarav Sharma', exact: true })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/volunteer\/certificates$/)
})

test('closing Saathi after an offline result exposes the rest of the shell', async ({ page }) => {
  page.setDefaultTimeout(15000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/login')
  await page.getByRole('button', { name: 'Verified volunteer Aarav Sharma', exact: true }).click()
  await page.getByRole('button', { name: 'Saathi', exact: true }).filter({ visible: true }).click()
  await page.route('**/api/agent', (route) => route.fulfill({ status: 503, json: { error: 'llm_unavailable' } }))
  await page.getByRole('textbox', { name: 'Message your assistant' }).fill('Digital literacy in Lucknow, Hindi on Sundays')
  await page.getByRole('button', { name: 'Send message', exact: true }).click()
  await expect(page.getByText('Offline demo agent (AI unavailable)', { exact: true })).toBeVisible()
  expect(await seriousIssues(page)).toEqual([])
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Saathi', exact: true }).filter({ visible: true })).toBeFocused()
  await page.getByRole('button', { name: /Notifications/ }).filter({ visible: true }).click()
  await expect(page.getByRole('dialog', { name: 'Notifications', exact: true })).toBeVisible()
})

test('public mobile header keeps brand and navigation separated', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const [path, name] of [
    ['/projects', 'public-projects-mobile'],
    ['/missing', 'not-found-mobile'],
    ['/verify/no-such-id', 'certificate-not-found-mobile'],
    ['/projects/no-such-project', 'project-not-found-mobile'],
    ['/projects?q=no-such-project', 'marketplace-search-empty-mobile'],
  ]) {
    await page.goto(path)
    const header = page.getByRole('banner')
    const brand = await header.getByRole('img').boundingBox()
    const projects = header.getByRole('link', { name: 'Projects', exact: true })
    const projectBox = await projects.boundingBox()
    expect(projectBox!.x - brand!.x - brand!.width).toBeGreaterThanOrEqual(12)
    expect(projectBox!.height).toBeGreaterThanOrEqual(44)
    const lines = await header.getByRole('link', { name: 'Log in', exact: true }).evaluate((el) => {
      const range = document.createRange()
      range.selectNodeContents(el)
      return range.getClientRects().length
    })
    expect(lines).toBe(1)
    await reviewCapture(page, name)
  }
})

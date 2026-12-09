import { test, expect } from './test'
import AxeBuilder from '@axe-core/playwright'
const paths = [
  '/',
  '/start',
  '/login',
  '/projects',
  '/projects/project-3',
  '/verify/SS-DEMO-2026',
  '/missing',
]
const accountRoutes = [
  [
    'Organisation admin Ritika Sharma',
    ['/org/post', '/org/dashboard', '/org/team/project-2', '/org/project/project-2'],
  ],
  [
    'Verified volunteer Aarav Sharma',
    ['/volunteer/match', '/volunteer/onboarding', '/volunteer/dashboard', '/check-in/project-3'],
  ],
  ['Community member Meena Devi', ['/help']],
] as const
test('375px routes have no overflow, runtime errors, external requests or course copy', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(180000)
  await page.setViewportSize({ width: 375, height: 812 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const errors: string[] = [],
    external: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url()) && !r.url().startsWith(baseURL + '/')) external.push(r.url())
  })
  async function check(path: string) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      path,
    ).toBe(true)
    await expect(page.locator('body')).not.toContainText(
      /learning journal|book a session|video.call|find your guide|learner|tutoring marketplace/i,
    )
  }
  for (const path of paths) await check(path)
  for (const [name, routes] of accountRoutes) {
    await page.goto('/login')
    await page.getByRole('button', { name, exact: true }).click()
    for (const path of routes) await check(path)
  }
  expect(errors).toEqual([])
  expect(external).toEqual([])
  await page.goto('/')
  await page.screenshot({ path: 'docs/screenshots/round3-landing-375.png', fullPage: true })
})
test('public and all role pages pass axe WCAG AA', async ({ page }) => {
  test.setTimeout(240000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  async function check(path: string) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze()
    expect(
      result.violations.map((v) => ({
        id: v.id,
        nodes: v.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })),
      })),
      path,
    ).toEqual([])
  }
  for (const p of paths.slice(0, -1)) await check(p)
  for (const [name, routes] of accountRoutes) {
    await page.goto('/login')
    await page.getByRole('button', { name, exact: true }).click()
    for (const p of routes) await check(p)
  }
})
test('desktop visual evidence and role guards', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.screenshot({ path: 'docs/screenshots/round3-landing-desktop.png', fullPage: true })
  await page.goto('/org/post')
  await expect(page).toHaveURL(/login/)
  await page.getByRole('button', { name: 'Verified volunteer Aarav Sharma', exact: true }).click()
  await page.goto('/org/post')
  // A signed-in volunteer lands on their own home, told why, not on the login page.
  await expect(page).toHaveURL(/\/volunteer\/dashboard/)
  await expect(page.getByText('You are signed in as a volunteer.')).toBeVisible()
  await page.goto('/verify/no-such-id')
  await expect(page.getByRole('heading', { name: 'Certificate not found' })).toBeVisible()
})

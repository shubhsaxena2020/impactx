import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
test('all routes render at 375px with no page errors, overflow or external runtime requests', async ({
  page,
}) => {
  test.setTimeout(180000)
  await page.setViewportSize({ width: 375, height: 812 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const errors: string[] = []
  const external: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url()) && !r.url().startsWith('http://127.0.0.1:5173'))
      external.push(r.url())
  })
  for (const path of [
    '/',
    '/login',
    '/guides',
    '/guides/guide-1',
    '/verify/IX-DEMO-2026',
    '/unknown',
  ]) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      path,
    ).toBe(true)
  }
  for (const [name, paths] of [
    [
      'Learner Sneha Kapoor',
      [
        '/learn/start',
        '/learn/match',
        '/learn/results',
        '/results/session-demo',
        '/session/session-demo',
        '/settings',
      ],
    ],
    ['Verified guide Aarav Sharma', ['/guide/dashboard', '/guide/listing', '/guide/onboarding']],
    [
      'Organization admin Ritika Sharma',
      ['/org/start', '/org/people', '/org/match', '/org/groups', '/org/dashboard'],
    ],
  ] as const) {
    await page.goto('/login')
    await page.getByRole('button', { name, exact: true }).click()
    await expect(page).not.toHaveURL(/login/)
    for (const path of paths) {
      await page.goto(path)
      await expect(
        page
          .getByRole('heading', { level: 1 })
          .or(page.getByRole('heading', { name: 'A good conversation, complete.' })),
      ).toBeVisible()
      await expect(page.getByRole('alert')).toHaveCount(0)
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        path,
      ).toBe(true)
    }
  }
  expect(errors).toEqual([])
  expect(external).toEqual([])
})
test('public and learner pages meet automated WCAG AA checks in both themes', async ({ page }) => {
  test.setTimeout(180000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const path of ['/', '/login', '/guides', '/guides/guide-1', '/verify/IX-DEMO-2026']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    if (path === '/guides') await expect(page.locator('.guide-card')).toHaveCount(40)
    if (path.startsWith('/guides/'))
      await expect(page.getByRole('button', { name: 'Call now' })).toBeVisible()
    if (path.startsWith('/verify/')) await expect(page.locator('#certificate')).toBeVisible()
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
  await page.goto('/login')
  await page.getByRole('button', { name: 'Learner Sneha Kapoor', exact: true }).click()
  await expect(page).not.toHaveURL(/login/)
  for (const theme of ['After hours', 'Daylight']) {
    await page.goto('/settings')
    await page.getByRole('button', { name: new RegExp(theme) }).click()
    await expect(page.getByRole('button', { name: new RegExp(theme) })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    for (const path of [
      '/learn/start',
      '/learn/match',
      '/learn/results',
      '/results/session-demo',
    ]) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      if (path === '/learn/match') await expect(page.locator('.match-wrapper')).toHaveCount(40)
      if (path.startsWith('/results/')) await expect(page.locator('#certificate')).toBeVisible()
      const result = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze()
      expect(
        result.violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })),
        })),
        `${path} ${theme}`,
      ).toEqual([])
    }
  }
})

import { test, expect } from './test'
import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'

async function login(page: Page, name: string) {
  await page.goto('/login')
  await page.getByRole('button', { name, exact: true }).click()
  await expect(page).not.toHaveURL(/login/)
}
const rail = (page: Page) => page.getByRole('navigation', { name: 'Main' }).first()

test('volunteer rail navigation', async ({ page }) => {
  await login(page, 'Verified volunteer Aarav Sharma')
  await expect(page).toHaveURL(/volunteer\/dashboard/)
  const r = rail(page)
  for (const label of [
    'Search',
    'Home',
    'Messages',
    'Opportunities',
    'Commitments',
    'Certificates',
    'Saathi',
  ])
    await expect(r.getByText(label, { exact: true })).toBeVisible()
  await r.getByRole('link', { name: 'Opportunities' }).click()
  await expect(page).toHaveURL(/\/projects$/)
  await r.getByRole('link', { name: 'Commitments' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'My commitments' })).toBeVisible()
  await r.getByRole('link', { name: 'Certificates' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'My certificates' })).toBeVisible()
  await r.getByRole('button', { name: 'Saathi' }).click()
  await expect(page.getByRole('dialog', { name: 'Saathi' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Message your assistant' })).toBeVisible()
  await page.keyboard.press('Escape')
  await r.getByRole('button', { name: 'Messages' }).click()
  await expect(page.getByRole('dialog', { name: 'Messages' })).toBeVisible()
})

test('avatar menu logs out to /login', async ({ page }) => {
  await login(page, 'Verified volunteer Aarav Sharma')
  await page
    .getByRole('button', { name: /Account menu/ })
    .first()
    .click()
  await page.getByRole('menuitem', { name: 'Log out' }).click()
  await expect(page).toHaveURL(/login/)
})

test('role rails differ', async ({ page }) => {
  await login(page, 'Organisation admin Ritika Sharma')
  const r = rail(page)
  for (const label of ['Home', 'Post a project', 'Projects', 'Team', 'Saathi'])
    await expect(r.getByText(label, { exact: true })).toBeVisible()
  await expect(r.getByText('Certificates', { exact: true })).toHaveCount(0)
  await login(page, 'Community member Meena Devi')
  await page.goto('/community')
  await expect(rail(page).getByText('Ask for help', { exact: true })).toBeVisible()
  await expect(rail(page).getByText('Opportunities', { exact: true })).toHaveCount(0)
})

test('volunteer home tabs, save and invites', async ({ page }) => {
  await login(page, 'Verified volunteer Aarav Sharma')
  await expect(page.getByRole('heading', { level: 1, name: /Namaste, Aarav/ })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Best matches' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await expect(page.getByText(/% match/).first()).toBeVisible()
  const save = page.getByRole('button', { name: /^Save / }).first()
  const label = (await save.getAttribute('aria-label'))!.replace('Save ', '')
  await save.click()
  await page.getByRole('tab', { name: /Saved/ }).click()
  await expect(page.getByRole('heading', { name: label })).toBeVisible()
  await page.reload()
  await page.getByRole('tab', { name: /Saved/ }).click()
  await expect(page.getByRole('heading', { name: label })).toBeVisible()
  await page.getByRole('button', { name: `Unsave ${label}` }).click()
  await expect(page.getByRole('heading', { name: label })).toHaveCount(0)
  await page.getByRole('tab', { name: 'Most recent' }).click()
  await expect(page.getByText(/Posted/).first()).toBeVisible()
  await page.getByRole('searchbox', { name: 'Search for projects' }).fill('zzzz-nothing')
  await expect(page.getByText('No projects match that search')).toBeVisible()
  await page.getByRole('tab', { name: 'Invites' }).click()
  await expect(page.getByText('No invitations right now')).toBeVisible()
  // dismissible banner persists
  await page.getByRole('button', { name: 'Dismiss notice' }).first().click()
})

test('organisation posting to applicant to accept', async ({ page }) => {
  await login(page, 'Verified volunteer Aarav Sharma')
  await page.goto('/projects/project-3')
  await page.getByRole('button', { name: 'Apply for this shift' }).click()
  await login(page, 'Organisation admin Ritika Sharma')
  await expect(page.getByRole('link', { name: 'Post a project' }).first()).toBeVisible()
  await expect(
    page.getByRole('article', { name: 'Cyber-fraud awareness for seniors' }),
  ).toContainText('Applicants')
  await expect(page.getByText(/waiting for your reply/).first()).toBeVisible()
  await page.getByRole('button', { name: 'Accept Aarav Sharma' }).click()
  await expect(page.getByText('Volunteer confirmed')).toBeVisible()
  await login(page, 'Verified volunteer Aarav Sharma')
  await expect(page.getByRole('link', { name: 'Shift check-in' })).toBeVisible()
  await page.getByRole('link', { name: 'Commitments' }).first().click()
  await expect(page.getByText('Cyber-fraud awareness for seniors').first()).toBeVisible()
})

test('organisation can invite a suggested volunteer', async ({ page }) => {
  await login(page, 'Organisation admin Ritika Sharma')
  await page
    .getByRole('button', { name: /^Invite / })
    .first()
    .click()
  await expect(page.getByText(/Invitation sent to/)).toBeVisible()
})

test('mobile bottom navigation', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await login(page, 'Verified volunteer Aarav Sharma')
  const bar = page.getByRole('navigation', { name: 'Main' }).last()
  await expect(bar).toBeVisible()
  await bar.getByRole('link', { name: 'Opportunities' }).click()
  await expect(page).toHaveURL(/\/projects$/)
  await bar.getByRole('link', { name: 'Home' }).click()
  await expect(page).toHaveURL(/volunteer\/dashboard/)
  await bar.getByRole('button', { name: 'Saathi' }).click()
  await expect(page.getByRole('dialog', { name: 'Saathi' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('new shell pages pass axe', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const check = async (path: string) => {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
    expect(
      res.violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? '')),
      path,
    ).toEqual([])
  }
  await login(page, 'Verified volunteer Aarav Sharma')
  for (const p of ['/volunteer/dashboard', '/volunteer/commitments', '/volunteer/certificates'])
    await check(p)
  await login(page, 'Organisation admin Ritika Sharma')
  for (const p of ['/org/dashboard', '/org/projects', '/org/team']) await check(p)
  await login(page, 'Community member Meena Devi')
  await check('/community')
})

import { test, expect } from './test'
import type { Page } from '@playwright/test'
import { reviewCapture } from './ui-review-capture'

// Screenshot sweep for Track B. Run with: SHOTS=1 npx playwright test -c playwright.shell.config.ts shell-shots
test.skip(!process.env.SHOTS && !process.env.CODEX_SHOTS, 'screenshot sweep only runs on demand')
const DIR = 'docs/upwork-ui/shots/shell'
const sizes = [
  ['desktop', { width: 1440, height: 900 }],
  ['mobile', { width: 375, height: 812 }],
] as const

async function login(page: Page, name: string) {
  await page.goto('/login')
  await page.getByRole('button', { name, exact: true }).click()
}
async function snap(page: Page, name: string, size: string, full = true) {
  if (await reviewCapture(page, `${name}-${size}`, full)) return
  await page.waitForTimeout(1300)
  await page.screenshot({ path: `${DIR}/${name}-${size}.png`, fullPage: full })
}

for (const [size, viewport] of sizes) {
  test(`shots ${size}`, async ({ page }) => {
    test.setTimeout(360000)
    await page.setViewportSize(viewport)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/projects')
    await snap(page, 'public-projects', size)
    await login(page, 'Verified volunteer Aarav Sharma')
    await snap(page, 'volunteer-home', size)
    await page
      .getByRole('button', { name: 'Save Safer UPI for women’s self-help groups' })
      .first()
      .click()
      .catch(() => {})
    await page.getByRole('tab', { name: /Saved/ }).click()
    await snap(page, 'volunteer-home-saved', size)
    await page.getByRole('tab', { name: 'Most recent' }).click()
    await snap(page, 'volunteer-home-recent', size)
    await page.goto('/projects')
    await snap(page, 'marketplace', size)
    await page.goto('/projects/project-3')
    await snap(page, 'project-detail', size)
    await page.getByRole('button', { name: 'Apply for this shift' }).click()
    await page.goto('/volunteer/match')
    await snap(page, 'volunteer-match', size)
    await page.goto('/volunteer/onboarding')
    await snap(page, 'volunteer-onboarding', size)
    await page.goto('/volunteer/commitments')
    await snap(page, 'commitments', size)
    await page.goto('/volunteer/certificates')
    await snap(page, 'certificates-empty', size)
    await page.goto('/verify/SS-DEMO-2026')
    await snap(page, 'verify', size)
    await page.goto('/volunteer/dashboard')
    await page
      .getByRole('button', { name: /Saathi|Account menu/ })
      .first()
      .click()
    await page.waitForTimeout(500)
    await snap(page, 'volunteer-menu-or-saathi', size, false)
    await page.keyboard.press('Escape')

    await login(page, 'Organisation admin Ritika Sharma')
    await snap(page, 'org-home', size)
    await page.goto('/org/projects')
    await snap(page, 'org-projects', size)
    await page.goto('/org/team')
    await snap(page, 'org-team-index', size)
    await page.goto('/org/post')
    await snap(page, 'org-post', size)
    await page.goto('/org/team/project-3')
    await snap(page, 'org-team', size)
    await page.goto('/org/project/project-3')
    await snap(page, 'project-dashboard', size)

    await login(page, 'Community member Meena Devi')
    await expect(page).toHaveURL(/help/)
    await snap(page, 'community-help', size)
    await page.goto('/community')
    await snap(page, 'community-home', size)

    await login(page, 'New volunteer')
    await page.goto('/volunteer/dashboard')
    await snap(page, 'volunteer-home-new', size)
    await page.goto('/login')
    await snap(page, 'login', size)
  })
}

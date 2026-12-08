import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
async function login(page: Page, name: string | RegExp) {
  await page.goto('/login')
  await page.getByRole('button', { name }).click()
  await expect(page).not.toHaveURL(/login/)
}
test('public landing, marketplace, theme, responsive routes and accessible controls', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('You have potential')
  await expect(page.locator('.hero-art canvas')).toBeVisible()
  await page.screenshot({ path: 'docs/screenshots/landing-desktop.png', fullPage: true })
  await page.goto('/guides')
  await expect(page.locator('.guide-card')).toHaveCount(40)
  await page.getByLabel('Search guides').fill('Aarav')
  await expect(page.locator('.guide-card')).toHaveCount(1)
  await page.getByRole('link', { name: 'Aarav Sharma Python guide', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Aarav Sharma')
  await login(page, /Learner Sneha/)
  await page.goto('/settings')
  await page.getByRole('button', { name: /Daylight/ }).click()
  await expect(page.locator('html')).not.toHaveClass(/dark/)
  await page.reload()
  await expect(page.locator('html')).not.toHaveClass(/dark/)
  const a11y = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
  expect(a11y.violations).toEqual([])
  await page.getByRole('button', { name: /After hours/ }).click()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.screenshot({ path: 'docs/screenshots/landing-mobile.png', fullPage: true })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
  await page.goto('/learn/start')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.getByRole('link', { name: 'Learning journal' }).click()
  await expect(page).toHaveURL(/learn\/results/)
  await page.goto('/missing-page')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('off the beaten path')
  expect(errors).toEqual([])
})
test('new guide formalities, review, publish, pause and reload', async ({ page }) => {
  await login(page, /New guide Shubh/)
  await page.getByLabel('City', { exact: true }).fill('Kanpur')
  await page.getByLabel('Your professional headline').fill('Python and projects guide')
  await page
    .getByLabel('A little about you')
    .fill('I teach Python with patient explanations and hands-on projects.')
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByRole('button', { name: 'Python', exact: true }).click()
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByRole('button', { name: 'Sat morning', exact: true }).click()
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByLabel('ID number').fill('123456789012')
  await page.getByLabel('Identity document').setInputFiles({
    name: 'sample-id.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4 demo'),
  })
  await page.getByLabel('Credential or certificate').setInputFiles({
    name: 'credential.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4 demo'),
  })
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await expect(page.locator('.summary-list')).toContainText('9012')
  await page.getByRole('button', { name: 'Submit for verification' }).click()
  await expect(page.getByRole('heading', { name: 'Your experience. Verified.' })).toBeVisible()
  await page.getByRole('link', { name: 'Preview my listing' }).click()
  await page.getByRole('button', { name: 'Publish listing', exact: true }).click()
  await expect(page.getByText('Live in the marketplace', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('Live in the marketplace', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Pause listing' }).click()
  await expect(page.getByRole('button', { name: 'Publish listing', exact: true })).toBeVisible()
})
test('learner intake to match, comparison, guide handoff, call, summary, rating and QR verification', async ({
  page,
}) => {
  await login(page, /Learner Sneha/)
  await page.getByRole('button', { name: 'Find my people' }).click()
  await expect(page.locator('.match-wrapper')).toHaveCount(40)
  await page.locator('.compare-check input').nth(0).check()
  await page.locator('.compare-check input').nth(1).check()
  await page.getByRole('button', { name: 'Compare (2/3)' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page.locator('.comparison-card')).toHaveCount(2)
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await page
    .locator('.match-wrapper')
    .first()
    .getByRole('button', { name: 'Request', exact: true })
    .click()
  await expect(page.getByText(/Waiting for .*…/)).toBeVisible()
  await page.getByRole('button', { name: 'Open guide’s demo workspace' }).click()
  await page.getByRole('button', { name: 'Accept request' }).click()
  await expect(page).toHaveURL(/session\//)
  await page.getByRole('button', { name: 'Start session' }).click()
  await page.getByRole('button', { name: 'Mute microphone' }).click()
  await expect(page.getByRole('button', { name: 'Unmute microphone' })).toBeVisible()
  await page.getByRole('button', { name: 'Turn camera off' }).click()
  await page.getByLabel('Shared session notes').fill('Practice a function every day.')
  await page.getByRole('button', { name: 'Save shared notes' }).click()
  await expect(page.getByText('Notes saved for both participants.')).toBeVisible()
  await page.getByRole('button', { name: 'End session' }).click()
  await page
    .getByLabel('Session summary')
    .fill('We practiced Python functions and built a reusable helper.')
  await page.getByLabel('What you covered (one topic per line)').fill('Functions\nParameters')
  await page
    .getByLabel('Next steps (one per line)')
    .fill('Build an expense tracker\nPractice daily')
  await page.getByRole('button', { name: 'Finish & share results' }).click()
  await expect(page).toHaveURL(/results\//)
  const resultsUrl = page.url()
  await expect(page.getByText('Practice a function every day.')).toBeVisible()
  await expect(page.locator('#certificate svg[role="img"]')).toBeVisible()
  await page.screenshot({ path: 'docs/screenshots/session-results.png', fullPage: true })
  await login(page, /Learner Sneha/)
  await page.goto(resultsUrl)
  await page.getByRole('button', { name: '5 stars', exact: true }).click()
  await page.getByLabel('A few words (optional)').fill('Patient, practical guidance.')
  await page.getByRole('button', { name: 'Share feedback' }).click()
  await expect(page.getByText('A little thanks goes a long way.')).toBeVisible()
  await page.getByRole('link', { name: 'Verify', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Valid demo certificate' })).toBeVisible()
})
test('organization member import/edit/remove, matches, balanced groups, moves, outcomes and CSV', async ({
  page,
}) => {
  await login(page, /Organization admin Ritika/)
  await page.goto('/org/start')
  await page.getByRole('button', { name: 'Meet your people' }).click()
  await expect(page.locator('tbody tr')).toHaveCount(30)
  await page.getByRole('button', { name: 'Paste a list' }).click()
  await page
    .getByLabel('Member list')
    .fill(
      'Ira Soni,ira@example.com,Beginner,Python,Sat morning;Sun morning\nNaman Sen,naman@example.com,Advanced,Python,Sat morning',
    )
  await page.getByRole('button', { name: 'Import members' }).click()
  await expect(page.locator('tbody tr')).toHaveCount(32)
  await page.getByRole('button', { name: 'Edit Ira Soni', exact: true }).click()
  await page.getByLabel('Full name').fill('Ira Soni Updated')
  await page.getByRole('button', { name: 'Save member' }).click()
  await expect(page.getByText('Ira Soni Updated', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Remove Naman Sen', exact: true }).click()
  await page.getByRole('button', { name: 'Remove member', exact: true }).click()
  await expect(page.locator('tbody tr')).toHaveCount(31)
  await page.getByRole('link', { name: 'Find our guides' }).click()
  await expect(page.locator('.match-wrapper')).toHaveCount(40)
  for (let i = 0; i < 3; i++)
    await page.getByRole('button', { name: 'Select guide', exact: true }).first().click()
  await page.getByRole('button', { name: 'Use 3 guides' }).click()
  await page.getByRole('button', { name: 'Create groups', exact: true }).click()
  await expect(page.locator('.group-card')).toHaveCount(7)
  await expect(page.locator('.group-person')).toHaveCount(31)
  await expect(page.locator('.people-pool')).toHaveCount(0)
  await page.reload()
  await expect(page.locator('.group-card')).toHaveCount(7)
  await expect(page.locator('.group-person')).toHaveCount(31)
  await page.screenshot({ path: 'docs/screenshots/organization-groups.png', fullPage: true })
  const movedName = await page.locator('.group-person').first().locator('strong').innerText()
  await page.getByLabel(`Move ${movedName} to group`, { exact: true }).selectOption('group-2')
  await expect(page.locator('.group-person')).toHaveCount(31)
  await page
    .locator('.group-card')
    .first()
    .getByRole('button', { name: 'Schedule a session' })
    .click()
  await page.getByRole('link', { name: 'View group results' }).click()
  await page.getByRole('button', { name: 'Attendance', exact: true }).click()
  await page.getByRole('button', { name: 'Mark all present' }).click()
  await page.getByRole('button', { name: 'Save attendance' }).click()
  await page.getByRole('button', { name: 'Complete demo session' }).click()
  await expect(
    page.getByText('Demo session complete. Attendance certificates issued.'),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: 'Verify', exact: true }).first()).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export outcomes' }).click()
  expect((await download).suggestedFilename()).toBe('impactx-learning-outcomes.csv')
  await page.setViewportSize({ width: 375, height: 812 })
  await page.screenshot({ path: 'docs/screenshots/organization-mobile.png', fullPage: true })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'Your collective, moving forward.' }),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: 'Verify', exact: true }).first()).toBeVisible()
})
test('reduced motion skips 3D and unknown certificates show a useful error', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('.scene-fallback')).toBeVisible()
  await expect(page.locator('.hero-art canvas')).toHaveCount(0)
  await page.goto('/verify/not-a-certificate')
  await expect(page.getByRole('alert')).toContainText('Certificate not found')
})

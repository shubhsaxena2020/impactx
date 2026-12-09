import { test, expect } from './test'
import type { Page } from '@playwright/test'
async function login(page: Page, name: string) {
  await page.goto('/login')
  await page.getByRole('button', { name, exact: true }).click()
  await expect(page).not.toHaveURL(/login/)
}
async function send(page: Page, text: string) {
  await page.getByRole('textbox', { name: 'Message your assistant' }).fill(text)
  await page.getByRole('button', { name: 'Send message', exact: true }).click()
  await expect(page.getByText('model: fixture/model')).toBeVisible()
}
test('organisation project and team agents, invite, volunteer matching, check-in, impact and verify', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await login(page, 'Organisation admin Ritika Sharma')
  await page.goto('/org/post')
  await send(
    page,
    '2-day digital literacy camp in Barabanki on 2027-01-10, Hindi, need 3 volunteers who know UPI and a first-aider',
  )
  await expect(
    page.getByRole('heading', { name: 'AI draft, you confirm', exact: true }),
  ).toBeVisible()
  await page.getByLabel('Project title', { exact: true }).fill('SHG digital confidence camp')
  await page.getByLabel('Public venue / locality').fill('Fatehpur public community hall')
  await page.getByLabel('I reviewed the venue, roles, dates and safety decisions.').check()
  await page.getByRole('button', { name: 'Confirm and publish project' }).click()
  await expect(page).toHaveURL(/org\/team\//)
  const teamUrl = page.url()
  const projectId = teamUrl.split('/').at(-1)!
  await send(page, 'Build a balanced team per role and shift with an Awadhi speaker')
  await expect(
    page.getByRole('heading', { name: 'Team draft · review before inviting' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Confirm team and send invites' }).click()
  await expect(page.getByText('Simulated invitations sent')).toBeVisible()
  await login(page, 'Verified volunteer Aarav Sharma')
  await page.getByRole('tab', { name: /Invites/ }).click()
  await page.getByRole('button', { name: 'Accept invite', exact: true }).first().click()
  await page.goto('/volunteer/match')
  await send(
    page,
    'I am in Lucknow near Aminabad, teaching and digital literacy, Hindi, Sunday mornings, 30 km',
  )
  await expect(page.locator('.score-bars')).toHaveCount(3)
  await page.goto('/volunteer/dashboard')
  await page.getByRole('link', { name: 'Shift check-in' }).first().click()
  await page.getByRole('button', { name: 'Simulate scanning site QR' }).first().click()
  await expect(page.getByRole('button', { name: 'Checked in', exact: true })).toBeVisible()
  await login(page, 'Organisation admin Ritika Sharma')
  await page.goto(`/org/project/${projectId}`)
  await page
    .getByLabel('Organiser notes (people reached, what went well, next time)')
    .fill('40 women reached. Digital safety practice went well. Next time: more Awadhi speakers.')
  await send(page, 'Summarise attendance and impact')
  await page.getByLabel('I confirm this attendance and the service hours.').check()
  await page.getByRole('button', { name: 'Confirm hours and issue certificates' }).click()
  await expect(page.getByRole('button', { name: 'Hours already confirmed' })).toBeDisabled()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export service CSV' }).click()
  expect((await download).suggestedFilename()).toBe('sevasetu-service-impact.csv')
  await page.getByRole('link', { name: /Aarav Sharma · 3 hours · Verify/ }).click()
  await expect(page.getByRole('heading', { name: 'Certificate verified' })).toBeVisible()
  await expect(page.locator('#certificate')).toContainText('3 confirmed service hours')
  await page.screenshot({ path: 'docs/screenshots/round3-certificate.png', fullPage: true })
})
test('marketplace filters, application and organiser confirmation', async ({ page }) => {
  await login(page, 'Verified volunteer Aarav Sharma')
  await page.goto('/projects')
  await page.getByRole('button', { name: 'District: All districts', exact: true }).click()
  await page.getByRole('option', { name: 'Lucknow', exact: true }).click()
  await page.getByRole('button', { name: 'Cause: All causes', exact: true }).click()
  await page.getByRole('option', { name: 'Elderly care', exact: true }).click()
  await expect(page.locator('.project-card')).toHaveCount(1)
  await page.getByRole('link', { name: 'View project' }).click()
  await page.getByRole('button', { name: 'Apply for this shift' }).click()
  await expect(page.getByRole('button', { name: 'Application pending' })).toBeDisabled()
  await login(page, 'Organisation admin Ritika Sharma')
  await page.goto('/org/team/project-3')
  await page.getByRole('button', { name: 'Confirm application' }).click()
  await expect(page.locator('.assignment-row')).toContainText('accepted')
  await login(page, 'Verified volunteer Aarav Sharma')
  await expect(page.getByRole('link', { name: 'Shift check-in' })).toBeVisible()
})
test('onboarding agent, safe help and offline fallback', async ({ page }) => {
  await login(page, 'New volunteer')
  await send(page, 'I am 20, Lucknow, teaching and digital literacy, Hindi, free Sundays')
  await page.getByLabel('ID reviewed by demo verifier (simulated)', { exact: true }).check()
  await page.getByLabel('College ID reviewed by demo verifier (simulated)', { exact: true }).check()
  await page.getByRole('button', { name: 'Confirm profile and demo verification' }).click()
  await expect(page.getByText('Demo verification complete; profile saved')).toBeVisible()
  await login(page, 'Community member Meena Devi')
  await send(page, 'Help my mother apply for pension in Lucknow on Sunday, at the public library')
  await expect(page.getByText(/No home visits, cash handling/)).toBeVisible()
  await page
    .getByLabel(
      'I agree to public-place or online support, without money or private credential handling.',
    )
    .check()
  await page.getByRole('button', { name: 'Confirm help request' }).click()
  await expect(page.getByText('requested', { exact: true })).toBeVisible()
  await login(page, 'Verified volunteer Aarav Sharma')
  await page.goto('/volunteer/match')
  await page.route('**/api/agent', (r) =>
    r.fulfill({ status: 503, json: { error: 'llm_unavailable' } }),
  )
  await page
    .getByRole('textbox', { name: 'Message your assistant' })
    .fill('Digital literacy in Lucknow, Hindi on Sundays')
  await page.getByRole('button', { name: 'Send message', exact: true }).click()
  await expect(page.getByText('Offline demo agent (AI unavailable)', { exact: true })).toBeVisible()
  await expect(page.locator('.score-bars')).toHaveCount(3)
})

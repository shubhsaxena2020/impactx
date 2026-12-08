import { test, expect } from '@playwright/test'

test('sign up for each role, persist accounts, then restore the seed from settings', async ({
  page,
}) => {
  test.setTimeout(90000)
  for (const [role, route] of [
    ['learner', '/learn/start'],
    ['guide', '/guide/onboarding'],
    ['org', '/org/start'],
  ]) {
    await page.goto('/login')
    await page.getByRole('button', { name: 'Sign up', exact: true }).click()
    await page.getByLabel('Your name').fill(`Test ${role}`)
    await page.getByLabel('Email', { exact: true }).fill(`${role}@new.example`)
    await page.getByLabel('I’m here as a').selectOption(role)
    await page.getByRole('button', { name: 'Create account', exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`${route}$`))
    await page.reload()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  }
  await page.goto('/settings')
  await page.getByRole('button', { name: 'Reset demo data', exact: true }).click()
  await page.getByRole('button', { name: 'Reset everything', exact: true }).click()
  await expect(page).toHaveURL(/login/)
  await expect(page.locator('.account-options > button')).toHaveCount(4)
  await page.goto('/guides')
  await expect(page.locator('.guide-card')).toHaveCount(40)
})

test('guide can decline a ringing request and simulate another', async ({ page }) => {
  await page.goto('/login')
  await page.getByRole('button', { name: 'Verified guide Aarav Sharma', exact: true }).click()
  await expect(page).toHaveURL(/guide\/dashboard/)
  await page.getByRole('button', { name: 'Simulate a call', exact: true }).click()
  await expect(page.locator('.incoming-panel')).toHaveCount(1)
  await page.getByRole('button', { name: 'Decline', exact: true }).click()
  await expect(page.locator('.incoming-panel')).toHaveCount(0)
  await page.getByRole('button', { name: 'Simulate a call', exact: true }).click()
  await expect(page.locator('.incoming-panel')).toHaveCount(1)
  await page.getByRole('button', { name: 'Open notifications', exact: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(
    page.getByRole('dialog').getByText('Incoming call', { exact: true }).first(),
  ).toBeVisible()
})

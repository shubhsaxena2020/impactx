import { test, expect } from './test'
import type { Page } from '@playwright/test'

async function demo(page: Page, name: string) {
  await page.goto('/login')
  await page.getByRole('button', { name, exact: true }).click()
}

test('assistant chat: Enter sends, bubbles show, chat survives navigation, log out clears it', async ({
  page,
}) => {
  await demo(page, 'Verified volunteer Aarav Sharma')
  await page.goto('/volunteer/match')
  const box = page.getByRole('textbox', { name: 'Message your assistant' })
  await box.fill('I can teach Hindi on Sundays in Lucknow')
  await box.press('Enter')
  const thread = page.getByRole('log', { name: 'Conversation' })
  await expect(thread.locator('.chat-row.user')).toContainText('I can teach Hindi on Sundays')
  await expect(page.getByText('model: fixture/model')).toBeVisible()
  await expect(thread.locator('.chat-row.assistant')).toHaveCount(2)
  // Shift+Enter adds a line instead of sending.
  await box.fill('line one')
  await box.press('Shift+Enter')
  await expect(box).toHaveValue('line one\n')
  await expect(thread.locator('.chat-row.user')).toHaveCount(1)
  // Leave and come back: the conversation is still there.
  await page.goto('/volunteer/dashboard')
  await page.goto('/volunteer/match')
  await expect(thread.locator('.chat-row.user')).toContainText('I can teach Hindi on Sundays')
  // Reload keeps it too.
  await page.reload()
  await expect(thread.locator('.chat-row.user')).toContainText('I can teach Hindi on Sundays')
  // Log out clears saved chats.
  await page
    .getByRole('button', { name: /Account menu/ })
    .first()
    .click()
  await page.getByRole('menuitem', { name: 'Log out' }).click()
  await expect(page).toHaveURL(/login/)
  await page.getByRole('button', { name: 'Verified volunteer Aarav Sharma', exact: true }).click()
  await page.goto('/volunteer/match')
  await expect(thread.locator('.chat-row.user')).toHaveCount(0)
})

test('the example chip sends a ready-made prompt', async ({ page }) => {
  await demo(page, 'Organisation admin Ritika Sharma')
  await page.goto('/org/post')
  await page.getByRole('button', { name: /Try an example/ }).click()
  const thread = page.getByRole('log', { name: 'Conversation' })
  await expect(thread.locator('.chat-row.user')).toHaveCount(1)
  await expect(page.getByText('model: fixture/model')).toBeVisible()
  await expect(page.getByRole('button', { name: /Try an example/ })).toHaveCount(0)
})

test('a signed-in session survives reloads, the intro and the log-in page', async ({ page }) => {
  await demo(page, 'Verified volunteer Aarav Sharma')
  await expect(page).toHaveURL(/volunteer\/dashboard/)
  await page.reload()
  await expect(page).toHaveURL(/volunteer\/dashboard/)
  await page.goto('/')
  await page.getByRole('link', { name: 'Open my dashboard' }).click()
  await expect(page).toHaveURL(/volunteer\/dashboard/)
  await page.goto('/login')
  await expect(page.getByRole('status').filter({ hasText: 'still signed in as a volunteer' })).toBeVisible()
  await page.getByRole('link', { name: 'Continue to my dashboard' }).click()
  await expect(page).toHaveURL(/volunteer\/dashboard/)
})

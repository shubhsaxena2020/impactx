import { test, expect } from './test'
import { reviewCapture } from './ui-review-capture'

test.skip(!process.env.CODEX_SHOTS, 'additional review evidence is generated on demand')

for (const [size, viewport] of [
  ['desktop', { width: 1440, height: 900 }],
  ['mobile', { width: 375, height: 812 }],
] as const) {
  test(`review additional routes and states ${size}`, async ({ page }) => {
    test.setTimeout(240000)
    await page.setViewportSize(viewport)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const snap = (name: string) => reviewCapture(page, `${name}-${size}`)
    const login = async (name: string) => {
      await page.goto('/login')
      await page.getByRole('button', { name, exact: true }).click()
      await expect(page).not.toHaveURL(/login/)
    }
    await page.goto('/missing')
    await snap('not-found')
    await page.goto('/verify/no-such-id')
    await snap('certificate-not-found')
    await login('Verified volunteer Aarav Sharma')
    await page.goto('/check-in/project-3')
    await snap('check-in-empty')
    await page.goto('/projects/project-3')
    await page.getByRole('button', { name: 'Apply for this shift' }).click()
    await login('Organisation admin Ritika Sharma')
    await page.goto('/org/team/project-3')
    await page.getByRole('button', { name: 'Confirm application' }).click()
    await login('Verified volunteer Aarav Sharma')
    await page.goto('/check-in/project-3')
    await snap('check-in')
    await page.getByRole('button', { name: 'Simulate scanning site QR' }).click()
    await snap('checked-in')
    await page.goto('/volunteer/dashboard')
    const nav = page.getByRole('navigation', { name: 'Main' }).filter({ visible: true })
    await nav.getByRole('button', { name: 'Saathi', exact: true }).click()
    await snap('saathi')
    await page.getByRole('textbox', { name: 'Message your assistant' }).fill('Digital literacy in Lucknow, Hindi on Sundays')
    await page.route('**/api/agent', (r) => r.fulfill({ status: 503, json: { error: 'llm_unavailable' } }))
    await page.getByRole('button', { name: 'Send message', exact: true }).click()
    await expect(page.getByText('Offline demo agent (AI unavailable)', { exact: true })).toBeVisible()
    await snap('saathi-offline')
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Notifications', exact: true }).filter({ visible: true }).click()
    await snap('notifications')
    await page.keyboard.press('Escape')
    if (size === 'desktop') {
      for (const [button, name] of [['Search', 'search-panel'], ['Messages', 'messages'], ['Help', 'help-panel']]) {
        await nav.getByRole('button', { name: button, exact: true }).click()
        await snap(name)
        await page.keyboard.press('Escape')
      }
    }
    await page.goto('/volunteer/dashboard')
    await page.getByRole('searchbox', { name: 'Search for projects' }).fill('no-such-project')
    await snap('home-search-empty')
    await page.getByRole('tab', { name: 'Invites', exact: true }).click()
    await snap('invites-empty')
  })
}

import { test, expect } from './test'
import type { Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { fixture } from './fixtures/agents'

async function login(page: Page, name: RegExp) {
  await page.goto('/login')
  await page.getByRole('button', { name }).click()
  await expect(page).not.toHaveURL(/login/)
}
test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/api/agent', async (route) => {
    await route.fulfill({ json: fixture(route.request().postDataJSON()) })
  })
})

test('learner agent clarifies, shows tool activity and lets the learner request a scored guide', async ({
  page,
}) => {
  await login(page, /Learner Sneha/)
  await page.getByLabel('Message your assistant').fill('Python')
  await page.getByRole('button', { name: 'Send message', exact: true }).click()
  await expect(page.getByRole('log')).toContainText(
    'Are you a beginner, intermediate or advanced learner?',
  )
  await expect(page.locator('.guide-card')).toHaveCount(0)
  await page
    .getByLabel('Message your assistant')
    .fill('I am a beginner in Lucknow, Hindi, weekend mornings, free sessions please.')
  await page.getByRole('button', { name: 'Send message', exact: true }).click()
  await expect(page.locator('.agent-step')).toHaveCount(4)
  await expect(page.getByLabel('Recommended guides').locator('.guide-card')).toHaveCount(3)
  await expect(page.locator('.agent-model')).toContainText('cc/claude-sonnet-5-5')
  await expect(page.getByText('Offline demo agent (AI unavailable)', { exact: true })).toHaveCount(
    0,
  )
  await page.screenshot({ path: 'docs/screenshots/agent-match-desktop.png', fullPage: true })
  await page.getByRole('button', { name: 'Review these matches', exact: true }).click()
  await expect(page).toHaveURL(/learn\/match/)
  await expect(page.locator('.match-wrapper')).toHaveCount(3)
  await page
    .locator('.match-wrapper')
    .first()
    .getByRole('button', { name: 'Request', exact: true })
    .click()
  await expect(page.getByText(/Waiting for .*…/)).toBeVisible()
  await page.getByRole('button', { name: 'Open guide’s demo workspace' }).click()
  await expect(page.getByLabel('Onboarding agent').getByRole('log')).toContainText('Hindi')
  await expect(
    page.getByLabel('Onboarding agent').getByText('Preparing your learner brief', { exact: true }),
  ).toBeVisible()
})

test('cohort agent leaves drafts unsaved, supports moves, and creates only after a reviewed confirmation', async ({
  page,
}) => {
  await login(page, /Organization admin Ritika/)
  await page.goto('/org/groups')
  await page
    .getByLabel('Message your assistant')
    .fill(
      'Make six balanced groups from our current cohort and flag consent or scheduling decisions.',
    )
  await page.getByRole('button', { name: 'Send message', exact: true }).click()
  await expect(page.locator('.group-card')).toHaveCount(6)
  await expect(page.getByRole('heading', { name: 'Needs your decision' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Confirm and create groups' })).toBeDisabled()
  const savedBefore = await page.evaluate(
    () => JSON.parse(localStorage.getItem('sevasetu.v1')!).organizations[0].groups.length,
  )
  expect(savedBefore).toBe(0)
  const move = page.locator('.group-card').first().getByRole('combobox').first()
  const memberName = await move.getAttribute('aria-label')
  await move.selectOption('group-2')
  await expect(page.locator('.group-card').nth(1).getByLabel(memberName!)).toBeVisible()
  await page.getByLabel('I reviewed the decisions, schedules and consent requirements.').check()
  await page.screenshot({ path: 'docs/screenshots/agent-groups-desktop.png', fullPage: true })
  await page.getByRole('button', { name: 'Confirm and create groups' }).click()
  await expect(page.getByText('Draft groups · not created yet', { exact: true })).toHaveCount(0)
  await page.reload()
  await expect(page.locator('.group-card')).toHaveCount(6)
  await expect(page.locator('.group-card').nth(1).getByLabel(memberName!)).toBeVisible()
  await page
    .locator('.group-card')
    .first()
    .getByRole('button', { name: 'Schedule a session' })
    .click()
  await expect(page.getByText('Group session scheduled.', { exact: true })).toBeVisible()
})

test('guide CV agent shows confidence and editable fields, then prefills the existing formalities', async ({
  page,
}) => {
  await login(page, /New guide Shubh/)
  await page
    .getByLabel('Message your assistant')
    .fill(
      'I am Kavya Singh from Lucknow. I teach beginner Python online in Hindi and English, free on weekend mornings.',
    )
  await page.getByRole('button', { name: 'Send message', exact: true }).click()
  await expect(page.getByText('AI draft, you confirm', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Draft headline')).toHaveValue(
    'Python teacher and software engineer',
  )
  await page.getByLabel('Draft headline').fill('Patient Python and projects guide')
  await expect(page.getByText('medium confidence', { exact: true }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Apply draft to my profile' }).click()
  await expect(page.getByLabel('Your professional headline')).toHaveValue(
    'Patient Python and projects guide',
  )
  await expect(page.getByLabel('Full name', { exact: true })).toHaveValue('Kavya Singh')
  await expect(page.getByLabel('City', { exact: true })).toHaveValue('Lucknow')
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Python', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.screenshot({ path: 'docs/screenshots/agent-onboarding-desktop.png', fullPage: true })
})

test('a 503 is clearly labelled offline and still produces real deterministic matches', async ({
  page,
}) => {
  await page.unroute('**/api/agent')
  await page.route('**/api/agent', (route) =>
    route.fulfill({ status: 503, json: { error: 'llm_unavailable' } }),
  )
  await page.setViewportSize({ width: 375, height: 812 })
  await login(page, /Learner Sneha/)
  await page
    .getByLabel('Message your assistant')
    .fill('Python from scratch, Hindi, weekend mornings, cannot pay')
  await page.getByRole('button', { name: 'Send message', exact: true }).click()
  await expect(page.getByText('Offline demo agent (AI unavailable)', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Recommended guides').locator('.guide-card')).toHaveCount(3)
  await expect(page.locator('.agent-model')).toContainText('deterministic offline engine')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
  expect(axe.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual([])
  await page.screenshot({ path: 'docs/screenshots/agent-offline-mobile.png', fullPage: true })
})

test('all three agent drafts fit 375px and meet automated WCAG AA checks', async ({ page }) => {
  test.setTimeout(120000)
  await page.setViewportSize({ width: 375, height: 812 })
  for (const [account, path, message] of [
    [/Learner Sneha/, '/learn/start', 'Python beginner, Hindi, weekend mornings, budget 0'],
    [/Organization admin Ritika/, '/org/groups', 'Make six groups using our current people'],
    [
      /New guide Shubh/,
      '/guide/onboarding',
      'Kavya Singh, Python teacher, Hindi and English, weekends online',
    ],
  ] as const) {
    await login(page, account)
    await page.goto(path)
    await page.getByLabel('Message your assistant').fill(message)
    await page.getByRole('button', { name: 'Send message', exact: true }).click()
    await expect(page.locator('.agent-model')).toBeVisible()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      path,
    ).toBe(true)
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
})

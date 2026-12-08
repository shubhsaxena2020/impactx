import { test, expect } from './test'
import type { Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

async function next(page: Page, name: RegExp | string) {
  await page.getByRole('button', { name }).click()
}
async function expectStep(page: Page, n: number, heading: RegExp) {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading)
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(n))
}

test('role picker leads to the volunteer form and back to log in', async ({ page }) => {
  await page.goto('/start')
  await expect(page).toHaveURL(/\/signup$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Welcome to SevaSetu' })).toBeVisible()
  await expect(page.getByRole('link', { name: /I.m an organisation/ })).toBeVisible()
  await page.getByRole('link', { name: /I.m a volunteer/ }).click()
  await expect(page).toHaveURL(/signup\/volunteer/)
  await expect(page.getByRole('link', { name: 'Join as an organisation' })).toBeVisible()
  await page.getByRole('link', { name: 'Log in' }).click()
  await expect(page).toHaveURL(/login/)
})

test('sign-up shows inline validation errors', async ({ page }) => {
  await page.goto('/signup/volunteer')
  await page.getByRole('button', { name: 'Create my account' }).click()
  await expect(page.getByLabel('First name')).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByText('Use 8 or more characters.')).toBeVisible()
  await expect(page.getByText('Please accept the terms to continue.')).toBeVisible()
  await page.getByLabel('Password', { exact: true }).fill('short')
  await page.getByRole('button', { name: 'Show password' }).click()
  await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute('type', 'text')
})

test('volunteer: sign-up, every wizard step, review, submit, finish, home', async ({ page }) => {
  await page.goto('/signup')
  await page.getByRole('link', { name: /I.m a volunteer/ }).click()
  await page.getByLabel('First name').fill('Test')
  await page.getByLabel('Last name').fill('Volunteer')
  await page.getByLabel('Email', { exact: true }).fill('test.volunteer@example.com')
  await page.getByLabel('Password', { exact: true }).fill('longenough1')
  await page.getByLabel('District').selectOption('Lucknow')
  await page.getByLabel(/agree to the SevaSetu terms/).check()
  await page.getByRole('button', { name: 'Create my account' }).click()

  await expect(page).toHaveURL(/create-profile\/start/)
  await expectStep(page, 1, /tell us about yourself/)
  await next(page, /Start, choose your cause/)

  await expectStep(page, 2, /Which cause/)
  await next(page, /Next, add your skills/)
  await expect(page.getByText('Choose the cause you care about most.')).toBeVisible()
  await page.getByRole('button', { name: /Digital literacy/ }).click()
  await page.getByRole('button', { name: 'Teaching or tutoring' }).click()
  await next(page, /Next, add your skills/)

  await expectStep(page, 3, /What skills/)
  await page.getByRole('button', { name: 'Teaching', exact: true }).click()
  await page.getByRole('button', { name: 'Digital literacy', exact: true }).click()
  await next(page, /Next, write a headline/)

  await expectStep(page, 4, /headline/)
  await page.getByLabel('Headline').fill('College student who helps elders with UPI')
  await next(page, /Next, add volunteering experience/)

  await expectStep(page, 5, /volunteered before/)
  await page.getByRole('button', { name: 'Add volunteering' }).click()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Enter your role.')).toBeVisible()
  await page.getByLabel('Your role').fill('Class tutor')
  await page.getByLabel('Organisation or group').fill('Neighbourhood learning centre')
  await page.getByLabel('Started').fill('2025-06')
  await page.getByLabel('I still volunteer here').check()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'Class tutor' })).toBeVisible()
  await page.getByRole('button', { name: 'Edit Class tutor' }).click()
  await page.getByLabel('Your role').fill('Weekend tutor')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'Weekend tutor' })).toBeVisible()
  await page.getByRole('button', { name: 'Delete Weekend tutor' }).click()
  await expect(page.getByRole('heading', { name: 'Weekend tutor' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Skip for now' })).toBeVisible()
  await next(page, /Next, add your education/)

  await expectStep(page, 6, /education/)
  await page.getByRole('button', { name: 'Add education' }).click()
  await page.getByLabel('School or college').fill('Lucknow College')
  await page.getByLabel('Level').selectOption('Bachelor’s degree')
  await page.getByLabel('From year').selectOption('2025')
  await page.getByLabel('To year (or expected)').selectOption('2028')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'Lucknow College' })).toBeVisible()
  await page.getByRole('button', { name: 'Skip for now' }).click()

  await expectStep(page, 7, /languages/)
  await page.getByLabel('Add a language').selectOption('English')
  await page.getByRole('button', { name: 'Add language' }).click()
  await page.getByLabel('English level').selectOption('Fluent')
  await next(page, /Next, write your bio/)

  await expectStep(page, 8, /bio/)
  await next(page, /Next, set your availability/)
  await expect(page.getByText(/Too short/)).toBeVisible()
  await page
    .getByLabel('Your bio')
    .fill('I enjoy helping elders and children use phones safely. '.repeat(3))
  await expect(page.getByText(/characters$/).first()).toBeVisible()
  await expect(page.getByLabel('Example volunteer profile')).toBeVisible()
  await next(page, /Next, set your availability/)

  await expectStep(page, 9, /When can you volunteer/)
  await expect(page.locator('body')).not.toContainText(/rate|fee|₹|\$/i)
  await page.getByRole('button', { name: 'Sun' }).click()
  await page.getByRole('button', { name: 'Sat' }).click()
  await page.getByRole('button', { name: /Morning/ }).click()
  await page.getByLabel('How far can you travel?').selectOption('30')
  await page.getByLabel('On-site').check()
  await next(page, /Next, add your location/)

  await expectStep(page, 10, /last details/)
  await expect(page.locator('body')).not.toContainText(/aadhaar number\s*$/i)
  await page.getByLabel('Your age').fill('17')
  await next(page, /Next, preview your profile/)
  await expect(page.getByText('A parent or guardian must agree')).toBeVisible()
  await page.getByLabel(/parent or guardian knows/).check()
  await page.getByLabel('District').selectOption('Lucknow')
  await page.getByLabel('Area, town or village').fill('Aminabad')
  await page.getByLabel('Your age').fill('21')
  await next(page, /Next, preview your profile/)

  await expect(page).toHaveURL(/create-profile\/review/)
  await expect(page.getByRole('heading', { level: 1, name: 'Preview your profile' })).toBeVisible()
  await expect(page.getByText('College student who helps elders with UPI')).toBeVisible()
  await page.getByRole('link', { name: 'Edit headline' }).click()
  await page.getByLabel('Headline').fill('Digital helper and weekend tutor')
  await next(page, /Save and back to preview/)
  await expect(page.getByText('Digital helper and weekend tutor')).toBeVisible()

  // a reload keeps the wizard data
  await page.reload()
  await expect(page.getByText('Digital helper and weekend tutor')).toBeVisible()

  await page.getByRole('button', { name: 'Submit profile' }).first().click()
  await expect(page).toHaveURL(/create-profile\/done/)
  await expect(page.getByRole('heading', { level: 1, name: 'Your profile is live' })).toBeVisible()
  await expect(
    page
      .getByRole('listitem')
      .filter({ hasText: /% match|View/ })
      .first(),
  ).toBeVisible()
  await page.getByRole('link', { name: 'Go to your home' }).click()
  await expect(page).toHaveURL(/volunteer\/dashboard/)
})

test('organisation: sign-up, setup wizard, dashboard', async ({ page }) => {
  await page.goto('/signup/organisation')
  await expect(page.getByRole('link', { name: 'Join as a volunteer' })).toBeVisible()
  await page.getByLabel('First name').fill('Asha')
  await page.getByLabel('Last name').fill('Tester')
  await page.getByLabel('Organisation name').fill('Test Youth Circle')
  await page.getByLabel('Email', { exact: true }).fill('asha@example.org')
  await page.getByLabel('Password', { exact: true }).fill('longenough1')
  await page.getByLabel('District').selectOption('Kanpur')
  await page.getByLabel(/agree to the SevaSetu terms/).check()
  await page.getByRole('button', { name: 'Create my account' }).click()

  await expect(page).toHaveURL(/org\/setup\/details/)
  await next(page, /Next, choose your causes/)
  await expect(page.getByText('Choose the kind of organisation.')).toBeVisible()
  await page.getByLabel('Kind of organisation').selectOption('Youth club')
  await page
    .getByLabel('What does your organisation do?')
    .fill('We run weekend reading circles and clean-up drives for our neighbourhood.')
  await next(page, /Next, choose your causes/)
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2')
  await page.getByRole('button', { name: /Education/ }).click()
  await next(page, /Next, add a contact person/)
  await expect(page.getByLabel('Contact person')).toHaveValue('Asha Tester')
  await page.getByLabel('Their role').fill('Coordinator')
  await next(page, /Next, review your organisation/)
  await expect(page.getByRole('heading', { name: 'Test Youth Circle' })).toBeVisible()
  await next(page, 'Create my organisation')
  await expect(page).toHaveURL(/org\/dashboard/)
  // The dashboard belongs to the new organisation, not the seeded demo one.
  await expect(page.getByRole('heading', { name: 'Namaste, Asha' })).toBeVisible()
  await expect(page.getByText('Test Youth Circle').first()).toBeVisible()
  await expect(page.getByText('Safer UPI for women')).toHaveCount(0)
  // Switching to the demo organisation shows the seeded postings again.
  await page.goto('/login')
  await page.getByRole('button', { name: 'Organisation admin Ritika Sharma' }).click()
  await expect(page.getByRole('heading', { name: 'Namaste, Ritika' })).toBeVisible()
  await expect(page.getByText('Safer UPI for women').first()).toBeVisible()
})

test('log in: any credentials work, next is honoured, demo accounts work', async ({ page }) => {
  await page.goto('/org/post')
  await expect(page).toHaveURL(/login\?next=%2Forg%2Fpost/)
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page.getByText('Enter your email address.')).toBeVisible()
  await page.getByLabel('Email', { exact: true }).fill('anyone@example.com')
  await page.getByLabel('Password', { exact: true }).fill('whatever')
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page).toHaveURL(/org\/post/)
  await page.goto('/login')
  await page.getByRole('button', { name: 'Verified volunteer Aarav Sharma', exact: true }).click()
  await expect(page).toHaveURL(/volunteer\/dashboard/)
  await page.goto('/login')
  await page.getByRole('button', { name: 'Reset demo data' }).click()
})

for (const path of ['/signup', '/signup/volunteer', '/signup/organisation', '/login']) {
  test(`axe: ${path}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
    expect(
      r.violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map((v) => ({ id: v.id, n: v.nodes.map((x) => x.target) })),
    ).toEqual([])
  })
}

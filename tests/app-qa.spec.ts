import { test, expect } from './test'
import type { Page } from '@playwright/test'

const KEY = 'sevasetu-community-v3'
const DEMO_ROLES = {
  org: 'Organisation admin Ritika Sharma',
  volunteer: 'Verified volunteer Aarav Sharma',
  new: 'New volunteer',
  community: 'Community member Meena Devi',
} as const

async function demo(page: Page, role: keyof typeof DEMO_ROLES) {
  await page.goto('/login')
  await page.getByRole('button', { name: DEMO_ROLES[role], exact: true }).click()
}
async function signUpOrg(page: Page, email = 'qa.org@example.com', org = 'Qa Circle') {
  await page.goto('/signup/organisation')
  await page.getByLabel('First name').fill('Qa')
  await page.getByLabel('Last name').fill('Org')
  await page.getByLabel('Organisation name').fill(org)
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Password', { exact: true }).fill('longenough1')
  await page.getByLabel('District').selectOption('Kanpur')
  await page.getByLabel(/agree to the SevaSetu terms/).check()
  await page.getByRole('button', { name: 'Create my account' }).click()
  await page.waitForURL(/org\/setup/)
}
async function signUpVolunteer(page: Page, email = 'qa.vol@example.com') {
  await page.goto('/signup/volunteer')
  await page.getByLabel('First name').fill('Qa')
  await page.getByLabel('Last name').fill('Vol')
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Password', { exact: true }).fill('longenough1')
  await page.getByLabel('District').selectOption('Lucknow')
  await page.getByLabel(/agree to the SevaSetu terms/).check()
  await page.getByRole('button', { name: 'Create my account' }).click()
  await page.waitForURL(/create-profile/)
}
const store = (page: Page) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), KEY)

async function send(page: Page, text: string) {
  await page.getByRole('textbox', { name: 'Message your assistant' }).fill(text)
  await page.getByRole('button', { name: 'Send message', exact: true }).click()
  await expect(page.getByText('model: fixture/model')).toBeVisible()
}
async function postProject(page: Page, title: string) {
  await page.goto('/org/post')
  await send(page, '1-day digital literacy camp in Kanpur on 2027-01-10, Hindi, need 2 volunteers who know UPI')
  await page.getByLabel('Project title', { exact: true }).fill(title)
  await page.getByLabel('Public venue / locality').fill('Kanpur public library')
  await page.getByLabel('I reviewed the venue, roles, dates and safety decisions.').check()
  await page.getByRole('button', { name: 'Confirm and publish project' }).click()
  await expect(page).toHaveURL(/org\/team\//)
  return page.url().split('/').at(-1)!
}

test.describe('org data isolation and guards', () => {
  test('a signed-up org cannot open or act on the demo org project pages', async ({ page }) => {
    await signUpOrg(page)
    for (const path of ['/org/team/project-2', '/org/project/project-2']) {
      await page.goto(path)
      await expect(page.getByRole('heading', { name: 'Project not found' }), path).toBeVisible()
      await expect(page.locator('main')).not.toContainText('Safer UPI')
    }
  })
  test('the demo org can still open its own project pages', async ({ page }) => {
    await demo(page, 'org')
    await page.goto('/org/team/project-2')
    await expect(page.getByRole('heading', { name: /Staff: Safer UPI/ })).toBeVisible()
    await page.goto('/org/project/project-2')
    await expect(page.getByRole('heading', { name: /Safer UPI/ })).toBeVisible()
  })
  test('the demo org cannot open a signed-up org project', async ({ page }) => {
    await signUpOrg(page)
    const id = await postProject(page, 'Qa camp one')
    await demo(page, 'org')
    await page.goto(`/org/team/${id}`)
    await expect(page.getByRole('heading', { name: 'Project not found' })).toBeVisible()
  })
  test('a new org sees none of the demo org projects, applicants or team', async ({ page }) => {
    await signUpOrg(page)
    for (const path of ['/org/dashboard', '/org/projects', '/org/team']) {
      await page.goto(path)
      await expect(page.locator('main')).not.toContainText(/Safer UPI|Aarav|Cyber-fraud/)
    }
    await page.goto('/org/dashboard')
    await expect(page.getByText('You have no postings yet')).toBeVisible()
  })
})

test('check-in with an unknown project says so', async ({ page }) => {
  await demo(page, 'volunteer')
  await page.goto('/check-in/nope')
  await expect(page.getByRole('heading', { name: 'Project not found' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Show up. Make it count.' })).toHaveCount(0)
})

test.describe('new volunteer empty states', () => {
  test('headline and verification copy make sense with an empty profile', async ({ page }) => {
    await signUpVolunteer(page)
    await page.goto('/volunteer/dashboard')
    const side = page.getByRole('complementary', { name: 'Your profile and service' })
    await expect(side).toContainText('Volunteer in Lucknow')
    await expect(side).not.toContainText(/^\s*volunteer in/m)
    await expect(side).not.toContainText('ID on file')
    await expect(side).toContainText('ID not verified yet')
  })
})

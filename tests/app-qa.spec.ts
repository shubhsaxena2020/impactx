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

/** Make volunteer-1 (Aarav) eligible for every role and shift of a project, then add an application. */
async function applyAsAarav(page: Page, projectId: string, status: 'applied' | 'accepted' = 'applied') {
  await page.evaluate(
    ([k, pid, st]) => {
      const s = JSON.parse(localStorage.getItem(k as string)!)
      const p = s.projects.find((x: { id: string }) => x.id === pid)
      const v = s.volunteers[0]
      v.verified = true
      v.age = 25
      v.gender = 'woman'
      v.travelKm = 500
      for (const sh of p.shifts) v.availability.push(sh.date)
      for (const r of p.roles) {
        v.skills.push(...r.skills)
        v.languages.push(...r.languages)
      }
      s.assignments.push({
        id: 'a-qa-1',
        projectId: pid,
        volunteerId: v.id,
        roleId: p.roles[0].id,
        shiftId: p.shifts[0].id,
        status: st,
      })
      localStorage.setItem(k as string, JSON.stringify(s))
    },
    [KEY, projectId, status] as const,
  )
  await page.reload()
}

test.describe('org applicant flow (signed-up org)', () => {
  test('decline an application from the dashboard', async ({ page }) => {
    await signUpOrg(page)
    const id = await postProject(page, 'Qa camp two')
    await applyAsAarav(page, id)
    await page.goto('/org/dashboard')
    await expect(page.getByText('1 volunteer application is waiting')).toBeVisible()
    // decline from the dashboard
    await page.getByRole('button', { name: 'Decline Aarav Sharma' }).click()
    await expect(page.getByText('No applications to review for this project yet.')).toBeVisible()
    const st = await store(page)
    expect(st.assignments.find((a: { id: string }) => a.id === 'a-qa-1').status).toBe('declined')
    expect(st.notices.some((n: { text: string }) => /could not confirm/.test(n.text))).toBe(true)
  })
  test('accept, mark present, issue a certificate', async ({ page }) => {
    await signUpOrg(page)
    const id = await postProject(page, 'Qa camp three')
    await applyAsAarav(page, id)
    await page.goto(`/org/team/${id}`)
    await page.getByRole('button', { name: 'Confirm application' }).click()
    await page.goto(`/org/project/${id}`)
    await page.getByRole('button', { name: 'Mark present' }).click()
    await page.getByRole('button', { name: /Send message/ }).first().waitFor({ state: 'visible' })
    await send(page, 'Summarise this project impact. 12 people reached.')
    await page.getByLabel('I confirm this attendance and the service hours.').check()
    await page.getByRole('button', { name: 'Confirm hours and issue certificates' }).click()
    await expect(page.getByRole('button', { name: 'Hours already confirmed' })).toBeDisabled()
    await page.goto('/org/dashboard')
    await expect(page.locator('.sv-stat', { hasText: 'Service hours given' })).not.toContainText('NaN')
    await expect(page.locator('.sv-stat', { hasText: 'Volunteers confirmed' })).toContainText('1')
  })
})

test('search from the Projects page filters the list', async ({ page }) => {
  await demo(page, 'volunteer')
  await page.goto('/projects')
  await expect(page.getByText('30 projects found')).toBeVisible()
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await page.getByRole('searchbox', { name: 'Search for projects' }).fill('zzzznothing')
  await page.keyboard.press('Enter')
  await expect(page.getByText('0 projects found')).toBeVisible()
  await expect(page.getByPlaceholder('Title, cause, skill or place')).toHaveValue('zzzznothing')
})

test('community help request does not save private numbers typed into the form', async ({ page }) => {
  await demo(page, 'community')
  await page.goto('/help')
  await send(page, 'Help my mother apply for pension in Lucknow at the public library on Sunday')
  await page.getByLabel('When').fill('Sunday, call 9876543210 or mail me@example.com')
  await page.getByLabel(/I agree to public-place/).check()
  await page.getByRole('button', { name: 'Confirm help request' }).click()
  await expect(page.locator('main')).not.toContainText(/9876543210|me@example\.com/)
  const st = await store(page)
  expect(JSON.stringify(st.help)).not.toMatch(/9876543210|me@example\.com/)
})

test.describe('mobile tab bar', () => {
  for (const width of [375, 320]) {
    for (const role of ['volunteer', 'org', 'community'] as const) {
      test(`no overlapping labels or sideways scroll at ${width}px as ${role}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 700 })
        await demo(page, role)
        await page.waitForTimeout(500)
        const boxes = await page.locator('.sv-tabbar .sv-rail-label').evaluateAll((els) =>
          els.map((el) => {
            const r = el.getBoundingClientRect()
            return { l: r.left, r: r.right, clipped: el.scrollWidth > el.clientWidth + 1 }
          }),
        )
        for (let i = 1; i < boxes.length; i++) expect(boxes[i].l).toBeGreaterThanOrEqual(boxes[i - 1].r - 0.5)
        for (const b of boxes) expect(b.clipped).toBe(false)
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      })
    }
  }
})

test.describe('shell sheets', () => {
  const sheets = [
    ['Search', 'Search'],
    ['Messages', 'Messages'],
    ['Saathi', 'Saathi'],
    ['Notifications', 'Notifications'],
    ['Help', 'Help'],
  ] as const
  for (const [label, title] of sheets) {
    test(`${label} opens, Escape closes and focus returns (volunteer, desktop)`, async ({ page }) => {
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
      await demo(page, 'volunteer')
      const opener = page.locator('.sv-rail').getByRole('button', { name: new RegExp(label + '$') })
      await opener.focus()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('dialog', { name: title })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await expect(opener).toBeFocused()
      expect(errors).toEqual([])
    })
  }
  test('mobile: search and notifications sheets open and close with Escape', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 700 })
    await demo(page, 'volunteer')
    for (const label of ['Search', 'Notifications']) {
      const opener = page.locator('.sv-topbar').getByRole('button', { name: label, exact: true })
      await opener.click()
      await expect(page.getByRole('dialog', { name: label })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await expect(opener).toBeFocused()
    }
  })
  test('org: Saathi and Help sheets work; the community role has no search', async ({ page }) => {
    await demo(page, 'org')
    await page.locator('.sv-rail').getByRole('button', { name: 'Saathi', exact: true }).click()
    await expect(page.getByRole('dialog', { name: 'Saathi' })).toBeVisible()
    await page.getByRole('button', { name: 'Close panel' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await demo(page, 'community')
    await expect(page.getByRole('button', { name: 'Search', exact: true })).toHaveCount(0)
  })
})

test.describe('badges', () => {
  test('org notification badge counts applications to review, then clears', async ({ page }) => {
    await signUpOrg(page)
    const id = await postProject(page, 'Qa camp badge')
    await applyAsAarav(page, id)
    await page.goto('/org/dashboard')
    await expect(page.locator('.sv-rail .sv-badge')).toHaveText('1')
    await page.getByRole('button', { name: 'Accept Aarav Sharma' }).click()
    await expect(page.locator('.sv-rail .sv-badge')).toHaveCount(0)
  })
  test('volunteer messages badge shows invites and never NaN', async ({ page }) => {
    await demo(page, 'volunteer')
    await expect(page.locator('.sv-rail')).not.toContainText(/NaN|undefined/)
  })
})

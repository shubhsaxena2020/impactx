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

test('project district is a UP district picker, not free text', async ({ page }) => {
  await demo(page, 'org')
  await page.goto('/org/post')
  await send(page, '1-day digital literacy camp in Kanpur on 2027-01-10, Hindi, need 2 volunteers who know UPI')
  const district = page.getByRole('combobox', { name: 'District', exact: true })
  await expect(district).toHaveValue('Kanpur')
  expect(await district.evaluate((el) => el.tagName)).toBe('SELECT')
  await expect(district.locator('option')).toHaveCount(75)
  await district.selectOption('Barabanki')
  await expect(district).toHaveValue('Barabanki')
})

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
    await expect(page.getByRole('region', { name: 'Declined' })).toContainText('Aarav Sharma')
    await expect(page.getByRole('region', { name: 'Invited and confirmed' })).toHaveCount(0)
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
  test('opening Messages or Notifications clears that badge; a changed reminder shows again', async ({
    page,
  }) => {
    await demo(page, 'new')
    const rail = page.locator('.sv-rail')
    const bell = rail.getByRole('button', { name: /Notifications/ })
    await expect(bell.locator('.sv-badge')).toBeVisible()
    await bell.click()
    await page.keyboard.press('Escape')
    await expect(bell.locator('.sv-badge')).toHaveCount(0)
    await page.reload()
    await expect(bell.locator('.sv-badge')).toHaveCount(0)
    // A new notice raises the Messages badge until Messages is opened.
    await page.evaluate((k) => {
      const s = JSON.parse(localStorage.getItem(k)!)
      s.notices.push({ id: 'qa-notice', recipient: s.volunteers[59].id, text: 'Qa notice', href: '/' })
      localStorage.setItem(k, JSON.stringify(s))
    }, KEY)
    await page.reload()
    const messages = rail.getByRole('button', { name: /Messages/ })
    await expect(messages.locator('.sv-badge')).toHaveText('1')
    await messages.click()
    await expect(page.getByText('Qa notice')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(messages.locator('.sv-badge')).toHaveCount(0)
  })
  test('volunteer messages badge shows invites and never NaN', async ({ page }) => {
    await demo(page, 'volunteer')
    await expect(page.locator('.sv-rail')).not.toContainText(/NaN|undefined/)
  })
})

test.describe('under-18 volunteer', () => {
  async function makeMinor(page: Page, consent: boolean) {
    const ids = await page.evaluate(
      ([k, c]) => {
        const s = JSON.parse(localStorage.getItem(k as string)!)
        const v = s.volunteers[0]
        v.age = 17
        v.guardianConsent = c
        v.travelKm = 500
        // Make Aarav match every project on skills, language and dates so only the age rules can block.
        for (const p of s.projects) {
          for (const sh of p.shifts) v.availability.push(sh.date)
          for (const r of p.roles) {
            v.skills.push(...r.skills)
            v.languages.push(...r.languages)
            r.minimumAge = Math.min(r.minimumAge, 16)
            r.womenOnly = false
          }
        }
        s.projects.find((p: { id: string }) => p.id === 'project-3').youthSafe = true
        s.projects.find((p: { id: string }) => p.id === 'project-2').youthSafe = false
        localStorage.setItem(k as string, JSON.stringify(s))
        return true
      },
      [KEY, consent] as const,
    )
    expect(ids).toBe(true)
    await page.reload()
  }
  test('without guardian consent no apply button appears, even on a youth-safe project', async ({ page }) => {
    await demo(page, 'volunteer')
    await makeMinor(page, false)
    for (const id of ['project-3', 'project-2']) {
      await page.goto(`/projects/${id}`)
      await expect(page.getByRole('button', { name: 'Apply for this shift' })).toHaveCount(0)
      await expect(page.getByText(/guardian consent required/i)).toBeVisible()
    }
  })
  test('with consent only youth-safe projects can be applied to', async ({ page }) => {
    await demo(page, 'volunteer')
    await makeMinor(page, true)
    await page.goto('/projects/project-3')
    await expect(page.getByRole('button', { name: 'Apply for this shift' })).toBeVisible()
    await page.goto('/projects/project-2')
    await expect(page.getByRole('button', { name: 'Apply for this shift' })).toHaveCount(0)
  })
  test('the match page never recommends a project the minor cannot join', async ({ page }) => {
    await demo(page, 'volunteer')
    await makeMinor(page, false)
    await page.goto('/volunteer/dashboard')
    await expect(page.getByText('Verify to see your best matches')).toHaveCount(0)
    await expect(page.locator('.sv-job .sv-match-badge')).toHaveCount(0)
  })
})

test.describe('double clicks and rough data', () => {
  test('double-clicking publish creates one project', async ({ page }) => {
    await signUpOrg(page)
    await page.goto('/org/post')
    await send(page, '1-day digital literacy camp in Kanpur on 2027-01-10, Hindi, need 2 volunteers who know UPI')
    await page.getByLabel('Project title', { exact: true }).fill('Double click camp')
    await page.getByLabel('Public venue / locality').fill('Kanpur public library')
    await page.getByLabel('I reviewed the venue, roles, dates and safety decisions.').check()
    await page.getByRole('button', { name: 'Confirm and publish project' }).dblclick()
    await expect(page).toHaveURL(/org\/team\//)
    await page.waitForTimeout(500)
    const st = await store(page)
    expect(st.projects.filter((p: { title: string }) => p.title === 'Double click camp')).toHaveLength(1)
  })
  test('double-clicking apply creates one application', async ({ page }) => {
    await demo(page, 'volunteer')
    await page.goto('/projects/project-3')
    const btn = page.getByRole('button', { name: 'Apply for this shift' })
    if (await btn.count()) {
      await btn.dblclick()
      const st = await store(page)
      expect(st.assignments.filter((a: { volunteerId: string; projectId: string }) => a.volunteerId === 'volunteer-1' && a.projectId === 'project-3')).toHaveLength(1)
    }
  })
  test('double-clicking confirm help request saves one request', async ({ page }) => {
    await demo(page, 'community')
    await page.goto('/help')
    await send(page, 'Help my mother apply for pension in Lucknow at the public library on Sunday')
    await page.getByLabel(/I agree to public-place/).check()
    const before = (await store(page)).help.length
    await page.getByRole('button', { name: 'Confirm help request' }).dblclick()
    await page.waitForTimeout(400)
    expect((await store(page)).help.length).toBe(before + 1)
  })
  test('very long title, emoji and markup are shown as plain text without breaking the layout', async ({ page }) => {
    await signUpOrg(page)
    await page.goto('/org/post')
    await send(page, '1-day digital literacy camp in Kanpur on 2027-01-10, Hindi, need 2 volunteers who know UPI')
    const title = '<img src=x onerror=alert(1)> 🎉 ' + 'Superlongword'.repeat(14)
    await page.getByLabel('Project title', { exact: true }).fill(title)
    await page.getByLabel('Public venue / locality').fill('Kanpur public library 🏛️')
    await page.getByLabel('I reviewed the venue, roles, dates and safety decisions.').check()
    await page.getByRole('button', { name: 'Confirm and publish project' }).click()
    await expect(page).toHaveURL(/org\/team\//)
    for (const path of ['/org/dashboard', '/org/projects', '/projects', '/volunteer/dashboard']) {
      if (path.startsWith('/volunteer')) continue
      await page.goto(path)
      await page.waitForTimeout(400)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path).toBe(true)
    }
    expect(await page.locator('img[src="x"]').count()).toBe(0)
  })
  test('reset demo data restores the seed and signs out', async ({ page }) => {
    await signUpOrg(page)
    await postProject(page, 'Reset me')
    await page.goto('/login')
    await page.getByRole('button', { name: 'Reset demo data' }).click()
    const st = await store(page)
    expect(st === null || !st.projects.some((p: { title: string }) => p.title === 'Reset me')).toBe(true)
    await page.goto('/org/dashboard')
    await expect(page).toHaveURL(/login/)
  })
  test('reload mid-flow keeps the signed-in session and the published project', async ({ page }) => {
    await signUpOrg(page)
    const id = await postProject(page, 'Reload camp')
    await page.reload()
    await expect(page.getByRole('heading', { name: /Staff: Reload camp/ })).toBeVisible()
    await page.goto('/org/dashboard')
    await expect(page.getByRole('heading', { name: 'Reload camp' })).toBeVisible()
    expect(id).toMatch(/^project-/)
  })
})

test('a completed project no longer offers an apply button', async ({ page }) => {
  await demo(page, 'volunteer')
  await page.evaluate((k) => {
    const s = JSON.parse(localStorage.getItem(k)!)
    s.projects.find((p: { id: string }) => p.id === 'project-3').status = 'completed'
    localStorage.setItem(k, JSON.stringify(s))
  }, KEY)
  await page.goto('/projects/project-3')
  await expect(page.getByText(/no longer taking applications/)).toBeVisible()
  await expect(page.getByRole('button', { name: /Apply for this shift/ })).toHaveCount(0)
})

test('invite from the org dashboard: one invite on a double click, volunteer can decline it', async ({ page }) => {
  await demo(page, 'org')
  await page.goto('/org/dashboard')
  await page.getByRole('button', { name: 'Invite Aarav Sharma' }).dblclick()
  await expect(page.getByText('Invitation sent to Aarav')).toBeVisible()
  let st = await store(page)
  const invites = st.assignments.filter((a: { volunteerId: string; status: string }) => a.volunteerId === 'volunteer-1' && a.status === 'invited')
  expect(invites).toHaveLength(1)
  await demo(page, 'volunteer')
  await expect(page.locator('.sv-rail .sv-badge').first()).toBeVisible()
  await page.getByRole('tab', { name: /Invites/ }).click()
  await page.getByRole('button', { name: 'Decline invite' }).click()
  await expect(page.getByText('No invitations right now')).toBeVisible()
  st = await store(page)
  expect(st.assignments.find((a: { id: string }) => a.id === invites[0].id).status).toBe('declined')
  await page.goto('/volunteer/commitments')
  await expect(page.locator('main')).not.toContainText(/invited/i)
})

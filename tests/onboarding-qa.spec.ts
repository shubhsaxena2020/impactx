import { test, expect } from './test'
import type { Page } from '@playwright/test'

const KEY = 'sevasetu-community-v3'

async function signUpVolunteer(
  page: Page,
  email = 'qa.vol@example.com',
  first = 'Qa',
  last = 'Vol',
) {
  await page.goto('/signup/volunteer')
  await page.getByLabel('First name').fill(first)
  await page.getByLabel('Last name').fill(last)
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Password', { exact: true }).fill('longenough1')
  await page.getByLabel('District').selectOption('Lucknow')
  await page.getByLabel(/agree to the SevaSetu terms/).check()
  await page.getByRole('button', { name: 'Create my account' }).click()
}
async function signUpOrg(page: Page, email = 'qa.org@example.com') {
  await page.goto('/signup/organisation')
  await page.getByLabel('First name').fill('Qa')
  await page.getByLabel('Last name').fill('Org')
  await page.getByLabel('Organisation name').fill('Qa Circle')
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Password', { exact: true }).fill('longenough1')
  await page.getByLabel('District').selectOption('Kanpur')
  await page.getByLabel(/agree to the SevaSetu terms/).check()
  await page.getByRole('button', { name: 'Create my account' }).click()
}
/** Patch the persisted profile draft, then reload so the app picks it up. */
async function patchProfile(page: Page, patch: Record<string, unknown>) {
  await page.evaluate(
    ([k, p]) => {
      const s = JSON.parse(localStorage.getItem(k as string)!)
      s.onboarding.profile = { ...s.onboarding.profile, ...(p as object) }
      localStorage.setItem(k as string, JSON.stringify(s))
    },
    [KEY, patch] as const,
  )
  await page.reload()
}
const FULL = {
  cause: 'Education',
  activities: ['Teaching or tutoring'],
  skills: ['Teaching'],
  headline: 'Weekend tutor for school children',
  bio: 'I enjoy helping elders and children use phones safely. '.repeat(3),
  weekdays: ['Sat', 'Sun'],
  timeSlots: ['Morning (6 to 12)'],
  age: '21',
  district: 'Lucknow',
  locality: 'Aminabad',
}
const STEPS = [
  'start',
  'causes',
  'skills',
  'headline',
  'experience',
  'education',
  'languages',
  'bio',
  'availability',
  'location',
]
const TAKEN = /already (has|have) an account|already registered/i

test.describe('deep links', () => {
  for (const s of [...STEPS, 'review', 'done', 'nonsense']) {
    test(`no account: /create-profile/${s} goes to sign-up`, async ({ page }) => {
      await page.goto(`/create-profile/${s}`)
      await expect(page).toHaveURL(/\/signup$/)
    })
  }
  test('org account is sent away from the volunteer wizard', async ({ page }) => {
    await signUpOrg(page)
    await page.goto('/create-profile/skills')
    await expect(page).toHaveURL(/\/signup$/)
  })
  test('volunteer account cannot open org setup', async ({ page }) => {
    await signUpVolunteer(page)
    await page.goto('/org/setup/review')
    await expect(page).toHaveURL(/\/signup$/)
  })
  test('unknown step names fall back to start (volunteer) and details (org)', async ({ page }) => {
    await signUpVolunteer(page)
    await page.goto('/create-profile/zzz')
    await expect(page).toHaveURL(/create-profile\/start$/)
    await signUpOrg(page, 'o2@example.com')
    await page.goto('/org/setup/zzz')
    await expect(page).toHaveURL(/org\/setup\/details$/)
  })
  test('finish page is not shown for a profile that was never submitted', async ({ page }) => {
    await signUpVolunteer(page)
    await page.goto('/create-profile/done')
    await expect(page.getByRole('heading', { name: 'Your profile is live' })).toHaveCount(0)
    await expect(page).toHaveURL(/create-profile\/review/)
  })
  test('seeded org (demo) visiting org setup does not offer to create an organisation', async ({
    page,
  }) => {
    await page.goto('/login')
    await page
      .getByRole('button', { name: 'Organisation admin Ritika Sharma', exact: true })
      .click()
    await expect(page).toHaveURL(/org\/dashboard/)
    await page.goto('/org/setup/review')
    await expect(page.getByRole('button', { name: 'Create my organisation' })).toHaveCount(0)
    await expect(page).toHaveURL(/org\/dashboard/)
  })
})

test.describe('sign-up edge cases', () => {
  test('same email twice does not wipe a live profile', async ({ page }) => {
    await signUpVolunteer(page)
    await patchProfile(page, FULL)
    await page.goto('/create-profile/review')
    await page.getByRole('button', { name: 'Submit profile' }).first().click()
    await expect(page).toHaveURL(/done/)
    await signUpVolunteer(page) // same email again
    await expect(page.getByText(TAKEN)).toBeVisible()
    await expect(page).toHaveURL(/signup\/volunteer/)
    const live = await page.evaluate(
      (k) => {
        const s = JSON.parse(localStorage.getItem(k)!)
        return s.volunteers[s.activeVolunteerIndex].profileLive
      },
      KEY,
    )
    expect(live).toBe(true)
  })
  test('same org email twice is rejected, no duplicate org', async ({ page }) => {
    await signUpOrg(page)
    const count = () =>
      page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).organisations.length, KEY)
    const before = await count()
    await signUpOrg(page)
    await expect(page.getByText(TAKEN)).toBeVisible()
    expect(await count()).toBe(before)
  })
  test('email with different case counts as the same email', async ({ page }) => {
    await signUpVolunteer(page, 'Mixed.Case@Example.com')
    await signUpVolunteer(page, 'mixed.case@example.com')
    await expect(page.getByText(TAKEN)).toBeVisible()
  })
  test('login with a signed-up volunteer email resumes the wizard', async ({ page }) => {
    await signUpVolunteer(page)
    await page.goto('/login')
    await page.getByLabel('Email', { exact: true }).fill('QA.vol@example.com')
    await page.getByLabel('Password', { exact: true }).fill('x')
    await page.getByRole('button', { name: 'Log in' }).click()
    await expect(page).toHaveURL(/create-profile\/start/)
  })
  test('whitespace-only names are rejected', async ({ page }) => {
    await page.goto('/signup/volunteer')
    await page.getByLabel('First name').fill('   ')
    await page.getByLabel('Last name').fill('   ')
    await page.getByRole('button', { name: 'Create my account' }).click()
    await expect(page.getByText('Enter your first name.')).toBeVisible()
  })
  test('script text in a name is shown as text, never run', async ({ page }) => {
    await signUpVolunteer(page, 'xss@example.com', '<script>window.__x=1</script>', 'Roy')
    await expect(page).toHaveURL(/create-profile\/start/)
    await patchProfile(page, FULL)
    await page.goto('/create-profile/review')
    expect(await page.evaluate(() => (window as unknown as { __x?: number }).__x)).toBeUndefined()
    await expect(page.getByRole('heading', { name: /<script>.* Roy/ })).toBeVisible()
  })
})

test.describe('wizard validation', () => {
  async function gotoStep(page: Page, s: string) {
    await signUpVolunteer(page)
    await page.goto(`/create-profile/${s}`)
  }
  for (const [n, ok] of [
    [99, false],
    [100, true],
  ] as const) {
    test(`bio of ${n} characters ${ok ? 'passes' : 'fails'}`, async ({ page }) => {
      await gotoStep(page, 'bio')
      await page.getByLabel('Your bio').fill('a'.repeat(n))
      await page.getByRole('button', { name: /Next, set your availability/ }).click()
      if (ok) await expect(page).toHaveURL(/availability/)
      else await expect(page.getByLabel('Your bio')).toHaveAttribute('aria-invalid', 'true')
    })
  }
  test('whitespace padded bio does not count', async ({ page }) => {
    await gotoStep(page, 'bio')
    await page.getByLabel('Your bio').fill(' '.repeat(60) + 'a'.repeat(60) + ' '.repeat(60))
    await page.getByRole('button', { name: /Next, set your availability/ }).click()
    await expect(page.getByLabel('Your bio')).toHaveAttribute('aria-invalid', 'true')
  })
  test('headline whitespace only fails', async ({ page }) => {
    await gotoStep(page, 'headline')
    await page.getByLabel('Headline').fill('            ')
    await page.getByRole('button', { name: /Next, add volunteering/ }).click()
    await expect(page.getByLabel('Headline')).toHaveAttribute('aria-invalid', 'true')
  })
  for (const [age, valid] of [
    ['15', false],
    ['16', true],
    ['18', true],
    ['29', true],
    ['30', false],
    ['', false],
    ['-5', false],
    ['0', false],
    ['00', false],
  ] as const) {
    test(`age ${JSON.stringify(age)} -> ${valid ? 'ok' : 'rejected'}`, async ({ page }) => {
      await gotoStep(page, 'location')
      await page.getByLabel('Your age').fill(age)
      if (age === '16') await page.getByLabel(/parent or guardian knows/).check()
      await page.getByLabel('District').selectOption('Lucknow')
      await page.getByLabel('Area, town or village').fill('Aminabad')
      await page.getByRole('button', { name: /Next, preview your profile/ }).click()
      if (valid) await expect(page).toHaveURL(/review/)
      else await expect(page).toHaveURL(/location/)
    })
  }
  test('age 17 without guardian consent is blocked with a linked error', async ({ page }) => {
    await gotoStep(page, 'location')
    await page.getByLabel('Your age').fill('17')
    await page.getByLabel('District').selectOption('Lucknow')
    await page.getByLabel('Area, town or village').fill('x')
    await page.getByRole('button', { name: /Next, preview your profile/ }).click()
    await expect(page.getByText('A parent or guardian must agree')).toBeVisible()
    await expect(page.getByLabel(/parent or guardian knows/)).toHaveAttribute(
      'aria-invalid',
      'true',
    )
    await expect(page.getByLabel(/parent or guardian knows/)).toHaveAttribute(
      'aria-describedby',
      /err/,
    )
  })
  test('whitespace-only locality is rejected', async ({ page }) => {
    await gotoStep(page, 'location')
    await page.getByLabel('Your age').fill('20')
    await page.getByLabel('District').selectOption('Lucknow')
    await page.getByLabel('Area, town or village').fill('    ')
    await page.getByRole('button', { name: /Next, preview your profile/ }).click()
    await expect(page).toHaveURL(/location/)
  })
  test('3 activities max, 12 skills max, duplicates ignored, can deselect at the limit', async ({
    page,
  }) => {
    await gotoStep(page, 'causes')
    for (const a of ['Teaching or tutoring', 'Running awareness drives', 'Organising events'])
      await page.getByRole('button', { name: a, exact: true }).click()
    await expect(page.getByRole('button', { name: 'Online mentoring', exact: true })).toBeDisabled()
    await page.getByRole('button', { name: 'Organising events', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Online mentoring', exact: true })).toBeEnabled()
    await page.goto('/create-profile/skills')
    const add = async (v: string) => {
      await page.getByLabel(/Add another skill/).fill(v)
      await page.getByRole('button', { name: 'Add skill' }).click()
    }
    await add('Cooking')
    await add('cooking')
    await add('  COOKING  ')
    await expect(page.getByRole('button', { name: /^cooking$/i })).toHaveCount(1)
    await add('teaching') // same as a built-in skill, different case
    await expect(page.getByRole('button', { name: /^teaching$/i })).toHaveCount(1)
    for (let i = 0; i < 20; i++) await add(`Skill ${i}`)
    const n = await page.getByRole('button', { pressed: true }).count()
    expect(n).toBeLessThanOrEqual(12)
    await page.getByRole('button', { name: 'Skill 0', exact: true }).click() // deselect at the limit
    await expect(page.getByRole('button', { name: 'Skill 0', exact: true })).toHaveCount(0)
    expect(await page.getByRole('button', { pressed: true }).count()).toBe(n - 1)
  })
  test('emoji and markup skill is rendered as text', async ({ page }) => {
    await gotoStep(page, 'skills')
    await page.getByLabel(/Add another skill/).fill('<b>x</b>😀')
    await page.getByRole('button', { name: 'Add skill' }).click()
    await expect(page.getByRole('button', { name: '<b>x</b>😀' })).toBeVisible()
  })
  test('deleting all languages shows an error and blocks next; can re-add', async ({ page }) => {
    await gotoStep(page, 'languages')
    await page.getByRole('button', { name: 'Remove Hindi' }).click()
    await page.getByRole('button', { name: /Next, write your bio/ }).click()
    await expect(page.getByText('Add at least one language.')).toBeVisible()
    await expect(page).toHaveURL(/languages/)
    await page.getByLabel('Add a language').selectOption('English')
    await page.getByRole('button', { name: 'Add language' }).click()
    await page.getByRole('button', { name: /Next, write your bio/ }).click()
    await expect(page).toHaveURL(/bio/)
  })
  test('experience: end before start blocked, still-volunteer toggle clears end', async ({
    page,
  }) => {
    await gotoStep(page, 'experience')
    await page.getByRole('button', { name: 'Add volunteering' }).click()
    await page.getByLabel('Your role').fill('Tutor')
    await page.getByLabel('Organisation or group').fill('Club')
    await page.getByLabel('Started').fill('2025-06')
    await page.getByLabel('Finished').fill('2024-01')
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByText('The end date cannot be before the start date.')).toBeVisible()
    await page.getByLabel('I still volunteer here').check()
    await expect(page.getByLabel('Finished')).toHaveCount(0)
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByText(/Jun 2025 to present/)).toBeVisible()
    await page.getByRole('button', { name: 'Edit Tutor' }).click()
    await page.getByLabel('I still volunteer here').uncheck()
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByText('Choose when you finished')).toBeVisible()
  })
  test('modal: Escape closes it and focus returns to the trigger', async ({ page }) => {
    await gotoStep(page, 'experience')
    const trigger = page.getByRole('button', { name: 'Add volunteering' })
    await trigger.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(trigger).toBeFocused()
  })
  test('modal: close button returns focus to the edit trigger', async ({ page }) => {
    await gotoStep(page, 'experience')
    await page.getByRole('button', { name: 'Add volunteering' }).click()
    await page.getByLabel('Your role').fill('Tutor')
    await page.getByLabel('Organisation or group').fill('Club')
    await page.getByLabel('Started').fill('2025-06')
    await page.getByLabel('I still volunteer here').check()
    await page.getByRole('button', { name: 'Save' }).click()
    const edit = page.getByRole('button', { name: 'Edit Tutor' })
    await edit.click()
    await page.getByRole('button', { name: 'Close' }).click()
    await expect(edit).toBeFocused()
  })
})

test.describe('flow robustness', () => {
  test('double-clicking Submit profile submits once', async ({ page }) => {
    await signUpVolunteer(page)
    await patchProfile(page, FULL)
    await page.goto('/create-profile/review')
    await page.getByRole('button', { name: 'Submit profile' }).first().dblclick()
    await expect(page).toHaveURL(/done/)
    await expect(
      page.locator('[data-sonner-toast]').filter({ hasText: 'Profile submitted' }),
    ).toHaveCount(1)
  })
  test('double-clicking Create my account creates one account', async ({ page }) => {
    await page.goto('/signup/organisation')
    await page.getByLabel('First name').fill('A')
    await page.getByLabel('Last name').fill('B')
    await page.getByLabel('Organisation name').fill('Dbl')
    await page.getByLabel('Email', { exact: true }).fill('dbl@example.com')
    await page.getByLabel('Password', { exact: true }).fill('longenough1')
    await page.getByLabel('District').selectOption('Kanpur')
    await page.getByLabel(/agree to the SevaSetu terms/).check()
    await page.getByRole('button', { name: 'Create my account' }).dblclick()
    await expect(page).toHaveURL(/org\/setup/)
    const n = await page.evaluate(
      (k) =>
        JSON.parse(localStorage.getItem(k)!).organisations.filter(
          (o: { email?: string }) => o.email === 'dbl@example.com',
        ).length,
      KEY,
    )
    expect(n).toBe(1)
  })
  test('Reset demo data mid-wizard sends the user back to sign-up cleanly', async ({ page }) => {
    await signUpVolunteer(page)
    await page.goto('/create-profile/skills')
    await page.goto('/login')
    await page.getByRole('button', { name: 'Reset demo data' }).click()
    await page.goto('/create-profile/skills')
    await expect(page).toHaveURL(/signup$/)
    await signUpVolunteer(page) // can sign up again after the reset
    await expect(page).toHaveURL(/create-profile\/start/)
  })
  test('reload mid-wizard keeps data; back/forward is stable', async ({ page }) => {
    await signUpVolunteer(page)
    await page.getByRole('button', { name: /Start, choose your cause/ }).click()
    await page.getByRole('button', { name: /Education/ }).click()
    await page.getByRole('button', { name: /Next, add your skills/ }).click()
    await page.reload()
    await expect(page).toHaveURL(/skills/)
    await page.goBack()
    await expect(page).toHaveURL(/causes/)
    await expect(page.getByRole('button', { name: /Education/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await page.goForward()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/What skills/)
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '3')
  })
  test('photo: non-image rejected; storage quota error is handled', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await signUpVolunteer(page)
    await page.goto('/create-profile/location')
    await page
      .locator('#f-photo')
      .setInputFiles({ name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('hi') })
    await expect(page.getByText(/Choose an image file/)).toBeVisible()
    await page.locator('#f-photo').setInputFiles({
      name: 'a.jpg',
      mimeType: 'image/jpeg',
      buffer: Buffer.from('not really a jpeg'),
    })
    await expect(page.getByText(/could not read that photo/)).toBeVisible()
    // fill storage so the next write throws QuotaExceededError
    await page.evaluate(() => {
      let chunk = 'x'.repeat(1024 * 256)
      let i = 0
      for (;;) {
        try {
          localStorage.setItem('filler' + i++, chunk)
        } catch {
          if (chunk.length <= 1) break
          chunk = chunk.slice(0, chunk.length >> 1)
        }
      }
    })
    await page.getByLabel('Your age').fill('21')
    await page.getByLabel('Area, town or village').fill('Aminabad')
    await expect(page.getByLabel('Area, town or village')).toHaveValue('Aminabad')
    expect(errors.filter((e) => /quota/i.test(e))).toEqual([])
    await expect(page.getByText(/storage is full/i).first()).toBeVisible()
  })
})

test.describe('finish page', () => {
  test('district outside the engine coordinates still renders a sensible finish page', async ({
    page,
  }) => {
    await signUpVolunteer(page)
    await patchProfile(page, { ...FULL, district: 'Sonbhadra', locality: 'Obra' })
    await page.goto('/create-profile/review')
    await page.getByRole('button', { name: 'Submit profile' }).first().click()
    await expect(page.getByRole('heading', { name: 'Your profile is live' })).toBeVisible()
    await expect(page.locator('.ob-match, .ob-empty').first()).toBeVisible()
    const body = await page.locator('main').innerText()
    expect(body).not.toMatch(/NaN|undefined|null/)
  })
})

test.describe('gates and demo accounts', () => {
  for (const [path, role] of [
    ['/org/post', 'Organisation admin Ritika Sharma'],
    ['/volunteer/dashboard', 'Verified volunteer Aarav Sharma'],
    ['/volunteer/match', 'New volunteer'],
    ['/help', 'Community member Meena Devi'],
  ] as const) {
    test(`gate ${path} then demo login ${role}`, async ({ page }) => {
      await page.goto(path)
      await expect(page).toHaveURL(new RegExp(`login\\?next=${encodeURIComponent(path)}`))
      await page.getByRole('button', { name: role, exact: true }).click()
      await expect(page).toHaveURL(new RegExp(path))
    })
  }
  test('seeded verified volunteer deep-linking into the wizard is sent to sign-up', async ({
    page,
  }) => {
    await page.goto('/login')
    await page.getByRole('button', { name: 'Verified volunteer Aarav Sharma', exact: true }).click()
    for (const s of ['skills', 'review', 'done']) {
      await page.goto(`/create-profile/${s}`)
      await expect(page).toHaveURL(/signup$/)
    }
  })
})

test.describe('responsive and a11y', () => {
  for (const width of [375, 320]) {
    test(`no horizontal scroll at ${width}px on every wizard screen`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 })
      await signUpVolunteer(page)
      await patchProfile(page, FULL)
      for (const s of [...STEPS, 'review']) {
        await page.goto(`/create-profile/${s}`)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        const over = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        )
        expect(over, `${s} overflows at ${width}`).toBeLessThanOrEqual(0)
      }
      for (const p of ['/signup', '/signup/volunteer', '/signup/organisation', '/login']) {
        await page.goto(p)
        const over = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        )
        expect(over, `${p} overflows at ${width}`).toBeLessThanOrEqual(0)
      }
    })
  }
  test('no console errors or warnings on any onboarding screen', async ({ page }) => {
    const bad: string[] = []
    page.on('console', (m) => {
      if (['error', 'warning'].includes(m.type())) bad.push(`${m.type()}: ${m.text()}`)
    })
    page.on('pageerror', (e) => bad.push(`pageerror: ${e.message}`))
    await signUpVolunteer(page)
    await patchProfile(page, FULL)
    for (const s of [...STEPS, 'review']) {
      await page.goto(`/create-profile/${s}`)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    }
    await page.getByRole('button', { name: 'Submit profile' }).first().click()
    await expect(page).toHaveURL(/done/)
    await signUpOrg(page, 'o3@example.com')
    for (const s of ['details', 'causes', 'contact', 'review']) {
      await page.goto(`/org/setup/${s}`)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    }
    for (const p of ['/signup', '/signup/volunteer', '/signup/organisation', '/login'])
      await page.goto(p)
    expect(bad.filter((b) => !/favicon|Download the React DevTools/.test(b))).toEqual([])
  })
  test('errors expose aria-invalid + aria-describedby that resolves to the message', async ({
    page,
  }) => {
    await page.goto('/signup/volunteer')
    await page.getByRole('button', { name: 'Create my account' }).click()
    for (const l of ['First name', 'Last name']) {
      const el = page.getByLabel(l)
      await expect(el).toHaveAttribute('aria-invalid', 'true')
      const id = await el.getAttribute('aria-describedby')
      expect(id).toBeTruthy()
      await expect(page.locator(`#${id}`)).toContainText(/Enter/)
    }
  })
  test('keyboard-only: Enter advances and focus lands on the step heading', async ({ page }) => {
    await signUpVolunteer(page)
    await page.getByRole('button', { name: /Start, choose your cause/ }).focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/causes/)
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(page.locator(':focus')).toHaveClass(/ob-cause/)
  })
})

test.describe('input handling', () => {
  test('a pasted +91 mobile number keeps the real 10 digits', async ({ page }) => {
    await signUpVolunteer(page)
    await page.goto('/create-profile/location')
    await page.getByLabel(/Mobile number/).fill('+91 98765 43210')
    await expect(page.getByLabel(/Mobile number/)).toHaveValue('9876543210')
    await page.getByLabel(/Mobile number/).fill('09876543210')
    await expect(page.getByLabel(/Mobile number/)).toHaveValue('9876543210')
  })
  test('Enter in the custom skill box adds the skill', async ({ page }) => {
    await signUpVolunteer(page)
    await page.goto('/create-profile/skills')
    await page.getByLabel(/Add another skill/).fill('Gardening')
    await page.getByLabel(/Add another skill/).press('Enter')
    await expect(page.getByRole('button', { name: 'Gardening', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })
  test('emoji first names get a clean initials avatar', async ({ page }) => {
    await signUpVolunteer(page, 'emoji@example.com', '😀Sam', 'Roy')
    await patchProfile(page, FULL)
    await page.goto('/create-profile/review')
    const txt = await page.locator('.ob-avatar-initials').first().innerText()
    expect(txt).toBe('😀R')
  })
  for (const width of [375, 320]) {
    test(`unbroken very long content wraps at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 })
      await signUpVolunteer(page)
      await page.evaluate((k) => {
        const s = JSON.parse(localStorage.getItem(k)!)
        s.volunteers[s.activeVolunteerIndex].name = 'A'.repeat(200)
        localStorage.setItem(k, JSON.stringify(s))
      }, KEY)
      const long = (c: string, n: number) => c.repeat(n)
      await patchProfile(page, {
        ...FULL,
        headline: long('W', 80),
        bio: long('B', 1000),
        locality: long('L', 60),
        skills: [long('S', 30), long('T', 30)],
        activities: ['Teaching or tutoring'],
        experience: [
          {
            id: 'e1',
            title: long('R', 80),
            organisation: long('O', 80),
            place: long('P', 80),
            from: '2025-01',
            to: '',
            current: true,
            summary: long('Z', 300),
          },
        ],
        education: [
          {
            id: 'd1',
            school: long('C', 80),
            level: 'Class 12',
            field: long('F', 60),
            from: '2020',
            to: '2022',
          },
        ],
      })
      for (const s of ['review', 'experience', 'education', 'skills', 'headline', 'location']) {
        await page.goto(`/create-profile/${s}`)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        const over = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        )
        expect(over, `${s} overflows`).toBeLessThanOrEqual(0)
      }
    })
  }
})

test.describe('several accounts in one browser', () => {
  async function logIn(page: Page, email: string) {
    await page.goto('/login')
    await page.getByLabel('Email', { exact: true }).fill(email)
    await page.getByLabel('Password', { exact: true }).fill('longenough1')
    await page.getByRole('button', { name: 'Log in' }).click()
  }
  const active = (page: Page) =>
    page.evaluate((k) => {
      const s = JSON.parse(localStorage.getItem(k)!)
      const v = s.volunteers[s.activeVolunteerIndex ?? 59]
      return { name: v.name, live: v.profileLive, orgId: s.activeOrgId, count: s.volunteers.length }
    }, KEY)

  test('a second volunteer sign-up gets its own record and logging in switches back', async ({
    page,
  }) => {
    await signUpVolunteer(page, 'first@example.com', 'Priya', 'One')
    await patchProfile(page, FULL)
    await page.goto('/create-profile/review')
    await page.getByRole('button', { name: 'Submit profile' }).first().click()
    await expect(page).toHaveURL(/done/)
    const first = await active(page)
    expect(first).toMatchObject({ name: 'Priya One', live: true })

    await signUpVolunteer(page, 'second@example.com', 'Ravi', 'Two')
    await expect(page).toHaveURL(/create-profile\/start/)
    const second = await active(page)
    expect(second).toMatchObject({ name: 'Ravi Two', live: false, count: first.count + 1 })

    await logIn(page, 'first@example.com')
    await expect(page).toHaveURL(/volunteer\/dashboard/)
    expect(await active(page)).toMatchObject({ name: 'Priya One', live: true })

    await logIn(page, 'second@example.com')
    await expect(page).toHaveURL(/create-profile\/start/)
    expect(await active(page)).toMatchObject({ name: 'Ravi Two', live: false })

    // The seeded "New volunteer" demo account is untouched by either sign-up.
    await page.goto('/login')
    await page.getByRole('button', { name: 'New volunteer', exact: true }).click()
    expect((await active(page)).name).not.toMatch(/Priya|Ravi/)
  })

  test('logging in as an earlier organisation opens that organisation', async ({ page }) => {
    await signUpOrg(page, 'first.org@example.com')
    const firstOrg = (await active(page)).orgId
    await signUpOrg(page, 'second.org@example.com')
    const secondOrg = (await active(page)).orgId
    expect(secondOrg).not.toBe(firstOrg)
    await logIn(page, 'first.org@example.com')
    await expect(page).toHaveURL(/org\/setup/)
    expect((await active(page)).orgId).toBe(firstOrg)
  })
})

test('wizard start offers Saathi, which opens with the new volunteer record', async ({ page }) => {
  await signUpVolunteer(page, 'saathi.user@example.com', 'Neha', 'Saathi')
  await expect(page).toHaveURL(/create-profile\/start/)
  await page.screenshot({ path: 'test-results/start-step-desktop.png' })
  await page.setViewportSize({ width: 375, height: 800 })
  await page.screenshot({ path: 'test-results/start-step-mobile.png', fullPage: true })
  await page.getByRole('link', { name: /Let Saathi draft my profile/ }).click()
  await expect(page).toHaveURL(/volunteer\/onboarding/)
  const name = await page.evaluate((k) => {
    const s = JSON.parse(localStorage.getItem(k)!)
    return s.volunteers[s.activeVolunteerIndex].name
  }, KEY)
  expect(name).toBe('Neha Saathi')
  await page.screenshot({ path: 'test-results/saathi-from-start.png' })
})

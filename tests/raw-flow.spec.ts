import { test, expect } from './test'
import type { Page } from '@playwright/test'

// One long journey from a completely fresh browser (empty localStorage): a NEW organisation posts a
// project, NEW volunteers sign up, apply, the organisation confirms / declines / invites, the shift
// is checked in, hours are confirmed and the certificate verifies. No demo accounts, no seeded shortcuts.
// Screenshots go to test-results/raw-flow/ (untracked).
const SHOTS = 'test-results/raw-flow/'
let n = 0
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `${SHOTS}${String(++n).padStart(2, '0')}-${name}.png`, fullPage: true })
const clickNext = (page: Page, name: RegExp | string) => page.getByRole('button', { name }).click()

async function logOut(page: Page) {
  await page.getByRole('button', { name: /Account menu for/ }).click()
  await page.getByRole('menuitem', { name: 'Log out' }).click()
  await expect(page).toHaveURL(/login/)
}
async function logIn(page: Page, email: string) {
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Password', { exact: true }).fill('longenough1')
  await page.getByRole('button', { name: 'Log in' }).click()
}

/** Sign up and finish the whole profile wizard; the profile fits the "Barabanki SHG digital camp". */
async function newVolunteer(page: Page, first: string, last: string, email: string) {
  await page.goto('/signup/volunteer')
  await page.getByLabel('First name').fill(first)
  await page.getByLabel('Last name').fill(last)
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByLabel('Password', { exact: true }).fill('longenough1')
  await page.getByLabel('District').selectOption('Barabanki')
  await page.getByLabel(/agree to the SevaSetu terms/).check()
  await page.getByRole('button', { name: 'Create my account' }).click()
  await expect(page).toHaveURL(/create-profile\/start/)
  await clickNext(page, /Start, choose your cause/)
  await page.getByRole('button', { name: /Digital literacy/ }).click()
  await page.getByRole('button', { name: 'Teaching or tutoring' }).click()
  await clickNext(page, /Next, add your skills/)
  await page.getByRole('button', { name: 'Digital literacy', exact: true }).click()
  await clickNext(page, /Next, write a headline/)
  await page.getByLabel('Headline').fill('Helps women use UPI safely')
  await clickNext(page, /Next, add volunteering experience/)
  await page.getByRole('button', { name: 'Skip for now' }).first().click() // experience
  await page.getByRole('button', { name: 'Skip for now' }).first().click() // education
  await page.getByLabel('Add a language').selectOption('English')
  await page.getByRole('button', { name: 'Add language' }).click()
  await clickNext(page, /Next, write your bio/)
  await page
    .getByLabel('Your bio')
    .fill('I help women in my village use phones and UPI safely and I teach on weekends. '.repeat(2))
  await clickNext(page, /Next, set your availability/)
  await page.getByRole('button', { name: 'Sun' }).click()
  await page.getByRole('button', { name: /Morning/ }).click()
  await page.getByLabel('How far can you travel?').selectOption('30')
  await page.getByLabel('On-site').check()
  await clickNext(page, /Next, add your location/)
  await page.getByLabel('Your age').fill('21')
  await page.getByLabel('Area, town or village').fill('Fatehpur')
  await clickNext(page, /Next, preview your profile/)
  await page.getByRole('button', { name: 'Submit profile' }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: 'Your profile is live' })).toBeVisible()
}
/** The demo verifier step: until a volunteer is verified, organisations cannot confirm them. */
async function verifyVolunteer(page: Page) {
  await page.goto('/volunteer/onboarding')
  await page.getByRole('checkbox', { name: 'ID reviewed by demo verifier (simulated)', exact: true }).check()
  await page.getByRole('checkbox', { name: /College ID reviewed/ }).check()
  await page.getByRole('button', { name: /Confirm profile and demo verification/ }).click()
  await expect(page.getByText('Demo verification complete; profile saved')).toBeVisible()
}
async function applyToCamp(page: Page) {
  await page.goto('/projects')
  await page.getByRole('link', { name: /View project/ }).first().click()
  await expect(page.getByRole('heading', { name: 'Barabanki SHG digital camp' })).toBeVisible()
  await page.getByRole('button', { name: 'Apply for this shift' }).click()
  await expect(page.getByRole('button', { name: 'Application pending' })).toBeDisabled()
}

test('fresh browser: org posts, volunteers apply, org confirms, shift checked in, certificate verifies', async ({
  page,
}) => {
  test.setTimeout(420000)
  const problems: string[] = []
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(`console: ${m.text()}`)
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })

  // ---- 1. Landing -> sign up as a NEW organisation -> setup wizard -> dashboard
  await page.goto('/')
  await expect(page.getByRole('link', { name: /sign up|get started|join/i }).first()).toBeVisible()
  expect(await page.evaluate(() => localStorage.length)).toBeLessThanOrEqual(1)
  await shot(page, 'landing')
  await page.goto('/signup/organisation')
  await page.getByLabel('First name').fill('Meera')
  await page.getByLabel('Last name').fill('Kapoor')
  await page.getByLabel('Organisation name').fill('Gomti Seva Samiti')
  await page.getByLabel('Email', { exact: true }).fill('meera@gomti.org')
  await page.getByLabel('Password', { exact: true }).fill('longenough1')
  await page.getByLabel('District').selectOption('Barabanki')
  await page.getByLabel(/agree to the SevaSetu terms/).check()
  await shot(page, 'org-signup')
  await page.getByRole('button', { name: 'Create my account' }).click()
  await expect(page).toHaveURL(/org\/setup\/details/)
  await page.getByLabel('Kind of organisation').selectOption('Youth club')
  await page
    .getByLabel('What does your organisation do?')
    .fill('We run weekend reading circles and digital literacy camps for women in Barabanki.')
  await clickNext(page, /Next, choose your causes/)
  await page.getByRole('button', { name: /Digital literacy/ }).first().click()
  await clickNext(page, /Next, add a contact person/)
  await expect(page.getByLabel('Contact person')).toHaveValue('Meera Kapoor')
  await page.getByLabel('Their role').fill('Coordinator')
  await clickNext(page, /Next, review your organisation/)
  await expect(page.getByRole('heading', { name: 'Gomti Seva Samiti' })).toBeVisible()
  await shot(page, 'org-review')
  await clickNext(page, 'Create my organisation')
  await expect(page).toHaveURL(/org\/dashboard/)
  await expect(page.getByRole('heading', { name: 'Namaste, Meera' })).toBeVisible()
  await expect(page.getByText('You have no postings yet')).toBeVisible()
  await shot(page, 'org-dashboard-empty')

  // ---- 2. Post a project
  await page.goto('/org/post')
  await page
    .getByRole('textbox', { name: 'Message your assistant' })
    .fill('2-day digital literacy camp in Barabanki on 2027-01-10, Hindi, need 3 volunteers who know UPI and a first-aider')
  await page.getByRole('button', { name: 'Send message', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'AI draft, you confirm', exact: true })).toBeVisible()
  await expect(page.getByLabel('Project cause')).toHaveValue('Digital literacy')
  await page.getByLabel('Project title', { exact: true }).fill('Barabanki SHG digital camp')
  await page.getByLabel('Public venue / locality').fill('Fatehpur public community hall')
  await shot(page, 'org-post-draft')
  await page.getByLabel('I reviewed the venue, roles, dates and safety decisions.').check()
  await page.getByRole('button', { name: 'Confirm and publish project' }).click()
  await expect(page).toHaveURL(/org\/team\//)
  await expect(page.getByText('Project published locally')).toBeVisible()
  const teamUrl = page.url()
  const projectId = teamUrl.split('/').at(-1)!
  await page.goto('/org/dashboard')
  await expect(page.getByText('Barabanki SHG digital camp').first()).toBeVisible()
  await expect(page.getByText('You have no postings yet')).toHaveCount(0)
  await expect(page.getByText('Safer UPI for women')).toHaveCount(0)
  await shot(page, 'org-dashboard-with-project')
  // The organisation's own list shows only its project.
  await page.goto('/org/projects')
  await expect(page.getByText('Barabanki SHG digital camp').first()).toBeVisible()
  await shot(page, 'org-projects')
  await logOut(page)

  // ---- 3. NEW volunteer: blank record, wizard, verification
  await newVolunteer(page, 'Sunita', 'Verma', 'sunita@example.com')
  await expect(page.getByText('Barabanki SHG digital camp').first()).toBeVisible() // wizard result shows the org's new project
  await shot(page, 'vol-profile-live')
  const record = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.startsWith('sevasetu-community'))!
    const s = JSON.parse(localStorage.getItem(key)!)
    return s.volunteers.find((v: { email?: string }) => v.email === 'sunita@example.com')
  })
  expect(record.confirmedHours).toBe(0)
  expect(record.verified).toBe(false)
  expect(record.skills).toEqual(['Digital literacy']) // only what she entered
  expect(record.causes).toEqual(['Digital literacy'])
  expect(record.gender).toBe('other')
  await page.getByRole('link', { name: 'Go to your home' }).click()
  await expect(page).toHaveURL(/volunteer\/dashboard/)
  await expect(page.getByRole('heading', { name: 'Namaste, Sunita' })).toBeVisible()
  await expect(page.getByText('Verify to see your best matches')).toBeVisible()
  await shot(page, 'vol-dashboard-unverified')
  await verifyVolunteer(page)
  await page.goto('/volunteer/dashboard')
  await expect(page.getByText('Verified badge earned')).toBeVisible()
  await expect(page.getByText('Barabanki SHG digital camp').first()).toBeVisible()
  await shot(page, 'vol-dashboard-verified')

  // ---- 4. Find the project (filters + match) and apply
  await page.goto('/projects')
  await page.getByRole('button', { name: 'District: All districts', exact: true }).click()
  await page.getByRole('combobox', { name: 'Search district' }).fill('barabanki')
  await page.getByRole('option', { name: 'Barabanki', exact: true }).click()
  await expect(page.getByRole('button', { name: 'District: Barabanki', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Cause: All causes', exact: true }).click()
  await page.getByRole('option', { name: 'Digital literacy', exact: true }).click()
  await expect(page.locator('.project-card').filter({ hasText: 'Barabanki SHG digital camp' })).toHaveCount(1)
  await expect(page.locator('.project-card').filter({ hasText: 'Gomti Seva Samiti' })).toBeVisible()
  await shot(page, 'projects-filtered')
  await page.goto('/volunteer/match')
  await page
    .getByRole('textbox', { name: 'Message your assistant' })
    .fill('I am in Barabanki, digital literacy, Hindi, Sunday mornings, 30 km')
  await page.getByRole('button', { name: 'Send message', exact: true }).click()
  await expect(page.getByText('model: fixture/model')).toBeVisible()
  await expect(page.locator('.project-card h3').filter({ hasText: 'Barabanki SHG digital camp' })).toBeVisible() // her saved Sunday availability still counts
  await expect(page.locator('.score-bars').first()).toBeVisible()
  await shot(page, 'vol-match')
  await page.goto('/projects')
  await page.getByRole('button', { name: 'District: All districts', exact: true }).click()
  await page.getByRole('combobox', { name: 'Search district' }).fill('barabanki')
  await page.getByRole('option', { name: 'Barabanki', exact: true }).click()
  await page.locator('.project-card').filter({ hasText: 'Gomti Seva Samiti' }).getByRole('link', { name: /View project/ }).click()
  await expect(page.getByText('1 place per shift')).toBeVisible() // singular for the single first-aid place
  await page.getByRole('button', { name: 'Apply for this shift' }).click()
  await expect(page.getByRole('button', { name: 'Application pending' })).toBeDisabled()
  await shot(page, 'vol-applied')
  await page.goto('/volunteer/commitments')
  await expect(page.getByRole('heading', { name: 'Waiting for an answer' })).toBeVisible()
  await expect(page.getByText('Barabanki SHG digital camp')).toBeVisible()
  await logOut(page)

  // ---- a second volunteer applies too (the organisation will decline this one)
  await newVolunteer(page, 'Rohit', 'Singh', 'rohit@example.com')
  await verifyVolunteer(page)
  await applyToCamp(page)
  await logOut(page)

  // ---- 5. Organisation logs back in: session persists, badge, confirm, decline, invite
  await logIn(page, 'meera@gomti.org')
  await expect(page).toHaveURL(/org\/dashboard/)
  await expect(page.getByRole('heading', { name: 'Namaste, Meera' })).toBeVisible()
  await expect(page.getByText('2 volunteer applications are waiting for your reply.')).toBeVisible()
  const bell = page.getByRole('button', { name: /Notifications/ }).first()
  await expect(bell).toContainText('1') // one unseen reminder
  await bell.click()
  await expect(page.getByText('2 applications to review')).toBeVisible()
  await shot(page, 'org-notifications')
  await page.getByRole('button', { name: 'Close' }).first().click()
  await page.reload() // session survives a reload until logout
  await expect(page.getByRole('heading', { name: 'Namaste, Meera' })).toBeVisible()
  await shot(page, 'org-relogin')
  // Applicants are not offered again as "suggested volunteers".
  await expect(page.getByRole('button', { name: 'Invite Sunita Verma' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Invite Rohit Singh' })).toHaveCount(0)
  await page.goto(`/org/team/${projectId}`)
  await expect(page.getByText('Sunita Verma')).toBeVisible()
  await expect(page.getByText('Rohit Singh')).toBeVisible()
  await shot(page, 'org-team-applicants')
  const rohit = page.locator('article, .assignment-row, li, div').filter({ hasText: 'Rohit Singh' }).filter({ has: page.getByRole('button', { name: 'Decline application' }) }).last()
  await rohit.getByRole('button', { name: 'Decline application' }).click()
  await expect(page.getByText('Application declined')).toBeVisible()
  const sunita = page.locator('article, .assignment-row, li, div').filter({ hasText: 'Sunita Verma' }).filter({ has: page.getByRole('button', { name: 'Confirm application' }) }).last()
  await sunita.getByRole('button', { name: 'Confirm application' }).click()
  await expect(page.getByText('Application confirmed')).toBeVisible()
  await shot(page, 'org-confirmed-declined')
  // Invite another volunteer from the dashboard's suggestions.
  await page.goto('/org/dashboard')
  await page.getByRole('button', { name: /^Invite / }).first().click()
  await expect(page.getByText(/Invitation sent to/)).toBeVisible()
  await shot(page, 'org-invited')
  await logOut(page)

  // ---- 6. Volunteer logs back in: confirmation, check-in
  await logIn(page, 'sunita@example.com')
  await expect(page).toHaveURL(/volunteer\/dashboard/)
  await expect(page.getByText('Upcoming shifts')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Shift check-in' })).toBeVisible()
  await shot(page, 'vol-relogin-confirmed')
  await page.goto('/volunteer/commitments')
  await expect(page.getByRole('heading', { name: 'Confirmed shifts' })).toBeVisible()
  await page.getByRole('link', { name: 'Open check-in' }).first().click()
  await expect(page).toHaveURL(new RegExp(`check-in/${projectId}`))
  await page.getByRole('button', { name: 'Simulate scanning site QR' }).first().click()
  await expect(page.getByRole('button', { name: 'Checked in', exact: true })).toBeVisible()
  await shot(page, 'vol-checked-in')
  await logOut(page)
  // The declined volunteer has no confirmed shift.
  await logIn(page, 'rohit@example.com')
  await page.goto('/volunteer/commitments')
  await expect(page.getByText('No confirmed shifts yet')).toBeVisible()
  await shot(page, 'vol-declined')
  await logOut(page)

  // ---- organisation confirms impact -> certificate -> public verification
  await logIn(page, 'meera@gomti.org')
  await page.goto(`/org/project/${projectId}`)
  await expect(page.getByText('Sunita Verma')).toBeVisible()
  await expect(page.getByText('3 hours attended')).toBeVisible()
  await page
    .getByLabel('Organiser notes (people reached, what went well, next time)')
    .fill('40 women reached. Digital safety practice went well. Next time: more Awadhi speakers.')
  await expect(page.getByText(/ask the assistant below to summarise/)).toBeVisible()
  await page.getByRole('textbox', { name: 'Message your assistant' }).fill('Summarise attendance and impact')
  await page.getByRole('button', { name: 'Send message', exact: true }).click()
  await expect(page.getByText('model: fixture/model')).toBeVisible()
  await page.getByLabel('I confirm this attendance and the service hours.').check()
  await page.getByRole('button', { name: 'Confirm hours and issue certificates' }).click()
  await expect(page.getByRole('button', { name: 'Hours already confirmed' })).toBeDisabled()
  await shot(page, 'org-hours-confirmed')
  const cert = page.getByRole('link', { name: /Sunita Verma · 3 hours · Verify/ })
  const certId = (await cert.getAttribute('href'))!.split('/').at(-1)!
  await logOut(page)
  await logIn(page, 'sunita@example.com')
  await page.goto('/volunteer/dashboard')
  await expect(page.getByText('confirmed hours')).toBeVisible()
  await page.goto('/volunteer/certificates')
  await expect(page.getByText('Barabanki SHG digital camp').first()).toBeVisible()
  await shot(page, 'vol-certificates')
  await page.goto(`/verify/${certId}`)
  await expect(page.getByRole('heading', { name: 'Certificate verified' })).toBeVisible()
  await expect(page.locator('#certificate')).toContainText('Sunita Verma')
  await expect(page.locator('#certificate')).toContainText('3 confirmed service hours')
  await expect(page.locator('#certificate')).toContainText('Gomti Seva Samiti')
  await shot(page, 'certificate-verified')

  // ---- 7. Community help (demo community account: there is no community sign-up)
  await page.goto('/login')
  await page.getByRole('button', { name: /^Community member/ }).click()
  await expect(page).toHaveURL(/help/)
  await page
    .getByRole('textbox', { name: 'Message your assistant' })
    .fill('Help my mother apply for her pension online in Barabanki this Sunday morning at the public library help desk.')
  await page.getByRole('button', { name: 'Send message', exact: true }).click()
  await expect(page.getByRole('heading', { name: /Safe task draft/ })).toBeVisible()
  await page.getByLabel(/I agree to public-place or online support/).check()
  await page.getByRole('button', { name: 'Confirm help request' }).click()
  await expect(page.getByText('Help request confirmed locally. Volunteer response pending.')).toBeVisible()
  await shot(page, 'community-help')

  expect(problems).toEqual([])
})

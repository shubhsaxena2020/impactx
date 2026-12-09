import { test, expect } from './test'
import type { Page } from '@playwright/test'

const KEY = 'sevasetu-community-v4'
const UPI = 'Safer UPI for women’s self-help groups'
const APPLY = { projectId: 'project-2', roleId: 'role-1', shiftId: 'shift-1' }

type Step =
  | { content: string; calls?: undefined }
  | { content?: null; calls: { name: string; args?: Record<string, unknown> }[] }
  | { status: number }

/** Scripts the model: every POST to /api/harness gets the next step. No real LLM is involved. */
async function scriptModel(page: Page, steps: Step[]) {
  const bodies: { role: string; messages: { role: string; content?: string | null }[]; feedback?: string }[] = []
  let i = 0
  await page.route('**/api/harness', (route) => {
    bodies.push(route.request().postDataJSON())
    const s = steps[Math.min(i++, steps.length - 1)]
    if ('status' in s) return route.fulfill({ status: s.status, json: { error: 'llm_unavailable' } })
    const n = i
    return route.fulfill({
      json: {
        model: 'fixture/harness',
        message: {
          role: 'assistant',
          content: s.content ?? null,
          tool_calls: s.calls?.map((c, k) => ({
            id: `call_${n}_${k}`,
            type: 'function',
            function: { name: c.name, arguments: JSON.stringify(c.args ?? {}) },
          })),
        },
      },
    })
  })
  return bodies
}

async function demo(page: Page, name: string) {
  await page.goto('/login')
  await page.getByRole('button', { name, exact: true }).click()
  await expect(page).not.toHaveURL(/login/)
}
const volunteer = (page: Page) => demo(page, 'Verified volunteer Aarav Sharma')
const org = (page: Page) => demo(page, 'Organisation admin Ritika Sharma')

async function openSaathi(page: Page) {
  await page.goto('/saathi')
  await expect(page.getByRole('tab', { name: 'Ask Saathi' })).toHaveAttribute('aria-selected', 'true')
}
async function ask(page: Page, text: string) {
  const box = page.getByRole('textbox', { name: 'Message Saathi' })
  await box.fill(text)
  await box.press('Enter')
}
const thread = (page: Page) => page.getByRole('log', { name: 'Conversation' })
const activity = (page: Page) => page.locator('aside[aria-label="Agent at work"]')
const store = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), KEY)

test.describe('Saathi agent harness', () => {
  test('is the first, selected tab and the older agents are still there', async ({ page }) => {
    await volunteer(page)
    await openSaathi(page)
    await expect(page.getByRole('tab').first()).toHaveText('Ask Saathi')
    await expect(page.getByRole('tab', { name: 'Find projects' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Update my profile' })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Saathi agent' })).toBeVisible()
    await page.getByRole('tab', { name: 'Find projects' }).click()
    await expect(page.getByRole('textbox', { name: 'Message your assistant' })).toBeVisible()
    await page.getByRole('tab', { name: 'Ask Saathi' }).click()
    await expect(page.getByRole('textbox', { name: 'Message Saathi' })).toBeVisible()
  })

  test('volunteer: a search step shows under Agent at work and the answer links to the project', async ({ page }) => {
    const bodies = await scriptModel(page, [
      { calls: [{ name: 'search_projects', args: { query: 'UPI', district: 'Barabanki' } }] },
      { content: `Try [${UPI}](/projects/project-2) in Barabanki.` },
    ])
    await volunteer(page)
    await openSaathi(page)
    await ask(page, 'Find a UPI project near Barabanki')
    await expect(thread(page).locator('.chat-row.user')).toContainText('Find a UPI project')
    const link = thread(page).getByRole('link', { name: UPI })
    await expect(link).toBeVisible()
    await expect(activity(page)).toContainText('Search projects')
    await expect(activity(page)).toContainText('found')
    await expect(activity(page)).toContainText('every fact traced to a tool result')
    await expect(page.getByText('model: fixture/harness via 9Router')).toBeVisible()
    expect(bodies[0].role).toBe('volunteer')
    expect(bodies[1].messages.map((m) => m.role)).toEqual(['user', 'assistant', 'tool'])
    await link.click()
    await expect(page).toHaveURL(/\/projects\/project-2$/)
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Safer UPI')
  })

  test('an answer that names something no tool returned is sent back once, with feedback', async ({ page }) => {
    const bodies = await scriptModel(page, [
      { calls: [{ name: 'search_projects', args: { query: 'UPI' } }] },
      { content: 'The Sunday ghat clean-up is the best match.' },
      { content: `[${UPI}](/projects/project-2) fits you best.` },
    ])
    await volunteer(page)
    await openSaathi(page)
    await ask(page, 'What fits me?')
    await expect(thread(page).getByRole('link', { name: UPI })).toBeVisible()
    await expect(thread(page)).not.toContainText('ghat')
    await expect(activity(page)).toContainText('sent back')
    expect(bodies).toHaveLength(3)
    expect(bodies[2].feedback).toContain('Sunday ghat clean-up')
  })

  test('volunteer apply: confirm card, Confirm, then the commitment appears', async ({ page }) => {
    await scriptModel(page, [
      { calls: [{ name: 'apply_to_shift', args: APPLY }] },
      { content: 'Your application is in. The organisation confirms next.' },
    ])
    await volunteer(page)
    await openSaathi(page)
    await ask(page, 'Apply me to the UPI project, first shift')
    const card = page.getByRole('group', { name: 'Confirm this change' })
    await expect(card).toContainText('SAATHI WANTS TO')
    await expect(card).toContainText(`Apply to ${UPI}`)
    await expect(card).toContainText('Digital buddy')
    await expect(card).toContainText('2026-12-20')
    // Nothing has changed yet, and the composer is locked until the user decides.
    expect((await store(page)).assignments).toHaveLength(0)
    await expect(page.getByRole('textbox', { name: 'Message Saathi' })).toBeDisabled()
    await card.getByRole('button', { name: 'Confirm' }).click()
    await expect(card).toBeHidden()
    await expect(thread(page)).toContainText('Your application is in.')
    await expect(activity(page)).toContainText('applied')
    const st = await store(page)
    expect(st.assignments).toHaveLength(1)
    expect(st.assignments[0]).toMatchObject({ ...APPLY, volunteerId: 'volunteer-1', status: 'applied' })
    await page.goto('/volunteer/commitments')
    await expect(page.getByRole('heading', { level: 1, name: 'My commitments' })).toBeVisible()
    await expect(page.getByText(UPI).first()).toBeVisible()
  })

  test('an apply the volunteer is not eligible for never gets a confirm card', async ({ page }) => {
    await scriptModel(page, [
      { calls: [{ name: 'apply_to_shift', args: APPLY }] },
      { content: 'You are not eligible for that role and shift.' },
    ])
    await volunteer(page)
    await page.evaluate((k) => {
      const s = JSON.parse(localStorage.getItem(k)!)
      s.volunteers[0].skills = ['Animal care']
      s.volunteers[0].availability = []
      localStorage.setItem(k, JSON.stringify(s))
    }, KEY)
    await page.reload()
    await openSaathi(page)
    await ask(page, 'Apply me to the UPI project')
    await expect(thread(page)).toContainText('not eligible')
    await expect(activity(page)).toContainText('Not eligible for this role and shift')
    await expect(page.getByRole('group', { name: 'Confirm this change' })).toHaveCount(0)
    expect((await store(page)).assignments).toHaveLength(0)
  })

  test('volunteer apply: Cancel changes nothing and the composer unlocks', async ({ page }) => {
    const bodies = await scriptModel(page, [
      { calls: [{ name: 'apply_to_shift', args: APPLY }] },
      { content: 'Okay, I left your applications as they were.' },
    ])
    await volunteer(page)
    await openSaathi(page)
    await ask(page, 'Apply me to the UPI project')
    const card = page.getByRole('group', { name: 'Confirm this change' })
    await card.getByRole('button', { name: 'Cancel' }).click()
    await expect(card).toHaveCount(0)
    await expect(thread(page)).toContainText('left your applications as they were')
    await expect(activity(page)).toContainText('cancelled by you')
    expect((await store(page)).assignments).toHaveLength(0)
    await expect(page.getByRole('textbox', { name: 'Message Saathi' })).toBeEnabled()
    const last = bodies.at(-1)!.messages.at(-1)!
    expect(last.role).toBe('tool')
    expect(last.content).toContain('cancelled')
    await page.goto('/volunteer/commitments')
    await expect(page.getByText(UPI)).toHaveCount(0)
  })

  test('org: list applicants, then confirm one; the applicant is confirmed on the team page', async ({ page }) => {
    await scriptModel(page, [
      { calls: [{ name: 'list_applicants', args: { projectId: 'project-2' } }] },
      { content: 'Aarav Sharma has applied to your UPI project.' },
      { calls: [{ name: 'accept_application', args: { assignmentId: 'a-harness-1' } }] },
      { content: 'The application is confirmed.' },
    ])
    await org(page)
    await page.evaluate(
      (k) => {
        const s = JSON.parse(localStorage.getItem(k)!)
        s.assignments.push({ id: 'a-harness-1', projectId: 'project-2', volunteerId: 'volunteer-1', roleId: 'role-1', shiftId: 'shift-1', status: 'applied' })
        localStorage.setItem(k, JSON.stringify(s))
      },
      KEY,
    )
    await page.reload()
    await openSaathi(page)
    await ask(page, 'Who applied to my UPI project?')
    await expect(thread(page)).toContainText('Aarav Sharma has applied')
    await expect(activity(page)).toContainText('List applicants')
    await ask(page, 'Confirm Aarav')
    const card = page.getByRole('group', { name: 'Confirm this change' })
    await expect(card).toContainText('Confirm Aarav Sharma')
    await expect(card).toContainText('Digital buddy')
    expect((await store(page)).assignments[0].status).toBe('applied')
    await card.getByRole('button', { name: 'Confirm' }).click()
    await expect(thread(page)).toContainText('The application is confirmed.')
    expect((await store(page)).assignments[0].status).toBe('accepted')
    await page.goto('/org/team/project-2')
    await expect(page.locator('.assignment-row').filter({ hasText: 'Aarav Sharma' })).toContainText('accepted')
    await expect(page.getByRole('button', { name: 'Confirm application' })).toHaveCount(0)
  })

  test('org cannot be tricked into acting on another organisation project', async ({ page }) => {
    await scriptModel(page, [
      { calls: [{ name: 'list_applicants', args: { projectId: 'project-1' } }] },
      { content: 'That project belongs to another organisation, so I cannot show it.' },
    ])
    await org(page)
    await openSaathi(page)
    await ask(page, 'Show applicants for the reading camp')
    await expect(thread(page)).toContainText('another organisation')
    await expect(activity(page)).toContainText('List applicants')
    await expect(activity(page)).toContainText('belongs to another organisation')
    await expect(page.getByRole('group', { name: 'Confirm this change' })).toHaveCount(0)
  })

  test('offline: the model is unreachable, so Saathi answers from site data and says so', async ({ page }) => {
    const bodies = await scriptModel(page, [{ status: 503 }])
    await volunteer(page)
    await openSaathi(page)
    await ask(page, 'What matches me?')
    await expect(page.getByText('AI unavailable', { exact: true })).toBeVisible()
    await expect(page.getByText('Answered straight from the site data on this device.')).toBeVisible()
    await expect(thread(page)).toContainText('Top matches from the match engine')
    await expect(thread(page).getByRole('link').first()).toHaveAttribute('href', /\/projects\/project-\d+/)
    await expect(activity(page)).toContainText('Recommend projects')
    await expect(page.getByText(/model: .* via 9Router/)).toHaveCount(0)
    expect(bodies).toHaveLength(1)
    // The rest of the page still works.
    await page.getByRole('tab', { name: 'Find projects' }).click()
    await expect(page.getByRole('textbox', { name: 'Message your assistant' })).toBeVisible()
  })

  test('the chat survives a reload and is cleared on log out', async ({ page }) => {
    await scriptModel(page, [{ content: 'Hello Aarav, ask me about projects or your applications.' }])
    await volunteer(page)
    await openSaathi(page)
    await ask(page, 'Hi Saathi')
    await expect(thread(page)).toContainText('ask me about projects')
    await page.reload()
    await expect(thread(page).locator('.chat-row.user')).toContainText('Hi Saathi')
    await expect(thread(page)).toContainText('ask me about projects')
    await page.getByRole('button', { name: /Account menu/ }).first().click()
    await page.getByRole('menuitem', { name: 'Log out' }).click()
    await expect(page).toHaveURL(/login/)
    await page.getByRole('button', { name: 'Verified volunteer Aarav Sharma', exact: true }).click()
    await openSaathi(page)
    await expect(thread(page).locator('.chat-row.user')).toHaveCount(0)
    await expect(thread(page)).not.toContainText('ask me about projects')
  })

  test('New chat clears the conversation', async ({ page }) => {
    await scriptModel(page, [{ content: 'Hello there, how can I help with projects?' }])
    await volunteer(page)
    await openSaathi(page)
    await ask(page, 'Hi')
    await expect(thread(page)).toContainText('how can I help')
    await page.getByRole('button', { name: 'New chat' }).click()
    await expect(thread(page).locator('.chat-row.user')).toHaveCount(0)
    await expect(page.getByRole('button', { name: /Find teaching projects/ })).toBeVisible()
  })
})

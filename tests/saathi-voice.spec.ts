import { test, expect } from './test'
import type { Page } from '@playwright/test'

const KEY = 'sevasetu-community-v4'
const APPLY = { projectId: 'project-2', roleId: 'role-1', shiftId: 'shift-1' }

/** A fake microphone: each recognition start() "hears" the next queued phrase; an empty queue hears nothing. */
async function fakeVoice(page: Page, heard: string[]) {
  await page.addInitScript((phrases: string[]) => {
    const queue = [...phrases]
    const w = window as unknown as Record<string, unknown>
    w.__spoken = [] as string[]
    class FakeRec {
      lang = ''
      continuous = false
      interimResults = false
      maxAlternatives = 1
      onresult: ((e: unknown) => void) | null = null
      onerror: ((e: unknown) => void) | null = null
      onend: (() => void) | null = null
      onsoundstart: (() => void) | null = null
      start() {
        const text = queue.shift()
        setTimeout(() => {
          if (text) {
            const alt = { transcript: text, confidence: 0.9 }
            const result = Object.assign([alt], { isFinal: true })
            this.onresult?.({ resultIndex: 0, results: [result] })
          }
          this.onend?.()
        }, 150)
      }
      stop() {}
      abort() {}
    }
    w.SpeechRecognition = FakeRec
    w.webkitSpeechRecognition = FakeRec
    const synth = window.speechSynthesis
    synth.speak = (u: SpeechSynthesisUtterance) => {
      ;(w.__spoken as string[]).push(u.text)
      setTimeout(() => u.onend?.(new Event('end') as SpeechSynthesisEvent), 30)
    }
  }, heard)
  // Neural voice unavailable in tests: the device voice (faked above) is used.
  await page.route('**/api/tts**', (route) => route.fulfill({ status: 503, body: '' }))
}

async function scriptModel(page: Page, steps: ({ content: string } | { calls: { name: string; args?: object }[] })[]) {
  const bodies: { messages: { role: string; content?: string | null }[] }[] = []
  let i = 0
  await page.route('**/api/harness', (route) => {
    bodies.push(route.request().postDataJSON())
    const s = steps[Math.min(i++, steps.length - 1)]
    const n = i
    return route.fulfill({
      json: {
        model: 'fixture/harness',
        message: {
          role: 'assistant',
          content: 'content' in s ? s.content : null,
          tool_calls:
            'calls' in s
              ? s.calls.map((c, k) => ({ id: `call_${n}_${k}`, type: 'function', function: { name: c.name, arguments: JSON.stringify(c.args ?? {}) } }))
              : undefined,
        },
      },
    })
  })
  return bodies
}

async function volunteer(page: Page) {
  await page.goto('/login')
  await page.getByRole('button', { name: 'Verified volunteer Aarav Sharma', exact: true }).click()
  await expect(page).not.toHaveURL(/login/)
}
const spoken = (page: Page) => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken)

test.describe('Saathi voice', () => {
  test('the floating Talk to Saathi button opens Saathi hands-free', async ({ page }) => {
    await fakeVoice(page, [])
    await volunteer(page)
    await page.getByRole('link', { name: 'Talk to Saathi, hands-free' }).click()
    await expect(page).toHaveURL(/\/saathi\?voice=1/)
    await expect(page.getByRole('switch', { name: 'Hands-free' })).toBeChecked()
    await expect(page.getByRole('link', { name: 'Talk to Saathi, hands-free' })).toHaveCount(0)
  })

  test('mic: a spoken question is sent and the answer is read aloud', async ({ page }) => {
    await fakeVoice(page, ['Find teaching projects in Lucknow'])
    const bodies = await scriptModel(page, [{ content: 'Here are two teaching projects in Lucknow.' }])
    await volunteer(page)
    await page.goto('/saathi')
    await page.getByRole('button', { name: 'Speak to Saathi' }).click()
    await expect(page.getByRole('log', { name: 'Conversation' })).toContainText('Here are two teaching projects in Lucknow.')
    expect(bodies[0].messages.at(-1)).toMatchObject({ role: 'user', content: 'Find teaching projects in Lucknow' })
    await expect.poll(() => spoken(page)).toContain('Here are two teaching projects in Lucknow.')
  })

  test('hands-free: a confirm card is read out and a spoken "haan" confirms it', async ({ page }) => {
    await fakeVoice(page, ['Apply me to the UPI project, first shift', 'haan kar do'])
    await scriptModel(page, [{ calls: [{ name: 'apply_to_shift', args: APPLY }] }, { content: 'Your application is in.' }])
    await volunteer(page)
    await page.goto('/saathi?voice=1')
    await expect(page.getByRole('log', { name: 'Conversation' })).toContainText('Your application is in.')
    const st = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), KEY)
    expect(st.assignments).toHaveLength(1)
    expect(st.assignments[0]).toMatchObject({ ...APPLY, status: 'applied' })
    expect((await spoken(page)).some((t) => /say yes or no/i.test(t))).toBe(true)
  })

  test('hands-free: a spoken "no" cancels and nothing changes', async ({ page }) => {
    await fakeVoice(page, ['Apply me to the UPI project, first shift', 'no, cancel'])
    await scriptModel(page, [{ calls: [{ name: 'apply_to_shift', args: APPLY }] }, { content: 'Okay, I did not apply.' }])
    await volunteer(page)
    await page.goto('/saathi?voice=1')
    await expect(page.getByRole('log', { name: 'Conversation' })).toContainText('Okay, I did not apply.')
    const st = await page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), KEY)
    expect(st.assignments).toHaveLength(0)
  })
})

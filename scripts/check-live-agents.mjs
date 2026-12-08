// Run against an already-running Vite server on 5180. No credentials enter this process.
import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'

const browser = await chromium.launch({ headless: true })
try {
  for (const flow of [
    {
      agent: 'match',
      account: 'Learner Sneha Kapoor',
      path: '/learn/start',
      message:
        'I am in class 11 in Lucknow, want Python from scratch. Hindi is fine, I am free on weekend mornings and cannot pay.',
      tools: ['update_learner_profile', 'search_guides', 'score_guides', 'explain_match'],
    },
    {
      agent: 'group',
      account: 'Organization admin Ritika Sharma',
      path: '/org/groups',
      message:
        'Make 6 balanced groups from our current cohort. Mix levels, use shared free time, and flag decisions for me.',
      tools: ['parse_members', 'match_guides_for_cohort', 'make_groups', 'flag_for_review'],
    },
    {
      agent: 'onboarding',
      account: /New guide Shubh Kumar/,
      path: '/guide/onboarding',
      message:
        'I am Kavya Singh from Lucknow, a software engineer with 5 years of Python teaching. I teach beginners in Hindi and English, online on weekend mornings, for free sessions. I help learners build practical projects.',
      tools: ['draft_guide_profile', 'check_formalities'],
    },
  ].filter((flow) => !process.argv[2] || flow.agent === process.argv[2])) {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
      reducedMotion: 'reduce',
    })
    const page = await context.newPage()
    await page.goto('http://127.0.0.1:5180/login')
    await page.getByRole('button', { name: flow.account, exact: true }).click()
    await page.waitForURL((url) => !url.pathname.includes('login'))
    await page.goto(`http://127.0.0.1:5180${flow.path}`)
    await page.getByLabel('Message your assistant').fill(flow.message)
    const responsePromise = page.waitForResponse((r) => r.url().endsWith('/api/agent'), {
      timeout: 30000,
    })
    const start = Date.now()
    await page.getByRole('button', { name: 'Send message', exact: true }).click()
    const response = await responsePromise
    assert.equal(response.status(), 200, `${flow.agent} HTTP status`)
    const result = await response.json()
    assert.equal(result.offline, undefined)
    assert.equal(result.model, 'cc/claude-sonnet-5-5')
    const called = result.steps.map((s) => s.name)
    for (const name of flow.tools)
      assert.ok(called.includes(name), `${flow.agent}: missing ${name}`)
    if (flow.agent === 'match') {
      assert.equal(result.data.matches.length, 3)
      assert.equal(result.data.profile.budget, 0)
      for (const match of result.data.matches)
        assert.equal(
          match.score,
          Object.values(match.breakdown).reduce((a, b) => a + b, 0),
        )
    }
    if (flow.agent === 'group') {
      assert.equal(result.data.groups.length, 6)
      const assigned = result.data.groups.flatMap((g) => g.memberIds)
      assert.equal(assigned.length, 30)
      assert.equal(new Set(assigned).size, 30)
    }
    if (flow.agent === 'onboarding') {
      assert.ok(result.data.guideDraft.fields.subjects.includes('Python'))
      assert.ok(result.data.formalities.includes('Identity document'))
    }
    await page.locator('.agent-model').waitFor()
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.screenshot({
      path: `docs/screenshots/live-${flow.agent}-desktop.png`,
      fullPage: true,
    })
    console.log(
      JSON.stringify({
        agent: flow.agent,
        status: response.status(),
        ms: Date.now() - start,
        model: result.model,
        tools: called,
        reply: result.reply,
        scores: result.data.matches?.map((m) => m.score),
        groupSizes: result.data.groups?.map((g) => g.memberIds.length),
        issues: result.data.issues,
        confidence: result.data.guideDraft?.confidence,
      }),
    )
    await context.close()
  }
} finally {
  await browser.close()
}

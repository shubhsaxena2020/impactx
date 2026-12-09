import { describe, expect, it } from 'vitest'
import { fallbackReply, resumeTurn, runTurn, trim } from './run'
import type { ChatMsg, RunCtx, StepLog, Turn } from './run'
import { make } from './test-ctx'

type Step = { content?: string | null; tool_calls?: { name: string; args?: Record<string, unknown> }[] } | 'fail'
interface Sent {
  messages: ChatMsg[]
  feedback?: string
  role: string
}

/** A fake /api/harness: replays the scripted model steps in order and records every request body. */
function script(steps: Step[]) {
  const sent: Sent[] = []
  let i = 0
  const fetcher = (async (url: string, init: RequestInit) => {
    expect(url).toBe('/api/harness')
    sent.push(JSON.parse(String(init.body)))
    const s = steps[Math.min(i++, steps.length - 1)]
    if (s === 'fail') throw new TypeError('Failed to fetch')
    const message = {
      role: 'assistant',
      content: s.content ?? null,
      tool_calls: s.tool_calls?.map((c, n) => ({
        id: `call_${i}_${n}`,
        type: 'function',
        function: { name: c.name, arguments: JSON.stringify(c.args ?? {}) },
      })),
    }
    return new Response(JSON.stringify({ message, model: 'fake/model' }), { status: 200 })
  }) as unknown as typeof fetch
  return { fetcher, sent, calls: () => i }
}
function setup(role: 'volunteer' | 'org', steps: Step[], tweak?: Parameters<typeof make>[1]) {
  const m = make(role, tweak)
  const s = script(steps)
  const logged: StepLog[] = []
  const ctx: RunCtx = { ...m.ctx, fetcher: s.fetcher, onStep: (x) => logged.push(x) }
  // m.ctx has a state getter: keep it live rather than copying the value.
  Object.defineProperty(ctx, 'state', { get: () => m.box.state })
  return { ...m, ...s, ctx, logged }
}
const toolNames = (t: Turn) => t.steps.map((s) => s.name)

describe('runTurn', () => {
  it('runs a read-tool loop, then returns a fact-checked answer', async () => {
    const { ctx, sent, logged } = setup('volunteer', [
      { tool_calls: [{ name: 'search_projects', args: { query: 'reading camp' } }] },
      { content: 'Try [Foundational reading camp](/projects/project-1) in Bahraich.' },
    ])
    const turn = await runTurn([], 'find a reading camp', ctx)
    expect(turn.reply).toContain('/projects/project-1')
    expect(turn.checked).toBe('passed')
    expect(turn.offline).toBeUndefined()
    expect(turn.pending).toBeUndefined()
    expect(turn.model).toBe('fake/model')
    expect(toolNames(turn)).toEqual(['search_projects', 'fact_check'])
    expect(logged.map((s) => s.name)).toEqual(['search_projects', 'fact_check'])
    expect(turn.steps[0].summary).toMatch(/found/)
    // The second request carries the user message, the model's tool call and the tool result.
    expect(sent).toHaveLength(2)
    expect(sent[1].messages.map((m) => m.role)).toEqual(['user', 'assistant', 'tool'])
    expect(sent[1].role).toBe('volunteer')
    expect(turn.messages.at(-1)).toMatchObject({ role: 'assistant', content: turn.reply })
  })

  it('turns a tool error into a tool message the model can read', async () => {
    const { ctx, sent } = setup('volunteer', [
      { tool_calls: [{ name: 'get_project', args: { projectId: 'nope' } }] },
      { content: 'That project does not exist.' },
    ])
    const turn = await runTurn([], 'open nope', ctx)
    expect(turn.steps[0]).toMatchObject({ name: 'get_project', ok: false })
    expect(JSON.parse((sent[1].messages.at(-1) as { content: string }).content).error).toMatch(/No project/)
  })

  it('refuses a tool for the wrong role without crashing the loop', async () => {
    const { ctx } = setup('volunteer', [
      { tool_calls: [{ name: 'my_org_projects' }] },
      { content: 'I cannot show organisation projects.' },
    ])
    const turn = await runTurn([], 'show org projects', ctx)
    expect(turn.steps[0].ok).toBe(false)
    expect(turn.checked).toBe('passed')
  })

  it('stops at a write tool and returns a pending confirmation without running it', async () => {
    const args = { projectId: 'project-2', roleId: 'role-1', shiftId: 'shift-1' }
    const { ctx, box, calls } = setup('volunteer', [
      { tool_calls: [{ name: 'get_project', args: { projectId: 'project-2' } }] },
      { tool_calls: [{ name: 'apply_to_shift', args }] },
    ])
    const turn = await runTurn([], 'apply me to the UPI project', ctx)
    expect(turn.pending?.title).toContain('Safer UPI')
    expect(turn.pending?.call.function.name).toBe('apply_to_shift')
    expect(turn.pending?.lines.length).toBeGreaterThan(0)
    expect(turn.reply).toBeUndefined()
    expect(box.state.assignments).toHaveLength(0)
    expect(calls()).toBe(2)
  })

  it('does not stop for a write that cannot run: the error goes back to the model', async () => {
    const { ctx, sent } = setup('volunteer', [
      { tool_calls: [{ name: 'apply_to_shift', args: { projectId: 'project-2', roleId: 'role-9', shiftId: 'shift-1' } }] },
      { content: 'That role does not exist for this project.' },
    ])
    const turn = await runTurn([], 'apply', ctx)
    expect(turn.pending).toBeUndefined()
    expect(turn.steps[0]).toMatchObject({ name: 'apply_to_shift', ok: false })
    expect(sent[1].messages.at(-1)?.role).toBe('tool')
  })

  it('on a fact-check failure sends feedback once and accepts the rewrite', async () => {
    const { ctx, sent, logged } = setup('volunteer', [
      { tool_calls: [{ name: 'search_projects', args: { query: 'reading camp' } }] },
      { content: 'Try the Sunday ghat clean-up.' },
      { content: 'Try [Foundational reading camp](/projects/project-1).' },
    ])
    const turn = await runTurn([], 'something', ctx)
    expect(turn.checked).toBe('rewritten')
    expect(turn.reply).toContain('Foundational reading camp')
    expect(sent).toHaveLength(3)
    expect(sent[0].feedback).toBeUndefined()
    expect(sent[1].feedback).toBeUndefined()
    expect(sent[2].feedback).toContain('Sunday ghat clean-up')
    expect(logged.filter((s) => s.name === 'fact_check').map((s) => s.ok)).toEqual([false, true])
  })

  it('falls back to a data-built answer when the rewrite also fails the check', async () => {
    const { ctx, sent } = setup('volunteer', [
      { tool_calls: [{ name: 'search_projects', args: { query: 'reading camp' } }] },
      { content: 'Try the Sunday ghat clean-up.' },
      { content: 'Honestly, the Sunday ghat clean-up is best.' },
    ])
    const turn = await runTurn([], 'something', ctx)
    expect(turn.checked).toBe('fallback')
    expect(turn.offline).toBeUndefined()
    expect(sent).toHaveLength(3)
    expect(turn.reply).toContain('Found')
    expect(turn.reply).toContain('/projects/project-1')
    expect(turn.reply).not.toContain('ghat')
  })

  it('treats an empty answer as a failed check', async () => {
    const { ctx } = setup('volunteer', [{ content: '' }, { content: '' }])
    const turn = await runTurn([], 'hi', ctx)
    expect(turn.checked).toBe('fallback')
    expect(turn.reply).toBeTruthy()
  })

  it('answers from site data, marked offline, when the network fails', async () => {
    const { ctx, logged } = setup('volunteer', ['fail'])
    const turn = await runTurn([], 'what matches me?', ctx)
    expect(turn.offline).toBe(true)
    expect(turn.checked).toBe('fallback')
    expect(turn.reply).toMatch(/Top matches from the match engine|no recruiting project/)
    // The lookup it ran shows up as a step with an offline id so the pane can show the notice.
    expect(turn.steps[0].name).toBe('recommend_projects')
    expect(logged).toHaveLength(1)
  })

  it('offline for an org looks up its own projects', async () => {
    const { ctx } = setup('org', ['fail'])
    const turn = await runTurn([], 'status?', ctx)
    expect(turn.offline).toBe(true)
    expect(turn.steps[0].name).toBe('my_org_projects')
    expect(turn.reply).toContain('Safer UPI')
  })

  it('offline after a tool already ran reuses that tool result', async () => {
    const { ctx } = setup('volunteer', [{ tool_calls: [{ name: 'search_projects', args: { query: 'reading camp' } }] }, 'fail'])
    const turn = await runTurn([], 'find', ctx)
    expect(turn.offline).toBe(true)
    expect(turn.reply).toContain('Foundational reading camp')
    expect(toolNames(turn)).toEqual(['search_projects'])
  })

  it('treats a non-OK response as a failure', async () => {
    const m = make('volunteer')
    const ctx: RunCtx = { ...m.ctx, fetcher: (async () => new Response('{}', { status: 503 })) as unknown as typeof fetch }
    Object.defineProperty(ctx, 'state', { get: () => m.box.state })
    const turn = await runTurn([], 'hi', ctx)
    expect(turn.offline).toBe(true)
  })

  it('gives up after eight tool steps and answers from data', async () => {
    const { ctx, calls } = setup('volunteer', [{ tool_calls: [{ name: 'search_projects', args: { query: 'camp' } }] }])
    const turn = await runTurn([], 'loop forever', ctx)
    expect(calls()).toBe(8)
    expect(turn.checked).toBe('fallback')
    expect(turn.reply).toContain('Found')
  })

  it('keeps the earlier history in the request', async () => {
    const { ctx, sent } = setup('volunteer', [{ content: 'Hello there.' }])
    await runTurn([{ role: 'user', content: 'earlier' }, { role: 'assistant', content: 'earlier answer' }], 'next', ctx)
    expect(sent[0].messages.map((m) => (m as { content: string }).content)).toEqual(['earlier', 'earlier answer', 'next'])
  })
})

describe('resumeTurn', () => {
  const args = { projectId: 'project-2', roleId: 'role-1', shiftId: 'shift-1' }
  async function pendingApply() {
    const t = setup('volunteer', [
      { tool_calls: [{ name: 'apply_to_shift', args }] },
      { content: 'Done, the organisation will confirm next.' },
    ])
    const turn = await runTurn([], 'apply me', t.ctx)
    expect(turn.pending).toBeTruthy()
    return { ...t, turn }
  }

  it('approved: executes the write, records the action and continues the loop', async () => {
    const { ctx, turn, box, sent } = await pendingApply()
    const next = await resumeTurn(turn, true, ctx)
    expect(box.state.assignments).toHaveLength(1)
    expect(box.state.assignments[0]).toMatchObject({ ...args, volunteerId: 'volunteer-1', status: 'applied' })
    expect(next.actionsDone).toEqual(['apply_to_shift'])
    expect(next.pending).toBeUndefined()
    expect(next.reply).toBe('Done, the organisation will confirm next.')
    expect(next.checked).toBe('passed')
    expect(toolNames(next)).toEqual(['apply_to_shift', 'fact_check'])
    expect(next.steps[0]).toMatchObject({ ok: true, summary: 'applied' })
    const toolMsg = sent.at(-1)!.messages.at(-1) as { role: string; content: string }
    expect(toolMsg.role).toBe('tool')
    expect(JSON.parse(toolMsg.content).done).toBe('applied')
    // The original turn is not mutated.
    expect(turn.actionsDone).toEqual([])
    expect(turn.pending).toBeTruthy()
  })

  it('approved action claims are allowed in the final answer', async () => {
    const t = setup('volunteer', [
      { tool_calls: [{ name: 'apply_to_shift', args }] },
      { content: 'I have applied you to the shift.' },
    ])
    const turn = await runTurn([], 'apply me', t.ctx)
    const next = await resumeTurn(turn, true, t.ctx)
    expect(next.checked).toBe('passed')
  })

  it('claiming an action nobody confirmed is rejected', async () => {
    const t = setup('volunteer', [
      { tool_calls: [{ name: 'apply_to_shift', args }] },
      { content: 'I have applied you to the shift.' },
      { content: 'I have applied you to the shift.' },
    ])
    const turn = await runTurn([], 'apply me', t.ctx)
    const next = await resumeTurn(turn, false, t.ctx)
    expect(next.checked).toBe('fallback')
    expect(next.reply).not.toMatch(/I have applied/)
  })

  it('cancelled: nothing changes and the model is told not to retry', async () => {
    const { ctx, turn, box, sent, logged } = await pendingApply()
    const next = await resumeTurn(turn, false, ctx)
    expect(box.state.assignments).toHaveLength(0)
    expect(next.actionsDone).toEqual([])
    expect(next.steps[0]).toMatchObject({ summary: 'cancelled by you', ok: false })
    expect(logged.some((s) => s.summary === 'cancelled by you')).toBe(true)
    const toolMsg = sent.at(-1)!.messages.at(-1) as { content: string }
    expect(JSON.parse(toolMsg.content).cancelled).toMatch(/cancelled/)
    expect(next.reply).toBeTruthy()
  })

  it('approved but the action fails: the error is reported and no action is recorded', async () => {
    const t = setup('volunteer', [
      { tool_calls: [{ name: 'apply_to_shift', args }] },
      { content: 'The shift is no longer open.' },
    ])
    const turn = await runTurn([], 'apply me', t.ctx)
    // Someone else takes the place between the card and the click.
    t.box.state.assignments.push({ id: 'dup', projectId: 'project-2', volunteerId: 'volunteer-1', roleId: 'role-1', shiftId: 'shift-1', status: 'invited' })
    const next = await resumeTurn(turn, true, t.ctx)
    expect(next.actionsDone).toEqual([])
    expect(next.steps[0].ok).toBe(false)
    expect(next.reply).toBe('The shift is no longer open.')
  })

  it('later calls from the same model message are handled after the confirmed one', async () => {
    const t = setup('volunteer', [
      {
        tool_calls: [
          { name: 'apply_to_shift', args },
          { name: 'apply_to_shift', args: { ...args, shiftId: 'shift-2' } },
          { name: 'my_profile' },
        ],
      },
      { content: 'Applied once; ask again for the second.' },
    ])
    const turn = await runTurn([], 'apply to both', t.ctx)
    expect(turn.pending?.rest).toHaveLength(2)
    const next = await resumeTurn(turn, true, t.ctx)
    expect(t.box.state.assignments).toHaveLength(1)
    const toolMsgs = next.messages.filter((m) => m.role === 'tool').map((m) => JSON.parse((m as { content: string }).content))
    expect(toolMsgs).toHaveLength(3)
    expect(toolMsgs[1].skipped).toMatch(/One change at a time/)
    expect(toolMsgs[2].name).toBe('Aarav Sharma')
  })

  it('without a pending change it returns the turn as is', async () => {
    const t = setup('volunteer', [{ content: 'Hi.' }])
    const turn = await runTurn([], 'hi', t.ctx)
    expect(await resumeTurn(turn, true, t.ctx)).toBe(turn)
  })

  it('org: an approved accept_application confirms the applicant', async () => {
    const t = setup(
      'org',
      [{ tool_calls: [{ name: 'accept_application', args: { assignmentId: 'a1' } }] }, { content: 'Confirmed.' }],
      (s) => {
        s.assignments.push({ id: 'a1', projectId: 'project-2', volunteerId: 'volunteer-1', roleId: 'role-1', shiftId: 'shift-1', status: 'applied' })
      },
    )
    const turn = await runTurn([], 'accept Aarav', t.ctx)
    expect(turn.pending?.title).toBe('Confirm Aarav Sharma')
    await resumeTurn(turn, true, t.ctx)
    expect(t.box.state.assignments[0].status).toBe('accepted')
  })
})

describe('trim', () => {
  it('keeps the newest messages and always starts on a user message', () => {
    const msgs: ChatMsg[] = []
    for (let i = 0; i < 20; i++) {
      msgs.push({ role: 'user', content: `q${i}` })
      msgs.push({ role: 'assistant', content: `a${i}` })
    }
    const out = trim(msgs)
    expect(out.length).toBeLessThanOrEqual(24)
    expect(out[0].role).toBe('user')
    expect(out.at(-1)).toEqual(msgs.at(-1))
  })
  it('drops old exchanges when the request is too large, never splitting a tool call', () => {
    const big = 'x'.repeat(6500)
    const msgs: ChatMsg[] = []
    for (let i = 0; i < 8; i++) {
      msgs.push({ role: 'user', content: `q${i}` })
      msgs.push({ role: 'assistant', content: null, tool_calls: [{ id: `c${i}`, type: 'function', function: { name: 'search_projects', arguments: '{}' } }] })
      msgs.push({ role: 'tool', tool_call_id: `c${i}`, content: big })
    }
    const out = trim(msgs)
    expect(out[0].role).toBe('user')
    expect(JSON.stringify(out).length).toBeLessThanOrEqual(40000)
    expect(out.length).toBeLessThan(msgs.length)
  })
})

describe('fallbackReply', () => {
  it('says so when the match engine found nothing', () => {
    const m = make('volunteer')
    const turn: Turn = { messages: [{ role: 'tool', tool_call_id: 'x', content: JSON.stringify({ matches: [] }) }], steps: [], actionsDone: [] }
    expect(fallbackReply(turn, m.ctx)).toMatch(/no recruiting project/)
  })
  it('reports a done action and an error plainly', () => {
    const m = make('volunteer')
    const mk = (o: object): Turn => ({ messages: [{ role: 'tool', tool_call_id: 'x', content: JSON.stringify(o) }], steps: [], actionsDone: [] })
    expect(fallbackReply(mk({ done: 'applied' }), m.ctx)).toBe('Done: applied.')
    expect(fallbackReply(mk({ error: 'No project has id z.' }), m.ctx)).toBe('No project has id z.')
  })
  it('handles an unparsable tool message', () => {
    const m = make('volunteer')
    const turn: Turn = { messages: [{ role: 'tool', tool_call_id: 'x', content: '{"cut' }], steps: [], actionsDone: [] }
    expect(fallbackReply(turn, m.ctx)).toMatch(/could not finish/)
  })
})

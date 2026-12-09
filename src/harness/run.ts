// Saathi's loop in the browser: ask the model (through /api/harness, which calls 9Router) what to do,
// run read tools on the site's data at once, stop for the user's confirmation before any write, and
// check the final answer against what the tools returned.
import type { HarnessRequest } from './schema'
import { collectEvidence, harnessProblems } from './grounding'
import { describeWrite, isWrite, runTool, ToolError, TOOL_DEFS } from './tools'
import type { HarnessRole, ToolCtx } from './tools'

export type ChatMsg = HarnessRequest['messages'][number]
type Call = NonNullable<Extract<ChatMsg, { role: 'assistant' }>['tool_calls']>[number]
export interface StepLog {
  id: string
  name: string
  label: string
  summary: string
  ok: boolean
}
export interface Pending {
  call: Call
  title: string
  lines: string[]
  /** Other calls from the same model message that still need a result. */
  rest: Call[]
}
export interface Turn {
  messages: ChatMsg[]
  steps: StepLog[]
  pending?: Pending
  reply?: string
  model?: string
  checked?: 'passed' | 'rewritten' | 'fallback'
  offline?: boolean
  actionsDone: string[]
}
export interface RunCtx extends ToolCtx {
  name?: string
  page?: string
  lang?: 'en' | 'hi'
  onStep?: (s: StepLog) => void
  fetcher?: typeof fetch
}

export const LABEL: Record<string, string> = Object.fromEntries(
  TOOL_DEFS.map((t) => [t.name, t.name.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())]),
)
const MAX_STEPS = 8
const BUDGET = 40000

/** Keeps the request under the gate's size limit: drop whole old exchanges, never split a tool call. */
export function trim(messages: ChatMsg[]) {
  let out = messages.slice(-24)
  while (out.length > 1 && (JSON.stringify(out).length > BUDGET || out[0].role !== 'user')) out = out.slice(1)
  return out
}

function summarise(result: unknown): string {
  const r = result as Record<string, unknown>
  if (r && typeof r === 'object') {
    if ('error' in r) return String(r.error)
    if ('done' in r) return String(r.done)
    if (Array.isArray(r.results)) return `${r.total ?? r.results.length} found, showing ${r.results.length}`
    if (Array.isArray(r.matches)) return `${r.matches.length} ranked matches`
    if (Array.isArray(r.projects)) return `${r.projects.length} projects`
    if (Array.isArray(r.people)) return `${r.people.length} people`
    if (Array.isArray(r.commitments)) return `${r.commitments.length} commitments`
    if (Array.isArray(r.picks)) return `${r.picks.length} picks, ${(r.gaps as unknown[]).length} gaps`
    if ('title' in r) return String(r.title)
    if ('name' in r && 'skills' in r) return `${r.name}: ${(r.skills as string[]).length} skills, ${(r.availability as string[] | undefined)?.length ?? 0} free dates`
    if ('opened' in r) return `opened ${r.opened}`
  }
  return 'done'
}

function parseArgs(call: Call): Record<string, unknown> {
  try {
    const v = JSON.parse(call.function.arguments || '{}')
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {}
  } catch {
    return {}
  }
}

function toolMessage(call: Call, result: unknown): ChatMsg {
  return { role: 'tool', tool_call_id: call.id, content: JSON.stringify(result).slice(0, 6500) }
}

function execRead(call: Call, ctx: RunCtx, turn: Turn) {
  let result: unknown
  try {
    result = runTool(call.function.name, parseArgs(call), ctx)
  } catch (e) {
    result = { error: e instanceof ToolError ? e.message : 'The tool failed.' }
  }
  const step = {
    id: call.id,
    name: call.function.name,
    label: LABEL[call.function.name] ?? call.function.name,
    summary: summarise(result),
    ok: !(result && typeof result === 'object' && 'error' in result),
  }
  turn.steps.push(step)
  ctx.onStep?.(step)
  turn.messages.push(toolMessage(call, result))
}

/** Handles the calls of one model message. Stops at the first write and returns it for confirmation. */
function handleCalls(calls: Call[], ctx: RunCtx, turn: Turn): Pending | undefined {
  for (let i = 0; i < calls.length; i++) {
    const call = calls[i]
    if (!isWrite(call.function.name)) {
      execRead(call, ctx, turn)
      continue
    }
    try {
      const card = describeWrite(call.function.name, parseArgs(call), ctx.state, ctx.role)
      return { call, ...card, rest: calls.slice(i + 1) }
    } catch (e) {
      const result = { error: e instanceof ToolError ? e.message : 'That action cannot run.' }
      turn.steps.push({ id: call.id, name: call.function.name, label: LABEL[call.function.name], summary: result.error, ok: false })
      turn.messages.push(toolMessage(call, result))
    }
  }
  return undefined
}

function finishRest(rest: Call[], ctx: RunCtx, turn: Turn) {
  for (const call of rest)
    if (isWrite(call.function.name))
      turn.messages.push(toolMessage(call, { skipped: 'One change at a time: ask again for this one.' }))
    else execRead(call, ctx, turn)
}

async function post(body: HarnessRequest, fetcher: typeof fetch) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await fetcher('/api/harness', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(26000),
    })
    if (r.status === 429 && attempt === 0) {
      await new Promise((ok) => setTimeout(ok, 1500))
      continue
    }
    if (!r.ok) throw new Error(`harness_${r.status}`)
    return (await r.json()) as { message: Extract<ChatMsg, { role: 'assistant' }>; model: string }
  }
  throw new Error('busy')
}

/** A plain answer built from the last tool results, used when the model is unreachable or keeps failing the check. */
export function fallbackReply(turn: Turn, ctx: RunCtx): string {
  const last = [...turn.messages].reverse().find((m) => m.role === 'tool')
  if (!last) {
    // Nothing looked up yet: do the obvious lookup for this role so the answer still comes from data.
    const call: Call = {
      id: `offline_${Date.now()}`,
      type: 'function',
      function: { name: ctx.role === 'org' ? 'my_org_projects' : 'recommend_projects', arguments: '{}' },
    }
    execRead(call, ctx, turn)
    return fallbackReply(turn, ctx)
  }
  let data: Record<string, unknown>
  try {
    data = JSON.parse(last.content)
  } catch {
    return 'I could not finish that. Please try again.'
  }
  const link = (id: unknown, title: unknown) => `[${String(title)}](/projects/${String(id)})`
  if (Array.isArray(data.matches))
    return data.matches.length
      ? `Top matches from the match engine:\n${(data.matches as Record<string, unknown>[]).map((m) => `- ${link(m.projectId, m.title)}: ${m.score}/100, ${m.distanceKm} km`).join('\n')}`
      : 'The match engine found no recruiting project you are eligible for right now.'
  if (Array.isArray(data.results) && data.results.length && String((data.results[0] as { id?: unknown }).id).startsWith('kb:'))
    return (data.results as Record<string, unknown>[])
      .slice(0, 2)
      .map((c) => `${c.title}: ${c.text} (${c.id})`)
      .join('\n')
  if (Array.isArray(data.results) && data.results.length && 'title' in (data.results[0] as object))
    return `Found ${data.total} projects:\n${(data.results as Record<string, unknown>[]).map((p) => `- ${link(p.id, p.title)}, ${p.district}, ${p.cause}`).join('\n')}`
  if (Array.isArray(data.results))
    return data.results.length
      ? `Found ${data.total}:\n${(data.results as Record<string, unknown>[]).map((v) => `- ${v.name}, ${v.district}: ${(v.skills as string[]).join(', ')}`).join('\n')}`
      : 'Nothing on the site matches that.'
  if (Array.isArray(data.projects))
    return `${data.organisation ?? 'Your organisation'} has ${data.projects.length} projects:\n${(data.projects as Record<string, unknown>[]).map((p) => `- ${link(p.id, p.title)}: ${p.status}, ${p.applied} applied, ${p.confirmed} confirmed`).join('\n')}`
  if (Array.isArray(data.people))
    return `${data.project}: ${data.people.length} people.\n${(data.people as Record<string, unknown>[]).map((p) => `- ${p.name}: ${p.status}, ${p.role}, ${p.date}`).join('\n')}`
  if (Array.isArray(data.commitments))
    return data.commitments.length
      ? `Your commitments:\n${(data.commitments as Record<string, unknown>[]).map((c) => `- ${link(c.projectId, c.project)}: ${c.status}, ${c.date}`).join('\n')}`
      : 'You have no applications or invitations yet.'
  if ('done' in data) return `Done: ${data.done}.`
  if ('error' in data) return String(data.error)
  if ('title' in data && 'id' in data) return `${link(data.id, data.title)}: ${data.locality}, ${data.district}, ${data.status}.`
  return 'Here is what the site returned. Open the page for full details.'
}

async function loop(turn: Turn, ctx: RunCtx): Promise<Turn> {
  const fetcher = ctx.fetcher ?? fetch
  let feedback: string | undefined
  let rewritten = false
  for (let i = 0; i < MAX_STEPS; i++) {
    let out
    try {
      out = await post(
        { role: ctx.role, name: ctx.name, page: ctx.page, lang: ctx.lang, messages: trim(turn.messages), feedback },
        fetcher,
      )
    } catch {
      const reply = fallbackReply(turn, ctx)
      turn.messages.push({ role: 'assistant', content: reply })
      return { ...turn, reply, offline: true, checked: 'fallback' }
    }
    turn.model = out.model
    const m = out.message
    if (m.tool_calls?.length) {
      turn.messages.push({ role: 'assistant', content: m.content ?? null, tool_calls: m.tool_calls })
      const pending = handleCalls(m.tool_calls, ctx, turn)
      if (pending) return { ...turn, pending }
      continue
    }
    const text = (m.content ?? '').trim()
    const toolResults = turn.messages.filter((x) => x.role === 'tool').map((x) => x.content)
    const userText = turn.messages.filter((x) => x.role === 'user').map((x) => x.content).join('\n')
    const problems = text
      ? harnessProblems(text, collectEvidence(toolResults, userText), ctx.state, turn.actionsDone)
      : ['The answer was empty.']
    if (problems.length && !rewritten) {
      rewritten = true
      feedback = problems.slice(0, 4).join(' ')
      const step = { id: `check_${i}`, name: 'fact_check', label: 'Fact check', summary: `sent back: ${problems[0]}`, ok: false }
      turn.steps.push(step)
      ctx.onStep?.(step)
      continue
    }
    const reply = problems.length ? fallbackReply(turn, ctx) : text
    const step = {
      id: `check_${i}`,
      name: 'fact_check',
      label: 'Fact check',
      summary: problems.length ? 'failed twice, answered from the data directly' : 'every fact traced to a tool result',
      ok: !problems.length,
    }
    turn.steps.push(step)
    ctx.onStep?.(step)
    turn.messages.push({ role: 'assistant', content: reply })
    return { ...turn, reply, checked: problems.length ? 'fallback' : rewritten ? 'rewritten' : 'passed' }
  }
  const reply = fallbackReply(turn, ctx)
  turn.messages.push({ role: 'assistant', content: reply })
  return { ...turn, reply, checked: 'fallback' }
}

/** Starts a turn for a new user message. */
export function runTurn(history: ChatMsg[], text: string, ctx: RunCtx): Promise<Turn> {
  return loop({ messages: [...history, { role: 'user', content: text.slice(0, 4000) }], steps: [], actionsDone: [] }, ctx)
}

/** Continues a turn after the user confirmed or cancelled the pending change. */
export function resumeTurn(turn: Turn, approved: boolean, ctx: RunCtx): Promise<Turn> {
  const { pending } = turn
  if (!pending) return Promise.resolve(turn)
  const next: Turn = { ...turn, pending: undefined, messages: [...turn.messages], steps: [...turn.steps], actionsDone: [...turn.actionsDone] }
  let result: unknown
  if (!approved) result = { cancelled: 'The user cancelled this change. Do not retry it unless they ask.' }
  else
    try {
      result = runTool(pending.call.function.name, parseArgs(pending.call), ctx)
      next.actionsDone.push(pending.call.function.name)
    } catch (e) {
      result = { error: e instanceof Error ? e.message : 'The change failed.' }
    }
  const step = {
    id: pending.call.id,
    name: pending.call.function.name,
    label: LABEL[pending.call.function.name],
    summary: approved ? summarise(result) : 'cancelled by you',
    ok: approved && !(result && typeof result === 'object' && 'error' in result),
  }
  next.steps.push(step)
  ctx.onStep?.(step)
  next.messages.push(toolMessage(pending.call, result))
  finishRest(pending.rest, ctx, next)
  return loop(next, ctx)
}

export type { HarnessRole }

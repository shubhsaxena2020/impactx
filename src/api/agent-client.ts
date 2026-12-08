import { agentRequestSchema } from './agent-schema'
import type { AgentRequest, AgentResponse } from './agent-schema'
import { execute, prepare, toResponse, withNotes } from './agent-core'
export function offlineAgent(request: AgentRequest): AgentResponse {
  const prep = prepare(request)
  const exec = execute(prep, null)
  const reply = withNotes(exec.question ?? exec.fallback, exec, prep.lang)
  return toResponse(
    prep,
    exec,
    reply,
    'deterministic reply (offline)',
    'deterministic offline engine',
    true,
  )
}
export async function requestAgent(input: AgentRequest): Promise<AgentResponse> {
  const request = agentRequestSchema.parse(input)
  let busy = false
  try {
    const post = () =>
      fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(18000),
      })
    let r = await post()
    if (r.status === 429) {
      // Busy, not down: wait a moment and try once more before using the offline agent.
      await new Promise((done) => setTimeout(done, 1500))
      r = await post()
      busy = r.status === 429
    }
    if (!r.ok) throw new Error('unavailable')
    const value = await r.json()
    if (
      typeof value.reply !== 'string' ||
      !Array.isArray(value.steps) ||
      !value.data ||
      typeof value.model !== 'string'
    )
      throw new Error('invalid')
    return value
  } catch {
    const offline = offlineAgent(request)
    return busy
      ? {
          ...offline,
          notice:
            'The assistant is busy right now. Showing the offline demo agent; try again in a moment.',
        }
      : offline
  }
}

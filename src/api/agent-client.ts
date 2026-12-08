import { agentRequestSchema } from './agent-schema'
import type { AgentRequest, AgentResponse, AgentStep } from './agent-schema'
import { createWorkbench, extractFields, extractProfile } from './agent-tools'
export function offlineAgent(request: AgentRequest): AgentResponse {
  const w = createWorkbench(request.context)
  const source = request.messages.filter((m) => m.role === 'user').at(-1)?.content ?? ''
  const steps: AgentStep[] = [
    {
      kind: 'thought',
      name: 'Plan',
      input: null,
      summary: 'Read your current draft, run the relevant tools, then check safety and evidence.',
      ms: 0,
    },
  ]
  function run(name: string, fn: () => { summary: string }) {
    const t = performance.now()
    const r = fn()
    steps.push({
      kind: 'tool',
      name,
      input: null,
      summary: r.summary,
      ms: Math.max(1, Math.round(performance.now() - t)),
    })
  }
  if (request.agent === 'project') run('draft_project', () => w.draftProject(extractFields(source)))
  if (request.agent === 'team') run('build_balanced_team', () => w.team(source))
  if (request.agent === 'match' || request.agent === 'onboarding') {
    run('update_volunteer_profile', () => w.updateProfile(extractProfile(source)))
    if (request.agent === 'match') run('search_and_score_projects', () => w.match())
    else run('check_formalities', () => w.formalities())
  }
  if (request.agent === 'impact') run('summarise_attendance', () => w.impact())
  if (request.agent === 'help') {
    const f = extractFields(source)
    run('draft_safe_help', () =>
      w.help({
        what: request.messages.filter((m) => m.role === 'user')[0]?.content,
        ...(f.district ? { district: f.district } : {}),
      }),
    )
  }
  run('check_safety', () => w.safety())
  steps.push({
    kind: 'thought',
    name: 'Check',
    input: null,
    summary:
      'Results use catalogue IDs and deterministic checks. Review defaults, gaps and decisions before confirming.',
    ms: 0,
  })
  const hindi = /[\u0900-\u097F]/.test(request.messages.at(-1)?.content ?? '')
  const hinglish = /\b(mujhe|chahiye|karo|paas|madad|hai|karna|batao)\b/i.test(
    request.messages.at(-1)?.content ?? '',
  )
  return {
    reply:
      w.data.question ??
      (hindi
        ? 'आपका मसौदा तैयार है। नीचे वास्तविक टूल के परिणाम, समय और सुरक्षा की जाँच देखें। डिफ़ॉल्ट और अधूरी जगहों की पुष्टि करें।'
        : hinglish
          ? 'Aapka draft taiyar hai. Neeche tool ke results, score aur safety checks dekhiye. Defaults aur khali roles confirm kijiye.'
          : 'Your tool-backed draft is ready. Review the evidence, defaults and open decisions below. Nothing is published or confirmed until you choose.'),
    steps,
    data: w.data,
    model: 'deterministic offline engine',
    offline: true,
  }
}
export async function requestAgent(input: AgentRequest): Promise<AgentResponse> {
  const request = agentRequestSchema.parse(input)
  try {
    const r = await fetch('/api/agent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(26000),
    })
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
    return offlineAgent(request)
  }
}

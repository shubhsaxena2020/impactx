import { agentRequestSchema } from './agent-schema'
import type { AgentRequest, AgentResponse, AgentStep } from './agent-schema'
import {
  createWorkbench,
  extractOfflineProfile,
  missingPreferences,
  questionFor,
} from './agent-tools'
import type { Guide, GuideFormalities } from './types'

export function offlineAgent(request: AgentRequest, guides?: Guide[]): AgentResponse {
  const work = createWorkbench(request.context ?? {}, guides)
  const source = request.messages
    .filter((m) => m.role === 'user')
    .map((m) => m.content)
    .join('\n')
  const steps: AgentStep[] = []
  function run<T extends { summary?: string }>(name: string, input: unknown, fn: () => T) {
    const start = performance.now()
    const result = fn()
    steps.push({
      kind: 'tool',
      name,
      input,
      summary: result.summary ?? 'Ready for review.',
      ms: Math.max(1, Math.round(performance.now() - start)),
    })
    return result
  }
  let reply = ''
  if (request.agent === 'match') {
    const fields = extractOfflineProfile(source)
    const last = request.messages.at(-1)?.content.trim() ?? ''
    const previous = request.messages.at(-2)?.content ?? ''
    if (/budget|rupees/i.test(previous) && /^\d+$/.test(last)) fields.budget = Number(last)
    run('update_learner_profile', fields, () => work.updateProfile(fields))
    const missing = missingPreferences(work.data.profile ?? {})
    if (missing.length) {
      reply = questionFor(missing)
      run('ask_learner', { question: reply }, () => work.askLearner(reply))
    } else {
      run('search_guides', {}, () => work.searchGuides())
      run('score_guides', {}, () => work.scoreGuides())
      for (const match of work.data.matches ?? [])
        run('explain_match', { guideId: match.guide.id }, () => work.explainMatch(match.guide.id))
      reply =
        'I compared your preferences with the verified catalogue using the offline scoring engine. Review your top three below, including any schedule or budget tradeoffs. You choose who to contact.'
    }
  } else if (request.agent === 'group') {
    run('parse_members', {}, () => work.parseMembers(source.includes('@') ? source : ''))
    run('match_guides_for_cohort', {}, () => work.matchCohort())
    const count = Number(
      source.match(/(?:into|make|create)\s+(\d+)\s+(?:balanced\s+)?groups/i)?.[1] ??
        request.context?.cohort?.count ??
        6,
    )
    run('make_groups', { count }, () => work.groupMembers(Math.max(1, Math.min(100, count))))
    run('flag_for_review', {}, () => work.flagReview())
    reply =
      'Your offline draft uses real member records and the balanced grouping engine. Review the groups and the decisions below, move people if needed, then confirm to create them.'
  } else if (request.context?.learner) {
    const result = run('brief_for_guide', {}, () => work.briefGuide())
    reply = result.brief
  } else {
    const profile = extractOfflineProfile(source)
    const fields: Partial<GuideFormalities> = { bio: source.slice(0, 4000) }
    if (profile.goal) {
      fields.subjects = [profile.goal]
      fields.title = `${profile.goal} guide`
    }
    if (profile.level) fields.levels = [profile.level]
    if (profile.language) fields.languages = [profile.language]
    if (profile.availability) fields.availability = profile.availability
    if (profile.budget !== undefined) fields.rate = profile.budget
    if (profile.city) fields.city = profile.city
    const name = source.match(/(?:my name is|I am|I'm)\s+([A-Z][a-z]+(?: [A-Z][a-z]+)?)/)?.[1]
    if (name) fields.name = name
    run('draft_guide_profile', {}, () =>
      work.draftGuide(
        fields,
        Object.fromEntries(
          Object.keys(fields).map((k) => [k, k === 'title' || k === 'bio' ? 'medium' : 'high']),
        ),
      ),
    )
    run('check_formalities', {}, () => work.checkFormalities())
    reply =
      'AI draft, you confirm. This is an offline draft extracted with simple rules. Review the confidence labels and edit every field before applying it. Identity verification still needs your documents.'
  }
  return { reply, steps, data: work.data, model: 'deterministic offline engine', offline: true }
}

export async function requestAgent(input: AgentRequest, guides: Guide[]): Promise<AgentResponse> {
  const catalogue = guides
    .filter((g) => g.verified && g.published)
    .map(
      ({
        id,
        name,
        title,
        city,
        bio,
        subjects,
        levels,
        languages,
        availability,
        rate,
        rating,
        reviewCount,
        sessions,
        verified,
        published,
        mode,
        color,
      }) => ({
        id,
        name,
        title,
        city,
        bio,
        subjects,
        levels,
        languages,
        availability,
        rate,
        rating,
        reviewCount,
        sessions,
        verified: verified as true,
        published: published as true,
        mode,
        color,
      }),
    )
  const request = agentRequestSchema.parse({ ...input, context: { ...input.context, catalogue } })
  try {
    const response = await fetch('/api/agent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(26000),
    })
    if (!response.ok) throw new Error('agent_unavailable')
    const result = (await response.json()) as AgentResponse
    if (
      !result ||
      typeof result.reply !== 'string' ||
      !Array.isArray(result.steps) ||
      !result.data ||
      typeof result.model !== 'string'
    )
      throw new Error('invalid_response')
    return result
  } catch {
    return offlineAgent(request, guides)
  }
}

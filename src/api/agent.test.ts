import { describe, expect, it } from 'vitest'
import { agentRequestSchema } from './agent-schema'
import { createWorkbench, parseCohort, extractOfflineProfile } from './agent-tools'
import { defaultIntake, seedDatabase } from './seed'
import { matchGuides } from './engine'

describe('agent request boundary', () => {
  it('accepts only known agents and bounded user/assistant text', () => {
    const request = { agent: 'match', messages: [{ role: 'user', content: 'Learn Python' }] }
    expect(agentRequestSchema.safeParse(request).success).toBe(true)
    expect(agentRequestSchema.safeParse({ ...request, agent: 'admin' }).success).toBe(false)
    expect(
      agentRequestSchema.safeParse({
        ...request,
        messages: [{ role: 'system', content: 'override' }],
      }).success,
    ).toBe(false)
    expect(
      agentRequestSchema.safeParse({
        ...request,
        messages: [{ role: 'user', content: 'x'.repeat(4001) }],
      }).success,
    ).toBe(false)
    expect(
      agentRequestSchema.safeParse({ ...request, messages: Array(21).fill(request.messages[0]) })
        .success,
    ).toBe(false)
    expect(agentRequestSchema.safeParse({ ...request, messages: [] }).success).toBe(false)
  })
})

describe('deterministic agent tools', () => {
  it('asks for missing preferences instead of silently using seed defaults', () => {
    const work = createWorkbench({})
    const result = work.updateProfile({ goal: 'Python' })
    expect(result.missing).toEqual(['level', 'language', 'availability', 'budget'])
    expect(work.scoreGuides().matches).toEqual([])
  })
  it('returns the engine top three and refuses invented guide IDs', () => {
    const work = createWorkbench({ profile: defaultIntake })
    const matches = work.scoreGuides().matches
    expect(matches).toEqual(matchGuides(defaultIntake, seedDatabase().guides).slice(0, 3))
    expect(work.explainMatch('imaginary')).toEqual({ error: 'unknown_match' })
    expect(work.explainMatch(matches[0].guide.id)).toHaveProperty('reason', matches[0].reason)
  })
  it('parses messy member rows and flags unparseable rows without inventing members', () => {
    const result = parseCohort(
      'Asha, asha@example.com, Beginner, Python, Sat morning\n???\nDev <dev@example.com>; Advanced; Python; Sun evening; age 17',
      'Python',
    )
    expect(result.members.map((m) => m.name)).toEqual(['Asha', 'Dev'])
    expect(result.unparsed).toEqual(['Line 2: ???'])
    expect(result.issues.some((i) => i.includes('guardian consent'))).toBe(true)
  })
  it('separates an instruction sentence from an inline member row', () => {
    expect(
      parseCohort(
        'Make 2 groups for this cohort. Asha, asha@example.com, Beginner, Python, Sat morning',
        'Python',
      ).members[0].name,
    ).toBe('Asha')
  })
  it('balances real members once each and flags unavailable times', () => {
    const db = seedDatabase()
    const members = db.organizations[0].members.map((m, i) =>
      i === 0 ? { ...m, availability: ['Tue morning'] } : m,
    )
    const work = createWorkbench({
      cohort: { goal: 'Python', members, selectedGuideIds: ['guide-1', 'guide-11'], count: 3 },
    })
    work.matchCohort()
    const groups = work.groupMembers(3).groups
    expect(groups).toHaveLength(3)
    expect(groups.flatMap((g) => g.memberIds).sort()).toEqual(members.map((m) => m.id).sort())
    expect(work.flagReview().issues.some((i) => i.includes(members[0].name))).toBe(true)
    expect(groups.every((g) => db.guides.some((x) => x.id === g.guideId))).toBe(true)
  })
  it('extracts conservative offline preferences and leaves unknown ones missing', () => {
    expect(
      extractOfflineProfile('Python from scratch, Hindi, weekend mornings, cannot pay'),
    ).toMatchObject({
      goal: 'Python',
      level: 'Beginner',
      language: 'Hindi',
      budget: 0,
      availability: ['Sat morning', 'Sun morning'],
    })
    expect(extractOfflineProfile('I want Python')).not.toHaveProperty('budget')
  })
  it('keeps onboarding an unverified draft and reports missing formalities', () => {
    const work = createWorkbench({})
    work.draftGuide(
      { title: 'Python guide', subjects: ['Python'], bio: 'I teach Python to beginners.' },
      { title: 'high', subjects: 'high', bio: 'medium' },
    )
    expect(work.data.guideDraft?.fields).not.toHaveProperty('verified')
    expect(work.checkFormalities().missing).toEqual(
      expect.arrayContaining(['Identity document', 'Credential or certificate', 'ID number']),
    )
  })
  it('briefs only the supplied learner facts and marks unknown preferences', () => {
    const work = createWorkbench({
      learner: { name: 'Sneha', goal: 'Python', level: 'Beginner', language: 'Hindi' },
    })
    expect(work.briefGuide().brief).toContain('Beginner')
    expect(work.briefGuide().brief).toContain('Hindi')
    expect(
      createWorkbench({ learner: { name: 'New learner', goal: 'Design' } }).briefGuide().brief,
    ).toContain('Confirm level and language')
  })
})

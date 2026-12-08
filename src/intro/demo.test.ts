import { describe, expect, it } from 'vitest'
import { projects, volunteers, organisations, freshState } from '../community/seed'
import { agentExamples, demoCounts, runExample } from './demo'

describe('intro read-only agent demonstrations', () => {
  it('derives demo counters directly from the seed catalogue', () => {
    expect(demoCounts).toEqual({ projects: projects.length, volunteers: volunteers.length, organisations: organisations.length, districts: new Set(projects.map((p) => p.district)).size })
  })
  it('runs all five actual engines with plan, tool and safety evidence', () => {
    for (const agent of agentExamples) {
      const result = runExample(agent.id)
      expect(result.offline).toBe(true)
      expect(result.steps[0].name).toBe('Plan')
      expect(result.steps.some((s) => s.kind === 'tool')).toBe(true)
      expect(result.steps.some((s) => s.name === 'check_safety')).toBe(true)
      expect(result.steps.at(-2)?.name).toBe('Check')
      expect(result.steps.at(-1)?.name).toBe('Reply check')
    }
  })
  it('keeps participant numbers separate from staffing and leaves decisions open', () => {
    const draft = runExample('project').data.projectDraft!
    expect(draft.project.roles[0].count).toBe(3)
    expect(draft.project.roles.some((r) => r.skills.includes('First aid'))).toBe(true)
    expect(draft.project.roles.every((r) => !r.womenOnly)).toBe(true)
    expect(draft.decisions.length).toBeGreaterThan(0)
    expect(draft.project.shifts).toHaveLength(2)
  })
  it('does not fabricate attendance or mutate the seeded catalogue', () => {
    const before = freshState()
    for (const a of agentExamples) runExample(a.id)
    expect(runExample('impact').data.impact?.hours).toBe(0)
    expect(freshState()).toEqual(before)
  })
  it('shows only eligible catalogue matches whose scores equal their breakdowns', () => {
    const matches = runExample('match').data.matches!
    expect(matches.length).toBeGreaterThan(0)
    for (const match of matches) {
      expect(projects.some((p) => p.id === match.projectId)).toBe(true)
      expect(match.score).toBe(Object.values(match.breakdown).reduce((n, x) => n + x, 0))
    }
  })
})

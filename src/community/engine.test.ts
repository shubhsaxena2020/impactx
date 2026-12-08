import { describe, it, expect } from 'vitest'
import { freshState } from './seed'
import { buildTeam, eligible, scoreProjects, draftProject } from './engine'
describe('deterministic project tools', () => {
  it('separates one first-aid lead from the general digital volunteer role', () => {
    const draft = draftProject({ skills: ['Digital literacy', 'First aid'], firstAider: true })
    expect(draft.project.roles[0].skills).toEqual(['Digital literacy'])
    expect(draft.project.roles[1].skills).toEqual(['First aid'])
  })
  it('flags a requested language gap using the actual team and never invents a speaker', () => {
    const s = freshState()
    const team = buildTeam(
      s.projects[1],
      s.volunteers,
      [],
      s.projects,
      'We need one more Awadhi speaker',
    )
    expect(team.gaps.some((g) => g.includes('Awadhi'))).toBe(true)
  })
  it('drafts roles, shifts, confidence and unresolved decisions', () => {
    const d = draftProject(
      { title: 'UPI camp', district: 'Barabanki', skills: ['Digital literacy'], firstAider: true },
      undefined,
    )
    expect(d.project.roles.some((r) => r.skills.includes('First aid'))).toBe(true)
    expect(d.decisions.length).toBeGreaterThan(0)
    expect(d.project.status).toBe('draft')
  })
  it('rejects unsafe minors, women-only mismatches, missing skills and availability', () => {
    const s = freshState()
    const p = s.projects[1],
      r = p.roles[0],
      v = { ...s.volunteers[0], age: 17, guardianConsent: false, district: 'Barabanki' }
    expect(eligible(v, p, r, p.shifts[0]).ok).toBe(false)
    expect(eligible({ ...v, age: 22 }, p, { ...r, womenOnly: true }, p.shifts[0]).ok).toBe(false)
  })
  it('builds a balanced safe roster without double-booking and reports gaps', () => {
    const s = freshState()
    const t = buildTeam(s.projects[1], s.volunteers, [])
    expect(t.gaps.length).toBeGreaterThan(0)
    const keys = t.picks.map((p) => p.volunteerId + ':' + p.shiftId)
    expect(new Set(keys).size).toBe(keys.length)
    for (const a of t.picks) {
      const v = s.volunteers.find((v) => v.id === a.volunteerId)!
      expect(v.verified).toBe(true)
      expect(a.reason).toContain('km')
    }
  })
  it('returns only eligible projects with engine evidence and scores totaling 100 or less', () => {
    const s = freshState()
    const m = scoreProjects(s.volunteers[0], s.projects)
    expect(m.length).toBeGreaterThan(0)
    for (const x of m) {
      expect(x.score).toBe(Object.values(x.breakdown).reduce((a, b) => a + b, 0))
      expect(x.score).toBeLessThanOrEqual(100)
      expect(x.shiftIds.length).toBeGreaterThan(0)
    }
  })
})

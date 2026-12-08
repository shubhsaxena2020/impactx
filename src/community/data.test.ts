import { describe, it, expect } from 'vitest'
import { freshState } from './seed'
describe('UP community catalogue', () => {
  it('contains realistic project, volunteer and organisation coverage', () => {
    const s = freshState()
    expect(s.projects).toHaveLength(30)
    expect(s.volunteers).toHaveLength(60)
    expect(s.organisations).toHaveLength(10)
    expect(
      s.projects.filter((p) => !['Delhi', 'Patna', 'Bengaluru'].includes(p.district)).length,
    ).toBe(27)
    expect(
      s.projects.every(
        (p) =>
          p.roles.length &&
          p.shifts.length &&
          s.organisations.some((o) => o.id === p.organisationId),
      ),
    ).toBe(true)
  })
  it('keeps demo identity masked and includes minors and every cause', () => {
    const s = freshState()
    expect(s.volunteers.some((v) => v.age < 18)).toBe(true)
    expect(s.volunteers.every((v) => !/^\d+$/.test(v.maskedId))).toBe(true)
    expect(new Set(s.projects.map((p) => p.cause)).size).toBe(9)
  })
})

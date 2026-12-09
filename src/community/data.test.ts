import { describe, it, expect } from 'vitest'
import { freshState } from './seed'
import { DISTRICTS } from './engine'
import { DEMO_NEW_VOLUNTEER } from './active'
describe('UP community catalogue', () => {
  it('contains realistic project, volunteer and organisation coverage', () => {
    const s = freshState()
    expect(s.projects).toHaveLength(100)
    expect(s.volunteers).toHaveLength(200)
    expect(s.organisations).toHaveLength(10)
    expect(
      s.projects.filter((p) => !['Delhi', 'Patna', 'Bengaluru'].includes(p.district)).length,
    ).toBeGreaterThanOrEqual(90)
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
  it('keeps the demo slots stable and the generated records consistent', () => {
    const s = freshState()
    expect(s.volunteers[0]!.name).toBe('Aarav Sharma')
    expect(DEMO_NEW_VOLUNTEER).toBe(59)
    const slot = s.volunteers[DEMO_NEW_VOLUNTEER]!
    expect([slot.name, slot.verified, slot.collegeId]).toEqual(['Zoya Siddiqui III', false, false])
    expect(new Set(s.projects.map((p) => p.id)).size).toBe(100)
    expect(new Set(s.volunteers.map((v) => v.id)).size).toBe(200)
    expect(new Set(s.volunteers.map((v) => v.name)).size).toBe(200)
    expect(s.volunteers.slice(60).some((v) => /\b(II|III)$/.test(v.name))).toBe(false)
    for (const p of s.projects) {
      expect(DISTRICTS).toContain(p.district)
      // A youth-safe project must not require adults for its main role.
      if (p.youthSafe) expect(p.roles[0]!.minimumAge).toBeLessThan(18)
      for (const sh of p.shifts)
        expect(sh.date >= '2026-12-13' && sh.date <= '2027-02-28').toBe(true)
    }
    for (const v of s.volunteers) {
      expect(DISTRICTS).toContain(v.district)
      expect(v.age).toBeGreaterThanOrEqual(16)
    }
    const young = s.volunteers.slice(60).filter((v) => v.age < 18)
    expect(young.some((v) => v.guardianConsent)).toBe(true)
    expect(young.some((v) => !v.guardianConsent)).toBe(true)
  })
})

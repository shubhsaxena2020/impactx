import { describe, it, expect } from 'vitest'
import { freshState } from './seed'
import { applyForShift, confirmApplication, checkIn, confirmImpact, serviceCsv } from './actions'
import { impactSummary } from '../api/agent-tools'
describe('attendance and service certificates', () => {
  it('keeps confirmed impact notes in the project and exports them with service hours', () => {
    const s = freshState()
    applyForShift(s, 'project-3', 'volunteer-1', 'role-1', 'shift-1')
    confirmApplication(s, s.assignments[0].id)
    checkIn(s, s.assignments[0].id)
    confirmImpact(s, 'project-3', {
      peopleReached: 40,
      notes: 'Digital safety went well.',
      nextTime: 'More Awadhi speakers.',
    })
    expect(s.projects[2].impact?.peopleReached).toBe(40)
    expect(serviceCsv(s, 'project-3')).toContain('Digital safety went well.')
    expect(serviceCsv(s, 'project-3')).toContain('More Awadhi speakers.')
  })
  it('issues no hours for an unconfirmed or absent volunteer', () => {
    const s = freshState()
    applyForShift(s, 'project-3', 'volunteer-1', 'role-1', 'shift-1')
    expect(() => checkIn(s, s.assignments[0].id)).toThrow()
    expect(() => confirmImpact(s, 'project-3')).toThrow()
    expect(impactSummary({ project: s.projects[2], assignments: s.assignments }).hours).toBe(0)
  })
  it('confirms attendance-derived hours exactly once and verifies an issued certificate', () => {
    const s = freshState()
    applyForShift(s, 'project-3', 'volunteer-1', 'role-1', 'shift-1')
    const a = s.assignments[0]
    confirmApplication(s, a.id)
    checkIn(s, a.id)
    const before = s.volunteers[0].confirmedHours
    confirmImpact(s, 'project-3')
    expect(s.volunteers[0].confirmedHours).toBe(before + 3)
    const c = s.certificates.find((c) => c.volunteerId === 'volunteer-1')!
    expect(c.hours).toBe(3)
    expect(c.id.startsWith('SS-')).toBe(true)
    confirmImpact(s, 'project-3')
    expect(s.volunteers[0].confirmedHours).toBe(before + 3)
    expect(s.certificates.filter((c) => c.volunteerId === 'volunteer-1')).toHaveLength(1)
  })
  it('clamps malformed attendance hours to the scheduled shift maximum', () => {
    const s = freshState()
    s.assignments = [
      {
        id: 'a',
        projectId: 'project-3',
        volunteerId: 'volunteer-1',
        roleId: 'role-1',
        shiftId: 'shift-1',
        status: 'accepted',
        checkedIn: true,
        attendedHours: 999,
      },
    ]
    expect(impactSummary({ project: s.projects[2], assignments: s.assignments }).hours).toBe(3)
  })
})

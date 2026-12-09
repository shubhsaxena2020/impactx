import { describe, it, expect } from 'vitest'
import { freshState } from './seed'
import { applyForShift, respondToInvite, confirmApplication, declineApplication } from './actions'
describe('volunteer applications and invitation decisions', () => {
  it('requires a verified safe volunteer and prevents duplicate applications', () => {
    const s = freshState()
    expect(() => applyForShift(s, 'project-3', 'volunteer-60', 'role-1', 'shift-1')).toThrow()
    applyForShift(s, 'project-3', 'volunteer-1', 'role-1', 'shift-1')
    expect(s.assignments).toHaveLength(1)
    expect(() => applyForShift(s, 'project-3', 'volunteer-1', 'role-1', 'shift-1')).toThrow()
    expect(s.assignments[0].status).toBe('applied')
  })
  it('organisation confirms applications and invite owners can accept or decline', () => {
    const s = freshState()
    applyForShift(s, 'project-3', 'volunteer-1', 'role-1', 'shift-1')
    confirmApplication(s, s.assignments[0].id)
    expect(s.assignments[0].status).toBe('accepted')
    const a = { ...s.assignments[0], id: 'invite', shiftId: 'shift-2', status: 'invited' as const }
    s.assignments.push(a)
    expect(() => respondToInvite(s, a.id, 'volunteer-2', true)).toThrow()
    respondToInvite(s, a.id, 'volunteer-1', false)
    expect(a.status).toBe('declined')
  })
  it('prevents an accepted volunteer being confirmed into overlapping projects', () => {
    const s = freshState()
    applyForShift(s, 'project-3', 'volunteer-1', 'role-1', 'shift-1')
    confirmApplication(s, s.assignments[0].id)
    const p = { ...structuredClone(s.projects[2]), id: 'collision' }
    s.projects.push(p)
    expect(() => applyForShift(s, p.id, 'volunteer-1', 'role-1', 'shift-1')).toThrow()
  })
  it('organisation can decline an application once, and the volunteer is told', () => {
    const s = freshState()
    applyForShift(s, 'project-3', 'volunteer-1', 'role-1', 'shift-1')
    const id = s.assignments[0].id
    declineApplication(s, id)
    expect(s.assignments[0].status).toBe('declined')
    expect(s.notices.at(-1)?.recipient).toBe('volunteer-1')
    expect(() => declineApplication(s, id)).toThrow()
    expect(() => confirmApplication(s, id)).toThrow()
  })
})

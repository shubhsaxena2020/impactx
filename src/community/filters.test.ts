import { describe, it, expect } from 'vitest'
import { freshState } from './seed'
import { scoreProjects } from './engine'
import { createWorkbench, publicText } from '../api/agent-tools'
describe('follow-up filters and privacy', () => {
  it('honours online-only follow-ups while preserving the rest of a profile', () => {
    const s = freshState()
    const w = createWorkbench({
      profile: { ...s.volunteers[0], maskedId: 'masked' },
      projects: s.projects,
    })
    w.updateProfile({ preferredMode: 'online' })
    w.match()
    expect(w.data.matches?.length).toBeGreaterThan(0)
    for (const m of w.data.matches ?? [])
      expect(s.projects.find((p) => p.id === m.projectId)?.mode).toBe('online')
  })
  it('cannot turn generated consent into a verified guardian decision', () => {
    const s = freshState()
    const w = createWorkbench({
      profile: { ...s.volunteers[0], age: 17, guardianConsent: false, maskedId: 'masked' },
    })
    w.updateProfile({ guardianConsent: true })
    expect(w.data.profile?.guardianConsent).toBe(false)
    expect(scoreProjects(w.data.profile!, s.projects)).toHaveLength(0)
  })
  it('redacts common private number formats without removing ISO dates', () => {
    const text = publicText('98765 43210, 9876543210, 1234 5678 9012; shift 2027-01-10')
    expect(text).not.toContain('98765')
    expect(text).not.toContain('1234')
    expect(text).toContain('2027-01-10')
  })
})

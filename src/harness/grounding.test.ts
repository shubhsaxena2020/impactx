import { describe, expect, it } from 'vitest'
import { freshState } from '../community/seed'
import { collectEvidence, harnessProblems } from './grounding'

const state = freshState()
const results = [
  JSON.stringify({
    total: 1,
    results: [{ id: 'project-2', title: 'Safer UPI for women’s self-help groups', district: 'Barabanki', score: 82 }],
  }),
]
const ev = collectEvidence(results, 'find me something in Barabanki')
const check = (reply: string, done: string[] = [], e = ev) => harnessProblems(reply, e, state, done)

describe('collectEvidence', () => {
  it('collects numbers and ids from tool results', () => {
    expect(ev.numbers.has(82)).toBe(true)
    expect(ev.ids.has('project-2')).toBe(true)
    expect(ev.text).toContain('barabanki')
  })
  it('collects projectId, volunteerId and assignmentId keys too', () => {
    const e = collectEvidence([JSON.stringify({ projectId: 'project-9', volunteerId: 'volunteer-3', assignmentId: 'abc' })], '')
    expect([...e.ids].sort()).toEqual(['abc', 'project-9', 'volunteer-3'])
  })
  it('does not treat ids typed by the user as evidence', () => {
    expect(collectEvidence([], 'open project-5').ids.size).toBe(0)
  })
})

describe('harnessProblems', () => {
  it('passes a clean answer built from the tool results', () => {
    expect(
      check('[Safer UPI for women’s self-help groups](/projects/project-2) in Barabanki is a good match, 82/100.'),
    ).toEqual([])
  })
  it('catches a project title the tools never returned', () => {
    const p = check('Try the Sunday ghat clean-up in Varanasi.')
    expect(p).toHaveLength(1)
    expect(p[0]).toContain('Sunday ghat clean-up')
  })
  it('catches an invented volunteer name but allows one a tool returned', () => {
    expect(check('Ravi Yadav is free that day.')[0]).toContain('Ravi Yadav')
    const e = collectEvidence([JSON.stringify({ results: [{ id: 'volunteer-3', name: 'Ravi Yadav' }] })], '')
    expect(check('Ravi Yadav is free that day.', [], e)).toEqual([])
  })
  it('catches a link to an id no tool returned', () => {
    const p = check('See [this one](/projects/project-9).')
    expect(p).toEqual(['Link to project-9 is not a record a tool returned.'])
    expect(check('See [team](/org/team/project-9).')).toHaveLength(1)
    expect(check('See [this one](/projects/project-2).')).toEqual([])
  })
  it('catches invented counts, hours, km and scores', () => {
    expect(check('It scores 97/100.')[0]).toContain('97/100')
    expect(check('You have 40 hours verified.')[0]).toContain('40 hours')
    expect(check('It is 12 km away.')[0]).toContain('12 km')
    expect(check('There are 9 volunteers needed.')[0]).toContain('9 volunteers')
    expect(check('Matches 82 out of 100.')).toEqual([])
  })
  it('accepts a number the user said themselves', () => {
    const e = collectEvidence(results, 'I can give 5 hours')
    expect(check('Great, 5 hours is enough.', [], e)).toEqual([])
  })
  it('catches an action claim when nothing was confirmed', () => {
    for (const t of ['I have applied to the shift.', 'You have been confirmed.', 'The project was published.', 'I\'ve successfully invited her.'])
      expect(check(t), t).toEqual(['It says an action happened, but no action was confirmed.'])
  })
  it('allows an action claim after a confirmed action', () => {
    expect(check('I have applied to the shift.', ['apply_to_shift'])).toEqual([])
  })
  it('does not flag plain descriptions that are not claims', () => {
    expect(check('You can apply once the organisation opens the role.')).toEqual([])
  })
})

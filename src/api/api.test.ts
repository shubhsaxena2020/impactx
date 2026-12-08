// @vitest-environment jsdom
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { api } from './index'
import { defaultIntake } from './seed'
async function run<T>(promise: Promise<T>): Promise<T> {
  await vi.runAllTimersAsync()
  return promise
}
beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers()
})
afterEach(() => vi.useRealTimers())
describe('persisted mock REST workflows', () => {
  it('has 40 realistic guides, 3 organizations, 30 demo members and persisted account switching', async () => {
    const first = await run(api.bootstrap())
    expect(first.guides).toHaveLength(40)
    expect(first.organization.members).toHaveLength(30)
    expect(JSON.parse(localStorage.getItem('sevasetu.v1')!).organizations).toHaveLength(3)
    await run(api.login('demo-learner'))
    expect((await run(api.bootstrap())).account?.id).toBe('demo-learner')
    expect((await run(api.guides({ pricing: 'free' }))).every((g) => g.rate === 0)).toBe(true)
  })
  it('runs learner request -> guide accepts -> summary -> certificate -> rating', async () => {
    await run(api.login('demo-learner'))
    await run(api.saveIntake(defaultIntake))
    const s = await run(
      api.requestSession({
        guideId: 'guide-1',
        goal: 'Python',
        slot: 'Sat morning',
        callNow: true,
      }),
    )
    expect(s.status).toBe('pending')
    await run(api.login('demo-guide'))
    await run(api.respondSession(s.id, true))
    await run(api.startSession(s.id))
    const ended = await run(
      api.endSession(s.id, {
        summary: 'Practiced functions together.',
        covered: ['Functions'],
        nextSteps: ['Build a calculator'],
        progress: 60,
      }),
    )
    expect(ended.status).toBe('completed')
    expect((await run(api.certificate(ended.certificateId!))).recipient).toBe('Sneha Kapoor')
    await run(api.login('demo-learner'))
    expect(
      (await run(api.rateSession(s.id, { rating: 5, review: 'Helpful session' }))).rating,
    ).toBe(5)
  })
  it('masks verification data, waits for review, then publishes a new guide', async () => {
    await run(api.login('demo-new-guide'))
    const g = await run(
      api.submitGuide({
        name: 'Shubh Kumar',
        title: 'Python mentor',
        city: 'Kanpur',
        bio: 'I teach practical Python with hands-on examples.',
        subjects: ['Python'],
        levels: ['Beginner'],
        languages: ['English'],
        availability: ['Sat morning'],
        rate: 0,
        mode: ['online'],
        idNumber: '123456789012',
        idFile: 'id.pdf',
        credentialFile: 'degree.pdf',
      }),
    )
    expect(g.maskedId).toBe('•••• •••• 9012')
    expect(JSON.stringify(localStorage)).not.toContain('123456789012')
    await vi.advanceTimersByTimeAsync(4000)
    await run(api.bootstrap())
    expect((await run(api.publishGuide(true))).published).toBe(true)
    expect((await run(api.guides())).some((x) => x.id === g.id)).toBe(true)
  })
  it('groups the organization, records attendance and issues certificates only to attendees', async () => {
    await run(api.login('demo-org'))
    await run(api.selectGuides(['guide-1', 'guide-11', 'guide-21']))
    const o = await run(api.createGroups(6))
    const s = await run(api.scheduleGroup(o.groups[0].id))
    await run(api.recordAttendance(s.id, o.groups[0].memberIds.slice(0, 3)))
    await run(api.completeGroupDemo(s.id))
    expect(await run(api.organizationCertificates())).toHaveLength(3)
    expect(await run(api.exportOrganization())).toContain('Learning circle 1')
    const moved = await run(api.moveMember(o.members[0].id, o.groups[1].id))
    expect(
      moved.groups.flatMap((g) => g.memberIds).filter((id) => id === o.members[0].id),
    ).toHaveLength(1)
  })
  it('rejects unauthorized session access', async () => {
    await run(api.signup({ name: 'Other Learner', email: 'other@example.com', role: 'learner' }))
    const promise = api.session('session-demo')
    const assertion = expect(promise).rejects.toMatchObject({ status: 403 })
    await vi.runAllTimersAsync()
    await assertion
  })
  it('reports disabled browser storage as a typed recoverable API error', async () => {
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })
    try {
      const promise = api.bootstrap()
      const assertion = expect(promise).rejects.toMatchObject({ status: 507 })
      await vi.runAllTimersAsync()
      await assertion
    } finally {
      spy.mockRestore()
    }
  })
  it('rejects duplicate imported emails without partially adding members', async () => {
    await run(api.login('demo-org'))
    const promise = api.importMembers(
      'Ira,ira@example.com,Beginner,Python,Sat morning\nIra Two,ira@example.com,Advanced,Python,Sat morning',
    )
    const assertion = expect(promise).rejects.toMatchObject({ status: 409 })
    await vi.runAllTimersAsync()
    await assertion
    expect((await run(api.bootstrap())).organization.members).toHaveLength(30)
  })
  it('saves a reviewed group draft without losing manual moves and rejects duplicate membership', async () => {
    await run(api.login('demo-org'))
    await run(api.selectGuides(['guide-1', 'guide-11']))
    const original = await run(api.createGroups(3))
    const groups = structuredClone(original.groups)
    const moved = groups[0].memberIds.pop()!
    groups[1].memberIds.push(moved)
    await run(api.confirmGroupDraft({ members: original.members, groups }))
    expect((await run(api.bootstrap())).organization.groups[1].memberIds).toContain(moved)
    groups[0].memberIds.push(moved)
    const invalid = api.confirmGroupDraft({ members: original.members, groups })
    const assertion = expect(invalid).rejects.toMatchObject({ status: 422 })
    await vi.runAllTimersAsync()
    await assertion
  })
})

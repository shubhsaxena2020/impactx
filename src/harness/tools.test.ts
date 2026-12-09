import { describe, expect, it } from 'vitest'
import { describeWrite, isWrite, runTool, ToolError, TOOL_DEFS, toolsFor } from './tools'
import type { ToolCtx } from './tools'
import { make } from './test-ctx'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const run = (name: string, args: Record<string, unknown>, ctx: ToolCtx) => runTool(name, args, ctx) as Record<string, any>

describe('tool registry', () => {
  it('has unique names, and every write tool is registered as a write', () => {
    const names = TOOL_DEFS.map((t) => t.name)
    expect(new Set(names).size).toBe(names.length)
    for (const w of ['apply_to_shift', 'respond_to_invite', 'check_in', 'update_my_profile', 'accept_application', 'decline_application', 'invite_volunteer', 'publish_project'])
      expect(isWrite(w)).toBe(true)
    for (const r of ['search_projects', 'get_project', 'my_profile', 'list_applicants']) expect(isWrite(r)).toBe(false)
  })
  it('toolsFor scopes by role', () => {
    const vol = toolsFor('volunteer').map((t) => t.name)
    const org = toolsFor('org').map((t) => t.name)
    expect(vol).toContain('apply_to_shift')
    expect(vol).not.toContain('accept_application')
    expect(org).toContain('accept_application')
    expect(org).not.toContain('apply_to_shift')
    expect(vol).toContain('search_projects')
    expect(org).toContain('search_projects')
  })
})

describe('role scoping', () => {
  it('refuses org tools for a volunteer and volunteer tools for an org', () => {
    const v = make('volunteer')
    expect(() => runTool('my_org_projects', {}, v.ctx)).toThrow(ToolError)
    expect(() => runTool('list_applicants', { projectId: 'project-2' }, v.ctx)).toThrow(/not available/)
    expect(() => runTool('publish_project', { district: 'Lucknow', locality: 'Hall' }, v.ctx)).toThrow(ToolError)
    const o = make('org')
    expect(() => runTool('my_profile', {}, o.ctx)).toThrow(ToolError)
    expect(() => runTool('apply_to_shift', { projectId: 'project-2', roleId: 'role-1', shiftId: 'shift-1' }, o.ctx)).toThrow(/not available/)
  })
  it('refuses unknown tools', () => {
    expect(() => runTool('drop_database', {}, make('org').ctx)).toThrow(ToolError)
  })
})

describe('read tools', () => {
  it('search_projects filters by district, cause, mode and skill and ranks by words', () => {
    const { ctx } = make('volunteer')
    const all = run('search_projects', { limit: 10 }, ctx)
    expect(all.total).toBeGreaterThan(10)
    expect(all.results).toHaveLength(10)
    const lko = run('search_projects', { district: 'lucknow' }, ctx)
    expect(lko.results.length).toBeGreaterThan(0)
    for (const p of lko.results) expect(p.district).toBe('Lucknow')
    const online = run('search_projects', { mode: 'online', limit: 10 }, ctx)
    expect(online.results.length).toBeGreaterThan(0)
    for (const p of online.results) expect(p.mode).toBe('online')
    const health = run('search_projects', { cause: 'Health', limit: 10 }, ctx)
    expect(health.results.length).toBeGreaterThan(0)
    for (const p of health.results) expect(p.cause).toBe('Health')
    const skill = run('search_projects', { skill: 'First aid', limit: 10 }, ctx)
    expect(skill.results.length).toBeGreaterThan(0)
    const words = run('search_projects', { query: 'ghat clean-up' }, ctx)
    expect(words.results[0].title).toBe('Sunday ghat clean-up')
    expect(run('search_projects', { query: 'zzzzqqq' }, ctx).results).toEqual([])
  })
  it('search_projects defaults to recruiting and honours an explicit status', () => {
    const { ctx } = make('volunteer', (s) => {
      s.projects[0].status = 'completed'
    })
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const ids = (r: any) => r.results.map((p: any) => p.id)
    expect(ids(run('search_projects', { limit: 10 }, ctx))).not.toContain('project-1')
    expect(ids(run('search_projects', { status: 'completed' }, ctx))).toEqual(['project-1'])
    // With status "any" the ranker still prefers recruiting projects, but the completed one is found.
    expect(ids(run('search_projects', { status: 'any', query: 'reading camp' }, ctx)).slice(0, 3)).toContain('project-1')
  })
  it('search_projects hides drafts', () => {
    const { ctx } = make('volunteer', (s) => {
      s.projects[0].status = 'draft'
    })
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(run('search_projects', { status: 'any', query: 'reading camp' }, ctx).results.map((p: any) => p.id)).not.toContain('project-1')
  })
  it('get_project reports places left per shift and the page', () => {
    const { ctx } = make('volunteer', (s) => {
      s.assignments.push(
        { id: 'a1', projectId: 'project-2', volunteerId: 'volunteer-5', roleId: 'role-1', shiftId: 'shift-1', status: 'accepted' },
        { id: 'a2', projectId: 'project-2', volunteerId: 'volunteer-6', roleId: 'role-1', shiftId: 'shift-1', status: 'applied' },
      )
    })
    const p = run('get_project', { projectId: 'project-2' }, ctx)
    expect(p.page).toBe('/projects/project-2')
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const role = p.roles.find((r: any) => r.id === 'role-1')
    expect(role.count).toBe(3)
    // Only accepted people take a place; the applicant does not.
    expect(role.placesLeftPerShift).toEqual({ 'shift-1': 2, 'shift-2': 3 })
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(p.shifts.map((t: any) => t.id)).toEqual(['shift-1', 'shift-2'])
  })
  it('get_project throws for an unknown id', () => {
    expect(() => runTool('get_project', { projectId: 'nope' }, make('volunteer').ctx)).toThrow(/No project has id nope/)
  })
  it('open_page navigates only to allowed pages', () => {
    const { ctx, navigated } = make('volunteer')
    expect(run('open_page', { path: '/projects/project-2' }, ctx)).toEqual({ opened: '/projects/project-2' })
    expect(navigated).toEqual(['/projects/project-2'])
    expect(() => runTool('open_page', { path: 'https://evil.example' }, ctx)).toThrow(ToolError)
    expect(() => runTool('open_page', { path: '/login' }, ctx)).toThrow(ToolError)
    expect(navigated).toHaveLength(1)
  })
  it('my_profile, recommend_projects and my_commitments work for a volunteer', () => {
    const { ctx } = make('volunteer')
    const me = run('my_profile', {}, ctx)
    expect(me.name).toBe('Aarav Sharma')
    expect(me).not.toHaveProperty('phone')
    const rec = run('recommend_projects', { limit: 3 }, ctx)
    expect(rec.matches.length).toBeLessThanOrEqual(3)
    for (const m of rec.matches) expect(m.score).toBeLessThanOrEqual(100)
    expect(run('my_commitments', {}, ctx).commitments).toEqual([])
  })
  it('search_volunteers returns no contact details and respects filters', () => {
    const { ctx } = make('org')
    const r = run('search_volunteers', { district: 'Lucknow', limit: 10 }, ctx)
    expect(r.results.length).toBeGreaterThan(0)
    for (const v of r.results) {
      expect(v.district).toBe('Lucknow')
      expect(v).not.toHaveProperty('phone')
      expect(v).not.toHaveProperty('email')
      expect(v).not.toHaveProperty('maskedId')
    }
  })
  it('list_applicants and suggest_team cover only the organisation own projects', () => {
    const { ctx } = make('org', (s) => {
      s.assignments.push({ id: 'a1', projectId: 'project-2', volunteerId: 'volunteer-1', roleId: 'role-1', shiftId: 'shift-1', status: 'applied' })
    })
    const r = run('list_applicants', { projectId: 'project-2' }, ctx)
    expect(r.people).toHaveLength(1)
    expect(r.people[0]).toMatchObject({ assignmentId: 'a1', name: 'Aarav Sharma', status: 'applied' })
    expect(() => runTool('list_applicants', { projectId: 'project-1' }, ctx)).toThrow(/another organisation/)
    expect(() => runTool('suggest_team', { projectId: 'project-1' }, ctx)).toThrow(/another organisation/)
  })
  it('my_org_projects counts applications and lists only own projects', () => {
    const { ctx } = make('org', (s) => {
      s.assignments.push({ id: 'a1', projectId: 'project-2', volunteerId: 'volunteer-1', roleId: 'role-1', shiftId: 'shift-1', status: 'applied' })
    })
    const r = run('my_org_projects', {}, ctx)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const p = r.projects.find((p: any) => p.id === 'project-2')
    expect(p).toMatchObject({ applied: 1, confirmed: 0 })
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(r.projects.every((p: any) => p.id !== 'project-1')).toBe(true)
  })
  it('impact_summary rejects a project of another organisation', () => {
    const { ctx } = make('org')
    expect(() => runTool('impact_summary', { projectId: 'project-1' }, ctx)).toThrow(/not one of yours/)
    expect(run('impact_summary', {}, ctx).verifiedHours).toBe(0)
  })
})

describe('describeWrite', () => {
  it('throws for bad ids so the confirm card never shows something that cannot run', () => {
    const { ctx } = make('volunteer')
    const s = ctx.state
    expect(() => describeWrite('apply_to_shift', { projectId: 'nope', roleId: 'role-1', shiftId: 'shift-1' }, s, 'volunteer')).toThrow(ToolError)
    expect(() => describeWrite('apply_to_shift', { projectId: 'project-2', roleId: 'role-9', shiftId: 'shift-1' }, s, 'volunteer')).toThrow(/not part of the project/)
    expect(() => describeWrite('apply_to_shift', { projectId: 'project-2', roleId: 'role-1', shiftId: 'shift-9' }, s, 'volunteer')).toThrow(/not part of the project/)
    expect(() => describeWrite('check_in', { assignmentId: 'missing' }, s, 'volunteer')).toThrow(/No assignment/)
    expect(() => describeWrite('invite_volunteer', { projectId: 'project-2', volunteerId: 'ghost', roleId: 'role-1', shiftId: 'shift-1' }, make('org').ctx.state, 'org')).toThrow(/No volunteer/)
    expect(() => describeWrite('publish_project', { district: 'Atlantis', locality: 'x' }, s, 'org')).toThrow(/district/)
    expect(() => describeWrite('publish_project', { district: 'Lucknow', locality: '  ' }, s, 'org')).toThrow(/where it happens/)
  })
  it('describes an apply in plain words', () => {
    const { ctx } = make('volunteer')
    const d = describeWrite('apply_to_shift', { projectId: 'project-2', roleId: 'role-1', shiftId: 'shift-1' }, ctx.state, 'volunteer')
    expect(d.title).toContain('Safer UPI')
    expect(d.lines.join(' ')).toContain('Digital buddy')
    expect(d.lines.join(' ')).toContain('2026-12-20')
  })
  it('refuses to describe an apply or invite the volunteer is not eligible for', () => {
    const { ctx } = make('volunteer', (s) => {
      s.volunteers[0].skills = ['Animal care']
      s.volunteers[0].availability = []
    })
    const args = { projectId: 'project-2', roleId: 'role-1', shiftId: 'shift-1' }
    expect(() => describeWrite('apply_to_shift', args, ctx.state, 'volunteer')).toThrow(/Not eligible for this role and shift/)
    expect(() => describeWrite('invite_volunteer', { ...args, volunteerId: 'volunteer-1' }, ctx.state, 'org')).toThrow(/Not eligible for this role and shift/)
  })
  it('refuses to describe an org action on another organisation project', () => {
    const { ctx } = make('org')
    expect(() => describeWrite('invite_volunteer', { projectId: 'project-1', volunteerId: 'volunteer-2', roleId: 'role-1', shiftId: 'shift-1' }, ctx.state, 'org')).toThrow(/another organisation/)
  })
})

describe('write tools mutate state', () => {
  const apply = { projectId: 'project-2', roleId: 'role-1', shiftId: 'shift-1' }

  it('apply_to_shift adds an applied assignment for the signed-in volunteer, and refuses a duplicate', () => {
    const { box, ctx } = make('volunteer')
    expect(run('apply_to_shift', apply, ctx)).toMatchObject({ done: 'applied' })
    expect(box.state.assignments).toHaveLength(1)
    expect(box.state.assignments[0]).toMatchObject({ ...apply, volunteerId: 'volunteer-1', status: 'applied' })
    expect(() => runTool('apply_to_shift', apply, ctx)).toThrow(/already applied/)
    expect(box.state.assignments).toHaveLength(1)
  })
  it('apply_to_shift cannot be pointed at another volunteer', () => {
    const { box, ctx } = make('volunteer')
    run('apply_to_shift', { ...apply, volunteerId: 'volunteer-9' }, ctx)
    expect(box.state.assignments[0].volunteerId).toBe('volunteer-1')
  })
  it('respond_to_invite accepts or declines only the volunteer own invitation', () => {
    const { box, ctx } = make('volunteer', (s) => {
      s.assignments.push(
        { id: 'i1', projectId: 'project-2', volunteerId: 'volunteer-1', roleId: 'role-1', shiftId: 'shift-1', status: 'invited' },
        { id: 'i2', projectId: 'project-2', volunteerId: 'volunteer-1', roleId: 'role-1', shiftId: 'shift-2', status: 'invited' },
        { id: 'other', projectId: 'project-2', volunteerId: 'volunteer-2', roleId: 'role-1', shiftId: 'shift-1', status: 'invited' },
      )
    })
    expect(run('respond_to_invite', { assignmentId: 'i1', accept: true }, ctx).done).toBe('invitation accepted')
    expect(run('respond_to_invite', { assignmentId: 'i2', accept: false }, ctx).done).toBe('invitation declined')
    const st = (id: string) => box.state.assignments.find((a) => a.id === id)!.status
    expect(st('i1')).toBe('accepted')
    expect(st('i2')).toBe('declined')
    expect(() => runTool('respond_to_invite', { assignmentId: 'other', accept: true }, ctx)).toThrow(/not yours/)
    expect(st('other')).toBe('invited')
  })
  it('check_in records hours for a confirmed shift only', () => {
    const { box, ctx } = make('volunteer', (s) => {
      s.assignments.push(
        { id: 'c1', projectId: 'project-2', volunteerId: 'volunteer-1', roleId: 'role-1', shiftId: 'shift-1', status: 'accepted' },
        { id: 'c2', projectId: 'project-2', volunteerId: 'volunteer-1', roleId: 'role-1', shiftId: 'shift-2', status: 'applied' },
      )
    })
    expect(run('check_in', { assignmentId: 'c1' }, ctx)).toEqual({ done: 'checked in', hours: 3 })
    const a = box.state.assignments.find((a) => a.id === 'c1')!
    expect(a).toMatchObject({ checkedIn: true, attendedHours: 3 })
    expect(box.state.projects.find((p) => p.id === 'project-2')!.status).toBe('in progress')
    expect(() => runTool('check_in', { assignmentId: 'c2' }, ctx)).toThrow()
  })
  it('update_my_profile applies only valid fields and rejects an empty change', () => {
    const { box, ctx } = make('volunteer')
    const other = box.state.volunteers[1].district
    const r = run(
      'update_my_profile',
      { district: 'Kanpur', travelKm: 500, skills: ['Coding', 'Not a skill'], languages: ['Urdu'], availability: ['2026-12-30', 'tomorrow'], preferredMode: 'online', bogus: 1 },
      ctx,
    )
    expect(r.done).toBe('profile updated')
    const v = box.state.volunteers[0]
    expect(v).toMatchObject({ district: 'Kanpur', travelKm: 200, skills: ['Coding'], languages: ['Urdu'], availability: ['2026-12-30'], preferredMode: 'online' })
    expect(v).not.toHaveProperty('bogus')
    expect(box.state.volunteers[1].district).toBe(other)
    expect(() => runTool('update_my_profile', { district: 'Atlantis' }, ctx)).toThrow(/Nothing valid/)
  })
  it('accept_application and decline_application change the status for the org own project', () => {
    const { box, ctx } = make('org', (s) => {
      s.assignments.push(
        { id: 'p1', projectId: 'project-2', volunteerId: 'volunteer-1', roleId: 'role-1', shiftId: 'shift-1', status: 'applied' },
        { id: 'p2', projectId: 'project-2', volunteerId: 'volunteer-3', roleId: 'role-1', shiftId: 'shift-1', status: 'applied' },
      )
    })
    expect(run('accept_application', { assignmentId: 'p1' }, ctx).done).toBe('application confirmed')
    expect(run('decline_application', { assignmentId: 'p2' }, ctx).done).toBe('application declined')
    expect(box.state.assignments.map((a) => a.status)).toEqual(['accepted', 'declined'])
    expect(box.state.notices.some((n) => n.recipient === 'volunteer-1')).toBe(true)
  })
  it('org cannot accept, decline or invite on another organisation project', () => {
    const { box, ctx } = make('org', (s) => {
      s.assignments.push({ id: 'x1', projectId: 'project-1', volunteerId: 'volunteer-1', roleId: 'role-1', shiftId: 'shift-1', status: 'applied' })
    })
    expect(() => runTool('accept_application', { assignmentId: 'x1' }, ctx)).toThrow(/another organisation/)
    expect(() => runTool('decline_application', { assignmentId: 'x1' }, ctx)).toThrow(/another organisation/)
    expect(() => runTool('invite_volunteer', { projectId: 'project-1', volunteerId: 'volunteer-2', roleId: 'role-1', shiftId: 'shift-1' }, ctx)).toThrow(/another organisation/)
    expect(box.state.assignments).toHaveLength(1)
    expect(box.state.assignments[0].status).toBe('applied')
  })
  it('a volunteer session cannot confirm an application', () => {
    const { ctx } = make('volunteer')
    expect(() => runTool('accept_application', { assignmentId: 'x' }, ctx)).toThrow(/not available/)
  })
  it('invite_volunteer adds an invited assignment and a notice', () => {
    const { box, ctx } = make('org')
    const r = run('invite_volunteer', { projectId: 'project-2', volunteerId: 'volunteer-1', roleId: 'role-1', shiftId: 'shift-1' }, ctx)
    expect(r.done).toBe('invitation sent')
    expect(box.state.assignments[0]).toMatchObject({ volunteerId: 'volunteer-1', status: 'invited', projectId: 'project-2' })
    expect(box.state.notices.at(-1)!.recipient).toBe('volunteer-1')
  })
  it('publish_project adds a recruiting project owned by the organisation', () => {
    const { box, ctx } = make('org')
    const before = box.state.projects.length
    const r = run('publish_project', { title: 'Library cleanup', district: 'Kanpur', locality: 'Kanpur public library', cause: 'Civic', skills: ['Logistics'], languages: ['Hindi'], count: 4, date: '2027-01-10', days: 2, start: '09:00', end: '12:00' }, ctx)
    expect(r.done).toBe('project published')
    expect(box.state.projects).toHaveLength(before + 1)
    const p = box.state.projects[0]
    expect(p).toMatchObject({ id: r.projectId, title: 'Library cleanup', status: 'recruiting', organisationId: 'org-3', district: 'Kanpur' })
    expect(p.shifts).toHaveLength(2)
    expect(r.page).toBe(`/org/team/${r.projectId}`)
  })
  it('publish_project refuses a bad shift time', () => {
    const { box, ctx } = make('org')
    const n = box.state.projects.length
    expect(() => runTool('publish_project', { district: 'Kanpur', locality: 'Hall', date: '2027-01-10', start: '15:00', end: '10:00' }, ctx)).toThrow(/ends before/)
    expect(box.state.projects).toHaveLength(n)
  })
})

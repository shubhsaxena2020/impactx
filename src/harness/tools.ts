// Saathi's tools. The server sends these schemas to the model (via 9Router); the browser runs them
// against the site's own data. Read tools run at once. Write tools wait for the user to confirm.
import {
  applyForShift,
  checkIn,
  confirmApplication,
  declineApplication,
  inviteVolunteer,
  respondToInvite,
} from '../community/actions'
import { buildTeam, draftProject, eligible, scoreProjects } from '../community/engine'
import type { DraftFields } from '../community/engine'
import { CAUSES, LANGUAGES, SKILLS } from '../community/seed'
import { UP_DISTRICTS } from '../onboarding/data'
import { volunteerIndex } from '../community/active'
import { ORG_ID } from '../app-shell/ext'
import { searchKnowledge, searchProjects, searchVolunteers } from './retrieval'
import type { Cause, CommunityState, Project, Volunteer } from '../community/types'

export type HarnessRole = 'volunteer' | 'org'
type Json = Record<string, unknown>
export interface ToolDef {
  name: string
  description: string
  parameters: Json
  roles: HarnessRole[]
  /** Changes data: the user must confirm before it runs. */
  write?: boolean
}

const str = (description: string, extra: Json = {}) => ({ type: 'string', description, ...extra })
const int = (description: string, minimum = 0, maximum = 1000) => ({ type: 'integer', description, minimum, maximum })
const list = (description: string, values?: readonly string[]) => ({
  type: 'array',
  description,
  items: values ? { type: 'string', enum: values } : { type: 'string' },
  maxItems: 12,
})
const obj = (properties: Json, required: string[] = []) => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
})

export const TOOL_DEFS: ToolDef[] = [
  {
    name: 'search_projects',
    description:
      'Search the community projects on this site by words (title, cause, skill, place, description) and filters. Returns matching projects with their ids. Use this before naming any project.',
    parameters: obj({
      query: str('Words to look for, e.g. "teaching kids Lucknow". Empty means all.'),
      district: str('Exact district name.'),
      cause: str('Cause.', { enum: CAUSES }),
      mode: str('Mode.', { enum: ['on-site', 'online'] }),
      skill: str('Skill a role needs.', { enum: SKILLS }),
      status: str('Project status. Default recruiting.', {
        enum: ['recruiting', 'staffed', 'in progress', 'completed', 'any'],
      }),
      dateFrom: str('Only projects with a shift on or after this date, YYYY-MM-DD.'),
      dateTo: str('Only projects with a shift on or before this date, YYYY-MM-DD.'),
      limit: int('How many to return, at most 10.', 1, 10),
    }),
    roles: ['volunteer', 'org'],
  },
  {
    name: 'search_help',
    description:
      'Look up how SevaSetu works: applying, confirming, check-in, certificates and /verify, age and youth safety, women-only roles, privacy, what Saathi can and cannot do. Returns short chunks with ids like kb:apply; cite the id when you rely on one. Use it for any "how does / can I / is it allowed" question instead of guessing.',
    parameters: obj({ query: str('The question or topic in plain words.') }, ['query']),
    roles: ['volunteer', 'org'],
  },
  {
    name: 'get_project',
    description:
      'Full details of one project: organisation, place, every shift (id, date, time, hours), every role (id, skills, languages, minimum age, places left), safety notes.',
    parameters: obj({ projectId: str('Project id from a search result.') }, ['projectId']),
    roles: ['volunteer', 'org'],
  },
  {
    name: 'open_page',
    description:
      'Open a page of this website for the user, e.g. /projects/<id>, /volunteer/commitments, /org/team/<projectId>.',
    parameters: obj({ path: str('Site path starting with /.') }, ['path']),
    roles: ['volunteer', 'org'],
  },
  {
    name: 'my_profile',
    description: "The signed-in volunteer's profile: district, skills, languages, causes, available dates, travel distance, verified hours.",
    parameters: obj({}),
    roles: ['volunteer'],
  },
  {
    name: 'recommend_projects',
    description:
      'Rank recruiting projects for the signed-in volunteer with the match engine (score out of 100, breakdown, distance, eligible shifts). Only eligible shifts are returned.',
    parameters: obj({ limit: int('How many, at most 8.', 1, 8) }),
    roles: ['volunteer'],
  },
  {
    name: 'my_commitments',
    description:
      "The signed-in volunteer's applications, invitations and confirmed shifts (with assignment ids) and certificates.",
    parameters: obj({}),
    roles: ['volunteer'],
  },
  {
    name: 'apply_to_shift',
    description: 'Apply the signed-in volunteer to one role and shift of a project. The organisation confirms later.',
    parameters: obj(
      { projectId: str('Project id.'), roleId: str('Role id.'), shiftId: str('Shift id.') },
      ['projectId', 'roleId', 'shiftId'],
    ),
    roles: ['volunteer'],
    write: true,
  },
  {
    name: 'respond_to_invite',
    description: 'Accept or decline an invitation the volunteer received.',
    parameters: obj(
      { assignmentId: str('Assignment id from my_commitments.'), accept: { type: 'boolean' } },
      ['assignmentId', 'accept'],
    ),
    roles: ['volunteer'],
    write: true,
  },
  {
    name: 'check_in',
    description: 'Check the volunteer in for a confirmed shift, which records its hours.',
    parameters: obj({ assignmentId: str('Assignment id of an accepted shift.') }, ['assignmentId']),
    roles: ['volunteer'],
    write: true,
  },
  {
    name: 'update_my_profile',
    description: 'Change fields of the signed-in volunteer profile. Only send the fields the user asked to change.',
    parameters: obj({
      district: str('District.', { enum: UP_DISTRICTS }),
      locality: str('Locality or neighbourhood.'),
      travelKm: int('How far they will travel, km.', 0, 200),
      preferredMode: str('Preferred mode.', { enum: ['on-site', 'online'] }),
      skills: list('Full new skill list.', SKILLS),
      languages: list('Full new language list.', LANGUAGES),
      causes: list('Full new cause list.', CAUSES),
      availability: list('Available dates, YYYY-MM-DD.'),
    }),
    roles: ['volunteer'],
    write: true,
  },
  {
    name: 'my_org_projects',
    description: "The signed-in organisation's projects with status and how many applied, were invited and are confirmed.",
    parameters: obj({}),
    roles: ['org'],
  },
  {
    name: 'list_applicants',
    description: 'Applications and invitations for one of the organisation projects, with assignment ids, volunteer name, skills and status.',
    parameters: obj({ projectId: str('Project id.') }, ['projectId']),
    roles: ['org'],
  },
  {
    name: 'search_volunteers',
    description: 'Search volunteers who have a live profile, by words and filters. No contact details are returned.',
    parameters: obj({
      query: str('Words, e.g. a name, skill or cause.'),
      district: str('District.'),
      skill: str('Skill.', { enum: SKILLS }),
      language: str('Language.', { enum: LANGUAGES }),
      limit: int('At most 10.', 1, 10),
    }),
    roles: ['org'],
  },
  {
    name: 'suggest_team',
    description: 'Draft a team for one organisation project with the match engine: eligible picks per role and shift, and gaps.',
    parameters: obj({ projectId: str('Project id.') }, ['projectId']),
    roles: ['org'],
  },
  {
    name: 'impact_summary',
    description: 'Verified service hours, volunteers and certificates for the organisation, or for one of its projects.',
    parameters: obj({ projectId: str('Optional project id.') }),
    roles: ['org'],
  },
  {
    name: 'accept_application',
    description: 'Confirm a volunteer application (status applied).',
    parameters: obj({ assignmentId: str('Assignment id from list_applicants.') }, ['assignmentId']),
    roles: ['org'],
    write: true,
  },
  {
    name: 'decline_application',
    description: 'Decline a volunteer application (status applied).',
    parameters: obj({ assignmentId: str('Assignment id from list_applicants.') }, ['assignmentId']),
    roles: ['org'],
    write: true,
  },
  {
    name: 'invite_volunteer',
    description: 'Invite one volunteer to a role and shift of an organisation project.',
    parameters: obj(
      {
        projectId: str('Project id.'),
        volunteerId: str('Volunteer id.'),
        roleId: str('Role id.'),
        shiftId: str('Shift id.'),
      },
      ['projectId', 'volunteerId', 'roleId', 'shiftId'],
    ),
    roles: ['org'],
    write: true,
  },
  {
    name: 'publish_project',
    description:
      'Publish a new project for the organisation from what the organiser said. Only include fields they stated. District and locality are required.',
    parameters: obj(
      {
        title: str('Short title.'),
        district: str('District.', { enum: UP_DISTRICTS }),
        locality: str('Venue area, a public place.'),
        cause: str('Cause.', { enum: CAUSES }),
        skills: list('Skills volunteers need.', SKILLS),
        languages: list('Languages volunteers need.', LANGUAGES),
        count: int('Number of volunteers wanted.', 1, 200),
        date: str('First date, YYYY-MM-DD.'),
        days: int('Number of consecutive days.', 1, 14),
        start: str('Start time HH:MM.'),
        end: str('End time HH:MM.'),
        mode: str('Mode.', { enum: ['on-site', 'online'] }),
        womenOnly: { type: 'boolean' },
        youthSafe: { type: 'boolean' },
        firstAider: { type: 'boolean', description: 'Needs a first-aider role.' },
      },
      ['district', 'locality'],
    ),
    roles: ['org'],
    write: true,
  },
]

export const toolsFor = (role: HarnessRole) => TOOL_DEFS.filter((t) => t.roles.includes(role))
export const isWrite = (name: string) => !!TOOL_DEFS.find((t) => t.name === name)?.write

// ---------- execution (browser) ----------

export interface ToolCtx {
  role: HarnessRole
  state: CommunityState
  /** Runs a state change through the store; throws what the action throws. */
  update: (fn: (s: CommunityState) => void) => void
  navigate: (path: string) => void
}
export class ToolError extends Error {}

const words = (s: string): string[] => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
const STOP = new Set(['a', 'an', 'the', 'and', 'or', 'for', 'in', 'on', 'at', 'to', 'of', 'with', 'near', 'me', 'my', 'some', 'any', 'project', 'projects', 'volunteer', 'volunteering', 'find', 'show'])

/** The earlier naive ranker, no longer used by the tools; kept as the baseline in retrieval.test.ts. */
export function rankProjects(projects: Project[], state: CommunityState, query: string) {
  const terms = words(query).filter((w) => !STOP.has(w))
  if (!terms.length) return projects.map((p) => ({ p, score: 0 }))
  return projects
    .map((p) => {
      const org = state.organisations.find((o) => o.id === p.organisationId)?.name ?? ''
      const fields: [string, number][] = [
        [p.title, 4],
        [p.cause, 3],
        [p.roles.map((r) => `${r.name} ${r.skills.join(' ')} ${r.languages.join(' ')}`).join(' '), 3],
        [`${p.district} ${p.locality}`, 3],
        [org, 2],
        [p.description, 1],
      ]
      let score = 0
      for (const t of terms)
        for (const [text, w] of fields) {
          const ws = words(text)
          if (ws.includes(t)) score += w
          else if (t.length > 3 && ws.some((x) => x.startsWith(t) || t.startsWith(x) && x.length > 3)) score += w / 2
        }
      return { p, score }
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
}

function orgId(s: CommunityState) {
  return s.account === 'org' && s.activeOrgId && s.organisations.some((o) => o.id === s.activeOrgId)
    ? s.activeOrgId
    : ORG_ID
}
function me(s: CommunityState): Volunteer {
  return s.volunteers[volunteerIndex(s)]
}
function project(s: CommunityState, id: unknown, own = false) {
  const p = s.projects.find((p) => p.id === id)
  if (!p) throw new ToolError(`No project has id ${String(id)}.`)
  if (own && p.organisationId !== orgId(s)) throw new ToolError('That project belongs to another organisation.')
  return p
}
const taken = (s: CommunityState, p: Project, roleId: string, shiftId: string) =>
  s.assignments.filter(
    (a) => a.projectId === p.id && a.roleId === roleId && a.shiftId === shiftId && a.status === 'accepted',
  ).length
function brief(s: CommunityState, p: Project) {
  return {
    id: p.id,
    title: p.title,
    organisation: s.organisations.find((o) => o.id === p.organisationId)?.name,
    cause: p.cause,
    district: p.district,
    locality: p.locality,
    mode: p.mode,
    status: p.status,
    dates: [...new Set(p.shifts.map((t) => t.date))].slice(0, 4),
    roles: p.roles.map((r) => ({ name: r.name, count: r.count, skills: r.skills })),
  }
}
function person(v: Volunteer) {
  return {
    id: v.id,
    name: v.name,
    age: v.age,
    district: v.district,
    locality: v.locality,
    skills: v.skills,
    languages: v.languages,
    causes: v.causes,
    verified: v.verified,
    confirmedHours: v.confirmedHours,
  }
}
const assignmentView = (s: CommunityState) => (a: CommunityState['assignments'][number]) => {
  const p = s.projects.find((p) => p.id === a.projectId)
  const shift = p?.shifts.find((t) => t.id === a.shiftId)
  return {
    assignmentId: a.id,
    projectId: a.projectId,
    project: p?.title,
    role: p?.roles.find((r) => r.id === a.roleId)?.name,
    date: shift?.date,
    time: shift ? `${shift.start}-${shift.end}` : undefined,
    status: a.status,
    checkedIn: !!a.checkedIn,
    hours: a.attendedHours,
  }
}
const pick = <T extends string>(values: unknown, allowed: readonly T[]) =>
  Array.isArray(values) ? values.filter((v): v is T => allowed.includes(v as T)) : undefined

/** Runs one read tool, or a confirmed write tool. Returns a compact JSON-able result. */
export function runTool(name: string, args: Json, ctx: ToolCtx): unknown {
  const def = TOOL_DEFS.find((t) => t.name === name)
  if (!def || !def.roles.includes(ctx.role)) throw new ToolError(`Tool ${name} is not available here.`)
  const s = ctx.state
  switch (name) {
    case 'search_projects': {
      const ranked = searchProjects(s, String(args.query ?? ''), {
        district: args.district as string | undefined,
        cause: args.cause as string | undefined,
        mode: args.mode as string | undefined,
        skill: args.skill as string | undefined,
        status: (args.status as string) || 'recruiting',
        dateFrom: typeof args.dateFrom === 'string' ? args.dateFrom : undefined,
        dateTo: typeof args.dateTo === 'string' ? args.dateTo : undefined,
      })
      const limit = Math.min(10, Number(args.limit) || 6)
      return { total: ranked.length, results: ranked.slice(0, limit).map((x) => brief(s, x.item)) }
    }
    case 'search_help': {
      const hits = searchKnowledge(String(args.query ?? ''), 3)
      return hits.length
        ? { results: hits.map((h) => ({ id: h.item.id, title: h.item.title, text: h.item.text })) }
        : { results: [], note: 'Nothing in the help notes matches that.' }
    }
    case 'get_project': {
      const p = project(s, args.projectId)
      return {
        ...brief(s, p),
        description: p.description.slice(0, 600),
        expectedHours: p.expectedHours,
        youthSafe: p.youthSafe,
        safety: p.safety,
        shifts: p.shifts.map((t) => ({ id: t.id, date: t.date, start: t.start, end: t.end, hours: t.hours })),
        roles: p.roles.map((r) => ({
          id: r.id,
          name: r.name,
          count: r.count,
          skills: r.skills,
          languages: r.languages,
          minimumAge: r.minimumAge,
          womenOnly: r.womenOnly,
          placesLeftPerShift: Object.fromEntries(p.shifts.map((t) => [t.id, Math.max(0, r.count - taken(s, p, r.id, t.id))])),
        })),
        page: `/projects/${p.id}`,
      }
    }
    case 'open_page': {
      const path = String(args.path ?? '')
      const ok = /^\/(projects(\/[\w-]+)?|saathi|help|volunteer\/(dashboard|commitments|certificates|match)|org\/(dashboard|projects|post|team(\/[\w-]+)?|project\/[\w-]+)|verify\/[\w-]+)$/.test(path)
      if (!ok) throw new ToolError(`${path} is not a page Saathi can open.`)
      ctx.navigate(path)
      return { opened: path }
    }
    case 'my_profile': {
      const v = me(s)
      return { ...person(v), travelKm: v.travelKm, preferredMode: v.preferredMode ?? 'either', availability: v.availability }
    }
    case 'recommend_projects': {
      const v = me(s)
      const limit = Math.min(8, Number(args.limit) || 5)
      return {
        matches: scoreProjects(v, s.projects).slice(0, limit).map((m) => ({
          projectId: m.projectId,
          title: m.projectTitle,
          score: m.score,
          breakdown: m.breakdown,
          distanceKm: m.distanceKm,
          roleId: m.roleId,
          role: s.projects.find((p) => p.id === m.projectId)?.roles.find((r) => r.id === m.roleId)?.name,
          eligibleShifts: m.shifts.map((t) => ({ id: t.id, date: t.date, start: t.start, end: t.end })),
          reason: m.reason,
        })),
      }
    }
    case 'my_commitments': {
      const v = me(s)
      return {
        commitments: s.assignments.filter((a) => a.volunteerId === v.id).map(assignmentView(s)),
        certificates: s.certificates
          .filter((c) => c.volunteerId === v.id)
          .map((c) => ({ id: c.id, project: s.projects.find((p) => p.id === c.projectId)?.title, hours: c.hours, issuedAt: c.issuedAt.slice(0, 10) })),
        confirmedHours: v.confirmedHours,
      }
    }
    case 'my_org_projects': {
      const id = orgId(s)
      return {
        organisation: s.organisations.find((o) => o.id === id)?.name,
        projects: s.projects
          .filter((p) => p.organisationId === id)
          .map((p) => {
            const mine = s.assignments.filter((a) => a.projectId === p.id)
            const n = (st: string) => mine.filter((a) => a.status === st).length
            return { ...brief(s, p), applied: n('applied'), invited: n('invited'), confirmed: n('accepted'), declined: n('declined') }
          }),
      }
    }
    case 'list_applicants': {
      const p = project(s, args.projectId, true)
      return {
        project: p.title,
        people: s.assignments
          .filter((a) => a.projectId === p.id)
          .map((a) => {
            const v = s.volunteers.find((v) => v.id === a.volunteerId)
            return { ...assignmentView(s)(a), volunteerId: a.volunteerId, name: v?.name, age: v?.age, district: v?.district, skills: v?.skills, verified: v?.verified }
          }),
      }
    }
    case 'search_volunteers': {
      const rows = searchVolunteers(s.volunteers, String(args.query ?? ''), {
        district: args.district as string | undefined,
        skill: args.skill as string | undefined,
        language: args.language as string | undefined,
      })
      const limit = Math.min(10, Number(args.limit) || 6)
      return { total: rows.length, results: rows.slice(0, limit).map((x) => person(x.item)) }
    }
    case 'suggest_team': {
      const p = project(s, args.projectId, true)
      const draft = buildTeam(p, s.volunteers, s.assignments, s.projects)
      return {
        project: p.title,
        picks: draft.picks.map((x) => ({
          ...x,
          role: p.roles.find((r) => r.id === x.roleId)?.name,
          date: p.shifts.find((t) => t.id === x.shiftId)?.date,
        })),
        gaps: draft.gaps,
      }
    }
    case 'impact_summary': {
      const id = orgId(s)
      const ids = new Set(
        s.projects.filter((p) => p.organisationId === id && (!args.projectId || p.id === args.projectId)).map((p) => p.id),
      )
      if (args.projectId && !ids.size) throw new ToolError('That project is not one of yours.')
      const done = s.assignments.filter((a) => ids.has(a.projectId) && a.status === 'accepted' && a.checkedIn)
      return {
        verifiedHours: done.reduce((n, a) => n + (a.attendedHours ?? 0), 0),
        volunteersCheckedIn: new Set(done.map((a) => a.volunteerId)).size,
        certificates: s.certificates.filter((c) => ids.has(c.projectId)).length,
        peopleReached: s.projects.filter((p) => ids.has(p.id)).reduce((n, p) => n + (p.impact?.peopleReached ?? 0), 0) || undefined,
      }
    }
  }
  // Writes: validate here so the confirm card only ever shows something that can run.
  return runWrite(name, args, ctx)
}

function runWrite(name: string, args: Json, ctx: ToolCtx): unknown {
  const s = ctx.state
  const vId = ctx.role === 'volunteer' ? me(s).id : undefined
  const ownAssignment = (id: unknown) => {
    const a = s.assignments.find((a) => a.id === id)
    if (!a) throw new ToolError(`No assignment has id ${String(id)}.`)
    if (ctx.role === 'org') project(s, a.projectId, true)
    else if (a.volunteerId !== vId) throw new ToolError('That assignment is not yours.')
    return a
  }
  switch (name) {
    case 'apply_to_shift':
      ctx.update((x) => applyForShift(x, String(args.projectId), vId!, String(args.roleId), String(args.shiftId)))
      return { done: 'applied', status: 'applied', note: 'The organisation confirms next.' }
    case 'respond_to_invite':
      ownAssignment(args.assignmentId)
      ctx.update((x) => respondToInvite(x, String(args.assignmentId), vId!, !!args.accept))
      return { done: args.accept ? 'invitation accepted' : 'invitation declined' }
    case 'check_in': {
      let hours: number | undefined
      ownAssignment(args.assignmentId)
      ctx.update((x) => {
        checkIn(x, String(args.assignmentId), vId)
        hours = x.assignments.find((a) => a.id === args.assignmentId)?.attendedHours
      })
      return { done: 'checked in', hours }
    }
    case 'update_my_profile': {
      const i = volunteerIndex(s)
      const district = args.district && (UP_DISTRICTS as readonly string[]).includes(String(args.district)) ? String(args.district) : undefined
      const change = {
        district,
        locality: typeof args.locality === 'string' ? args.locality.slice(0, 80) : undefined,
        travelKm: typeof args.travelKm === 'number' ? Math.max(0, Math.min(200, Math.round(args.travelKm))) : undefined,
        preferredMode: args.preferredMode === 'online' || args.preferredMode === 'on-site' ? args.preferredMode : undefined,
        skills: pick(args.skills, SKILLS),
        languages: pick(args.languages, LANGUAGES),
        causes: pick(args.causes, CAUSES) as Cause[] | undefined,
        availability: Array.isArray(args.availability)
          ? args.availability.filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))
          : undefined,
      }
      const set = Object.fromEntries(Object.entries(change).filter(([, v]) => v !== undefined))
      if (!Object.keys(set).length) throw new ToolError('Nothing valid to change.')
      ctx.update((x) => Object.assign(x.volunteers[i], set))
      return { done: 'profile updated', changed: set }
    }
    case 'accept_application':
      ownAssignment(args.assignmentId)
      ctx.update((x) => confirmApplication(x, String(args.assignmentId)))
      return { done: 'application confirmed' }
    case 'decline_application':
      ownAssignment(args.assignmentId)
      ctx.update((x) => declineApplication(x, String(args.assignmentId)))
      return { done: 'application declined' }
    case 'invite_volunteer':
      project(s, args.projectId, true)
      ctx.update((x) => inviteVolunteer(x, String(args.projectId), String(args.volunteerId), String(args.roleId), String(args.shiftId)))
      return { done: 'invitation sent' }
    case 'publish_project': {
      const draft = projectDraft(args)
      const id = `project-${Date.now()}`
      ctx.update((x) => {
        const p = structuredClone(draft)
        p.id = id
        p.status = 'recruiting'
        p.organisationId = orgId(x)
        x.projects.unshift(p)
      })
      return { done: 'project published', projectId: id, title: draft.title, page: `/org/team/${id}` }
    }
  }
  throw new ToolError(`Tool ${name} is not available here.`)
}

export function projectDraft(args: Json): Project {
  if (!(UP_DISTRICTS as readonly string[]).includes(String(args.district))) throw new ToolError('Pick a district in Uttar Pradesh.')
  if (!String(args.locality ?? '').trim()) throw new ToolError('Say where it happens (a public venue).')
  const fields: DraftFields = {
    title: typeof args.title === 'string' ? args.title.slice(0, 90) : undefined,
    district: String(args.district),
    locality: String(args.locality).slice(0, 80),
    cause: CAUSES.includes(args.cause as Cause) ? (args.cause as Cause) : undefined,
    skills: pick(args.skills, SKILLS),
    languages: pick(args.languages, LANGUAGES),
    count: typeof args.count === 'number' ? args.count : undefined,
    date: typeof args.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(args.date) ? args.date : undefined,
    days: typeof args.days === 'number' ? args.days : undefined,
    start: typeof args.start === 'string' && /^\d{2}:\d{2}$/.test(args.start) ? args.start : undefined,
    end: typeof args.end === 'string' && /^\d{2}:\d{2}$/.test(args.end) ? args.end : undefined,
    mode: args.mode === 'online' || args.mode === 'on-site' ? args.mode : undefined,
    womenOnly: typeof args.womenOnly === 'boolean' ? args.womenOnly : undefined,
    youthSafe: typeof args.youthSafe === 'boolean' ? args.youthSafe : undefined,
    firstAider: typeof args.firstAider === 'boolean' ? args.firstAider : undefined,
  }
  const p = draftProject(fields).project
  if (p.shifts.some((t) => t.end <= t.start)) throw new ToolError('A shift ends before it starts.')
  return p
}

/** Plain-language description for the confirm card. Throws if the action cannot run. */
export function describeWrite(name: string, args: Json, s: CommunityState, role: HarnessRole): { title: string; lines: string[] } {
  const p = args.projectId ? project(s, args.projectId, role === 'org') : undefined
  const shift = p?.shifts.find((t) => t.id === args.shiftId)
  const roleRow = p?.roles.find((r) => r.id === args.roleId)
  const a = args.assignmentId ? s.assignments.find((x) => x.id === args.assignmentId) : undefined
  const ap = a && s.projects.find((x) => x.id === a.projectId)
  const av = a && s.volunteers.find((v) => v.id === a.volunteerId)
  const when = (t?: { date: string; start: string; end: string }) => (t ? `${t.date}, ${t.start}-${t.end}` : '')
  if ((args.shiftId && !shift) || (args.roleId && !roleRow)) throw new ToolError('That role or shift is not part of the project.')
  if (args.assignmentId && !a) throw new ToolError(`No assignment has id ${String(args.assignmentId)}.`)
  const check = (v: Volunteer) => {
    const e = eligible(v, p!, roleRow!, shift!)
    if (!e.ok) throw new ToolError(`Not eligible for this role and shift: ${e.reasons.join('; ')}.`)
  }
  switch (name) {
    case 'apply_to_shift':
      check(me(s))
      return { title: `Apply to ${p!.title}`, lines: [`Role: ${roleRow!.name}`, `Shift: ${when(shift)}`, `${p!.locality}, ${p!.district}`] }
    case 'respond_to_invite':
      return { title: `${args.accept ? 'Accept' : 'Decline'} invitation`, lines: [`${ap?.title}`, when(ap?.shifts.find((t) => t.id === a!.shiftId))] }
    case 'check_in':
      return { title: 'Check in', lines: [`${ap?.title}`, when(ap?.shifts.find((t) => t.id === a!.shiftId))] }
    case 'update_my_profile':
      return {
        title: 'Update my profile',
        lines: Object.entries(args).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : String(v)}`),
      }
    case 'accept_application':
    case 'decline_application':
      return {
        title: `${name === 'accept_application' ? 'Confirm' : 'Decline'} ${av?.name ?? 'applicant'}`,
        lines: [`${ap?.title}`, `Role: ${ap?.roles.find((r) => r.id === a!.roleId)?.name}`, when(ap?.shifts.find((t) => t.id === a!.shiftId))],
      }
    case 'invite_volunteer': {
      const v = s.volunteers.find((v) => v.id === args.volunteerId)
      if (!v) throw new ToolError(`No volunteer has id ${String(args.volunteerId)}.`)
      check(v)
      return { title: `Invite ${v.name}`, lines: [p!.title, `Role: ${roleRow!.name}`, `Shift: ${when(shift)}`] }
    }
    case 'publish_project': {
      const d = projectDraft(args)
      return {
        title: `Publish "${d.title}"`,
        lines: [
          `${d.locality}, ${d.district} · ${d.cause} · ${d.mode}`,
          `Shifts: ${d.shifts.map(when).join('; ')}`,
          ...d.roles.map((r) => `${r.count} × ${r.name}: ${r.skills.join(', ')} (${r.languages.join('/')})${r.womenOnly ? ', women only' : ''}`),
          d.youthSafe ? 'Youth-safe: yes' : 'Youth-safe: no',
        ],
      }
    }
  }
  throw new ToolError(`Tool ${name} is not available here.`)
}


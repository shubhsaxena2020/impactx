import { scoreProjects } from '../community/engine'
import type { ProjectMatch } from '../community/engine'
import type { CommunityState, Project, Volunteer } from '../community/types'

/** Optional per-volunteer fields owned by the app shell. Stored on the volunteer row in the demo store. */
export type VolunteerX = Volunteer & {
  savedProjectIds?: string[]
  dismissedProjectIds?: string[]
  dismissedBanners?: string[]
  headline?: string
  bio?: string
  photo?: string
}

export const ORG_ID = 'org-3' // the seeded demo organisation account

/** The organisation the signed-in 'org' account acts as: one created at sign-up, else the demo organisation. */
export function activeOrgId(s: CommunityState) {
  return s.account === 'org' && s.activeOrgId && s.organisations.some((o) => o.id === s.activeOrgId)
    ? s.activeOrgId
    : ORG_ID
}

export function firstName(name: string) {
  return name.split(' ')[0]
}

export function initials(name: string) {
  return name
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

/** Hours since a project was posted. Real posts carry a timestamp in their id; seed posts get a stable spread. */
export function postedHours(p: Project) {
  const n = Number(p.id.replace('project-', ''))
  if (n > 1e11) return Math.max(0, (Date.now() - n) / 36e5)
  return 1 + (n - 1) * 9
}

export function postedLabel(p: Project) {
  const h = postedHours(p)
  if (h < 1) return 'Posted just now'
  if (h < 24) return `Posted ${Math.floor(h)} hour${Math.floor(h) === 1 ? '' : 's'} ago`
  if (h < 48) return 'Posted yesterday'
  if (h < 24 * 14) return `Posted ${Math.floor(h / 24)} days ago`
  return `Posted ${Math.floor(h / 168)} weeks ago`
}

export function openPlaces(state: CommunityState, p: Project) {
  return Math.max(
    0,
    p.roles.reduce((n, r) => n + r.count, 0) * p.shifts.length -
      state.assignments.filter(
        (a) => a.projectId === p.id && ['accepted', 'invited'].includes(a.status),
      ).length,
  )
}

export function matchWhy(m: ProjectMatch) {
  const where = m.distanceKm === 0 ? 'in your locality' : `${m.distanceKm} km away`
  return `Fits your ${m.matchingSkills.join(', ').toLowerCase()} skills, ${where}, ${m.shifts.length} of your free dates work`
}

/** Score one volunteer against one role of a project, whatever its recruiting state. */
export function scoreFor(v: Volunteer, p: Project, roleId?: string): ProjectMatch | undefined {
  const role = p.roles.find((r) => r.id === roleId)
  const scoped = { ...p, status: 'recruiting' as const, roles: role ? [role] : p.roles }
  return scoreProjects(v, [scoped])[0]
}

const FIELDS: [string, (v: VolunteerX) => boolean, string][] = [
  ['name', (v) => !!v.name, 'Add your name'],
  ['district', (v) => !!v.district, 'Add your district'],
  ['locality', (v) => !!v.locality && v.locality !== 'District centre', 'Add your locality'],
  ['languages', (v) => v.languages.length > 0, 'Add languages'],
  ['skills', (v) => v.skills.length > 0, 'Add skills'],
  ['causes', (v) => v.causes.length > 0, 'Pick a cause'],
  ['availability', (v) => v.availability.length > 0, 'Add free dates'],
  ['mode', (v) => !!v.preferredMode, 'Choose online or on-site'],
  ['id', (v) => v.verified, 'Verify your ID'],
  ['college', (v) => v.collegeId, 'Add your college ID'],
  ['headline', (v) => !!v.headline, 'Write a headline'],
  ['bio', (v) => !!v.bio, 'Write a short bio'],
]

export function completion(v: VolunteerX) {
  const missing = FIELDS.filter(([, ok]) => !ok(v)).map(([, , hint]) => hint)
  return { percent: Math.round(((FIELDS.length - missing.length) / FIELDS.length) * 100), missing }
}

export function headlineOf(v: VolunteerX) {
  if (v.headline) return v.headline
  return v.skills.length
    ? `${v.skills.slice(0, 2).join(' and ')} volunteer in ${v.district}`
    : `Volunteer in ${v.district}`
}

export function shiftOf(state: CommunityState, projectId: string, shiftId: string) {
  return state.projects.find((p) => p.id === projectId)?.shifts.find((s) => s.id === shiftId)
}

export function niceDate(date: string) {
  return new Date(date + 'T12:00:00Z').toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
}

export const ORG_ADMIN = 'Ritika Sharma'
export const COMMUNITY_MEMBER = 'Meena Devi'

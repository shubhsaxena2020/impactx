import type { Assignment, Cause, Project, ProjectRole, Shift, Volunteer } from './types'
import { projects as seedProjects } from './seed.ts'
// Approximate district-centre coordinates, not live GPS or route distance.
const locations: Record<string, [number, number]> = {
  Lucknow: [26.85, 80.95],
  Barabanki: [26.93, 81.19],
  Kanpur: [26.45, 80.35],
  Prayagraj: [25.44, 81.85],
  Varanasi: [25.32, 82.97],
  Gorakhpur: [26.76, 83.37],
  Agra: [27.18, 78.01],
  Meerut: [28.98, 77.71],
  Noida: [28.54, 77.39],
  Bareilly: [28.37, 79.43],
  Jhansi: [25.45, 78.57],
  Bahraich: [27.57, 81.6],
  Aligarh: [27.9, 78.08],
  Hardoi: [27.4, 80.13],
  Ayodhya: [26.8, 82.2],
  Shravasti: [27.5, 82.05],
  Ghaziabad: [28.67, 77.45],
  Sitapur: [27.57, 80.68],
  Banda: [25.48, 80.33],
  Mathura: [27.49, 77.67],
  Delhi: [28.61, 77.21],
  Patna: [25.6, 85.14],
  Bengaluru: [12.97, 77.59],
  Gonda: [27.13, 81.96],
  Azamgarh: [26.07, 83.19],
  Jaunpur: [25.73, 82.68],
  Unnao: [26.55, 80.49],
  Raebareli: [26.23, 81.23],
  Moradabad: [28.84, 78.78],
  Saharanpur: [29.96, 77.55],
  Firozabad: [27.15, 78.4],
  Etawah: [26.78, 79.02],
  Mirzapur: [25.15, 82.57],
  'Lakhimpur Kheri': [27.95, 80.78],
  Sultanpur: [26.26, 82.07],
  Deoria: [26.5, 83.78],
  Basti: [26.8, 82.73],
  Fatehpur: [25.93, 80.81],
  Muzaffarnagar: [29.47, 77.7],
}
export const DISTRICTS = Object.keys(locations)
export function distanceKm(v: Volunteer, p: Project) {
  if (p.mode === 'online') return 0
  if (v.district === p.district)
    return v.locality.toLowerCase() === p.locality.toLowerCase() ? 0 : 5
  const a = locations[v.district],
    b = locations[p.district]
  if (!a || !b) return 9999
  return Math.round(Math.hypot((a[0] - b[0]) * 111, (a[1] - b[1]) * 99))
}
export function eligible(v: Volunteer, p: Project, r: ProjectRole, s: Shift) {
  const reasons: string[] = []
  if (!v.verified) reasons.push('Verification pending')
  if (v.age < 16 || v.age > 29 || v.age < r.minimumAge) reasons.push('Age rule')
  if (v.age < 18 && (!p.youthSafe || !v.guardianConsent))
    reasons.push('Youth-safe project and guardian consent required')
  if (r.womenOnly && v.gender !== 'woman') reasons.push('Organiser marked women-only')
  if (distanceKm(v, p) > v.travelKm) reasons.push('Outside travel radius')
  if (!s || !v.availability.includes(s.date)) reasons.push('No overlapping shift')
  if (!r.skills.every((x) => v.skills.includes(x))) reasons.push('Required role skill missing')
  if (!r.languages.some((x) => v.languages.includes(x))) reasons.push('No shared language')
  return { ok: !reasons.length, reasons }
}
export interface ProjectMatch {
  projectId: string
  projectTitle: string
  roleId: string
  shiftIds: string[]
  shifts: Shift[]
  score: number
  breakdown: {
    skills: number
    language: number
    distance: number
    availability: number
    cause: number
  }
  distanceKm: number
  matchingSkills: string[]
  languages: string[]
  reason: string
}
export function scoreProjects(v: Volunteer, projects: Project[]): ProjectMatch[] {
  return projects
    .filter((p) => p.status === 'recruiting' && (!v.preferredMode || p.mode === v.preferredMode))
    .flatMap((p) => {
      const candidates = p.roles
        .map((r) => {
          const shifts = p.shifts.filter((s) => eligible(v, p, r, s).ok)
          if (!shifts.length) return null
          const km = distanceKm(v, p)
          const breakdown = {
            skills: 30,
            language: 15,
            distance: km === 0 ? 20 : Math.max(0, 20 - Math.round(km / 3)),
            availability: Math.round((25 * shifts.length) / p.shifts.length),
            cause: v.causes.includes(p.cause) ? 10 : 0,
          }
          return {
            projectId: p.id,
            projectTitle: p.title,
            roleId: r.id,
            shiftIds: shifts.map((s) => s.id),
            shifts,
            score: Object.values(breakdown).reduce((a, b) => a + b, 0),
            breakdown,
            distanceKm: km,
            matchingSkills: r.skills,
            languages: r.languages.filter((l) => v.languages.includes(l)),
            reason: `${r.skills.join(', ')}; ${km} km approximate; ${shifts.length} overlapping shifts; ${r.languages.filter((l) => v.languages.includes(l)).join('/')}`,
          }
        })
        .filter((x): x is ProjectMatch => !!x)
      return candidates.sort((a, b) => b.score - a.score).slice(0, 1)
    })
    .sort((a, b) => b.score - a.score)
}
export interface TeamPick {
  volunteerId: string
  name: string
  roleId: string
  shiftId: string
  reason: string
  score: number
}
export interface TeamDraft {
  picks: TeamPick[]
  gaps: string[]
}
function overlaps(a: Shift, b: Shift) {
  return a.date === b.date && a.start < b.end && b.start < a.end
}
export function buildTeam(
  p: Project,
  volunteers: Volunteer[],
  assignments: Assignment[],
  allProjects: Project[] = [],
  instruction = '',
): TeamDraft {
  const picks: TeamPick[] = []
  const gaps: string[] = []
  const excluded = volunteers
    .filter((v) =>
      new RegExp(`(?:swap|replace|remove|without)\\s+${v.name.split(' ')[0]}`, 'i').test(
        instruction,
      ),
    )
    .map((v) => v.id)
  const preferred =
    ([
      ['Bhojpuri', /bhojpuri|भोजपुरी/i],
      ['Awadhi', /awadhi|अवधी/i],
      ['Braj', /braj|ब्रज/i],
      ['Urdu', /urdu|उर्दू/i],
      ['English', /english|अंग्रेज़ी|अंग्रेजी/i],
    ].find(([, re]) => (re as RegExp).test(instruction))?.[0] as string | undefined) ?? null
  for (const shift of p.shifts)
    for (const role of [...p.roles].sort(
      (a, b) => Number(b.skills.includes('First aid')) - Number(a.skills.includes('First aid')),
    )) {
      const existing = assignments.filter(
        (a) =>
          a.projectId === p.id &&
          a.shiftId === shift.id &&
          a.roleId === role.id &&
          ['invited', 'accepted'].includes(a.status),
      )
      let needed = role.count - existing.length
      while (needed > 0) {
        const selected = picks.filter((x) => x.shiftId === shift.id)
        const experienced = selected.some(
          (x) => (volunteers.find((v) => v.id === x.volunteerId)?.confirmedHours ?? 0) > 0,
        )
        const options = volunteers
          .filter(
            (v) =>
              !excluded.includes(v.id) &&
              eligible(v, p, role, shift).ok &&
              !selected.some((x) => x.volunteerId === v.id) &&
              !assignments.some(
                (a) =>
                  a.volunteerId === v.id &&
                  ['accepted', 'invited'].includes(a.status) &&
                  (() => {
                    const other = [p, ...allProjects]
                      .find((x) => x.id === a.projectId)
                      ?.shifts.find((s) => s.id === a.shiftId)
                    return other ? overlaps(other, shift) : false
                  })(),
              ),
          )
          .map((v) => ({
            v,
            score:
              100 -
              distanceKm(v, p) +
              (experienced && v.confirmedHours === 0 ? 8 : v.confirmedHours > 0 ? 6 : 0) +
              (preferred && v.languages.includes(preferred) ? 40 : 0),
          }))
          .sort((a, b) => b.score - a.score || a.v.id.localeCompare(b.v.id))
        const next = options[0]
        if (!next) break
        picks.push({
          volunteerId: next.v.id,
          name: next.v.name,
          roleId: role.id,
          shiftId: shift.id,
          score: Math.min(100, next.score),
          reason: `${role.skills.join(', ')}; ${role.languages.filter((l) => next.v.languages.includes(l)).join('/')}; ${distanceKm(next.v, p)} km approximate; ${shift.date} ${shift.start}–${shift.end}; ${next.v.confirmedHours ? 'experienced buddy' : 'new volunteer'}`,
        })
        needed--
      }
      if (needed > 0) gaps.push(`${role.name} · ${shift.date}: ${needed} unfilled place(s).`)
    }
  if (volunteers.some((v) => v.age < 18 && !v.guardianConsent))
    gaps.push('Under-18 profiles without guardian consent were excluded.')
  if (preferred)
    for (const shift of p.shifts) {
      const count = picks.filter(
        (p) =>
          p.shiftId === shift.id &&
          volunteers.find((v) => v.id === p.volunteerId)?.languages.includes(preferred),
      ).length
      const required = /one more|another|additional/i.test(instruction) ? 2 : 1
      if (count < required)
        gaps.push(
          `${shift.date}: requested ${required} ${preferred} speakers; found ${count}. Recruit or review this language gap.`,
        )
    }
  if (
    p.roles.some((r) => r.skills.includes('First aid')) &&
    !picks.some((x) => p.roles.find((r) => r.id === x.roleId)?.skills.includes('First aid')) &&
    !assignments.some(
      (a) =>
        a.projectId === p.id &&
        a.roleId === p.roles.find((r) => r.skills.includes('First aid'))?.id &&
        ['accepted', 'invited'].includes(a.status),
    )
  )
    gaps.push('No available first-aider. Recruit a trained lead before starting.')
  return { picks, gaps }
}
export interface DraftFields {
  title?: string
  district?: string
  locality?: string
  cause?: Cause
  skills?: string[]
  languages?: string[]
  count?: number
  date?: string
  days?: number
  mode?: 'on-site' | 'online'
  firstAider?: boolean
  womenOnly?: boolean
  youthSafe?: boolean
  start?: string
  end?: string
}
export interface ProjectDraft {
  project: Project
  confidence: Record<string, 'high' | 'medium' | 'low'>
  decisions: string[]
}
export function draftProject(fields: DraftFields, previous?: Project): ProjectDraft {
  const defaults = seedProjects[1]
  const firstAider =
    fields.firstAider ?? !!previous?.roles.some((r) => r.skills.includes('First aid'))
  const requestedSkills = fields.skills ?? previous?.roles[0]?.skills ?? ['Digital literacy']
  const generalSkills = firstAider
    ? requestedSkills.filter((s) => s !== 'First aid')
    : requestedSkills
  const date = fields.date ?? previous?.shifts[0]?.date ?? '2027-01-10'
  const days = fields.days ?? previous?.shifts.length ?? 2
  const start = fields.start ?? previous?.shifts[0]?.start ?? '09:00',
    end = fields.end ?? previous?.shifts[0]?.end ?? '12:00'
  const hours =
    (Number(end.slice(0, 2)) * 60 +
      Number(end.slice(3)) -
      Number(start.slice(0, 2)) * 60 -
      Number(start.slice(3))) /
    60
  const project: Project = {
    ...structuredClone(previous ?? defaults),
    id: previous?.id ?? 'project-draft',
    title: fields.title ?? previous?.title ?? 'Community digital literacy camp',
    district: fields.district ?? previous?.district ?? 'Barabanki',
    locality: fields.locality ?? previous?.locality ?? 'Public community hall (confirm venue)',
    cause: fields.cause ?? previous?.cause ?? 'Digital literacy',
    mode: fields.mode ?? previous?.mode ?? 'on-site',
    status: 'draft',
    shifts: Array.from({ length: days }, (_, i) => {
      const d = new Date(`${date}T12:00:00Z`)
      d.setUTCDate(d.getUTCDate() + i)
      return { id: `shift-${i + 1}`, date: d.toISOString().slice(0, 10), start, end, hours }
    }),
    roles: [
      {
        id: 'role-1',
        name: previous?.roles[0]?.name ?? 'Community volunteer',
        count: fields.count ?? previous?.roles[0]?.count ?? 3,
        skills: generalSkills.length ? generalSkills : ['Logistics'],
        languages: fields.languages ?? previous?.roles[0]?.languages ?? ['Hindi'],
        minimumAge: 16,
        womenOnly: fields.womenOnly ?? previous?.roles[0]?.womenOnly ?? false,
        notes: 'Support participants alongside the organisation lead.',
      },
    ],
    youthSafe: fields.youthSafe ?? previous?.youthSafe ?? false,
    safety: [
      'Meet only at the public venue with an organisation lead.',
      'Under-18s require guardian consent and a youth-safe project.',
    ],
    description:
      fields.title ??
      previous?.description ??
      'A practical community camp. Review this AI draft before publishing.',
  }
  if (firstAider)
    project.roles.push({
      id: 'role-2',
      name: 'First-aid lead',
      count: 1,
      skills: ['First aid'],
      languages: ['Hindi'],
      minimumAge: 18,
      womenOnly: false,
      notes: 'Trained first-aider required; no medical procedures.',
    })
  project.expectedHours = project.shifts.reduce((n, s) => n + s.hours, 0)
  const confidence = Object.fromEntries(
    [
      'title',
      'district',
      'locality',
      'cause',
      'skills',
      'languages',
      'count',
      'date',
      'days',
      'mode',
      'youthSafe',
    ].map((k) => [k, k in fields ? 'high' : 'low']),
  ) as ProjectDraft['confidence']
  const decisions: string[] = []
  if (!fields.date && !previous)
    decisions.push('Default dates: 10–11 January 2027, 09:00–12:00 IST. Confirm dates and times.')
  if (!fields.locality && !previous)
    decisions.push('Confirm the exact public venue and organisation lead.')
  if (!fields.count && !previous)
    decisions.push('Default: 3 volunteers per shift. Participant headcount is not volunteer count.')
  if (!fields.youthSafe && !previous)
    decisions.push('Youth-safe is off until the organiser confirms supervision.')
  return { project, confidence, decisions }
}

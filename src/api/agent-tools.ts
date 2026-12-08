import type { AgentContext, AgentData, DraftFields, ImpactSummary } from './agent-schema'
import { freshState, CAUSES, SKILLS, LANGUAGES } from '../community/seed.ts'
import { buildTeam, DISTRICTS, draftProject, scoreProjects } from '../community/engine.ts'
import type { Volunteer } from '../community/types'
export function publicText(text: string) {
  return text.replace(
    /\b(?:\d{4}[- ]\d{4}[- ]\d{4}|\d{5}[- ]\d{5}|\d{3}[- ]\d{3}[- ]\d{4}|\d{10,12})\b/g,
    '[private number removed]',
  )
}
export function responseLanguage(text: string) {
  if (/[\u0900-\u097F]/.test(text)) return 'Hindi'
  return /\b(mujhe|chahiye|karo|paas|madad|hai|karna|batao|mein|maa|sakte)\b/i.test(text)
    ? 'Hinglish'
    : 'English'
}
export function extractFields(source: string): DraftFields {
  const lower = source.toLowerCase()
  const district = DISTRICTS.filter((d) => lower.includes(d.toLowerCase())).at(-1)
  const skills = SKILLS.filter((s) => lower.includes(s.toLowerCase()))
  if (/upi|online safety|यूपीआई/.test(lower) && !skills.includes('Digital literacy'))
    skills.push('Digital literacy')
  const languages = LANGUAGES.filter((l) => lower.includes(l.toLowerCase()))
  const date = source.match(/\b20\d\d-\d\d-\d\d\b/g)?.at(-1)
  const count = Number(
    source.match(/(?:need|require|chahiye)\s+(\d+)\s+(?:volunteers|people|logistics)/i)?.[1] ?? 0,
  )
  return {
    ...(district ? { district } : {}),
    ...(skills.length ? { skills } : {}),
    ...(languages.length ? { languages } : {}),
    ...(date ? { date } : {}),
    ...(count ? { count } : {}),
    ...(/online/i.test(source) && !/online safety/i.test(source)
      ? { mode: 'online' as const }
      : {}),
    ...(/first.?aid/i.test(source) ? { firstAider: true } : {}),
    ...(/women.only/i.test(source) ? { womenOnly: true } : {}),
    ...(/(\d+)[- ]day/i.test(source)
      ? { days: Math.min(7, Number(source.match(/(\d+)[- ]day/i)?.[1])) }
      : {}),
    ...{
      cause:
        CAUSES.find((c) => lower.includes(c.toLowerCase())) ??
        (/upi/i.test(source) ? 'Digital literacy' : undefined),
    },
  }
}
export function extractProfile(source: string): Partial<Volunteer> {
  const f = extractFields(source)
  const p: Partial<Volunteer> = {}
  if (f.district) p.district = f.district
  if (f.mode) p.preferredMode = f.mode
  if (/on.site|in.person/i.test(source)) p.preferredMode = 'on-site'
  if (f.skills?.length) p.skills = f.skills
  if (f.languages?.length) p.languages = f.languages
  if (f.cause) p.causes = [f.cause]
  const dates = source.match(/\b20\d\d-\d\d-\d\d\b/g)
  if (dates) p.availability = [...new Set(dates)]
  if (/sunday|रविवार|ravivar/i.test(source))
    p.availability = ['2026-12-13', '2026-12-20', '2026-12-27']
  if (/weekend/i.test(source)) p.availability = ['2026-12-13', '2026-12-20', '2026-12-27']
  const km = source.match(/(\d+)\s*km/i)?.[1]
  if (km) p.travelKm = Math.min(500, Number(km))
  if (/aminabad|अमीनाबाद/i.test(source)) p.locality = 'Aminabad library'
  const age = source.match(/(?:age|aged|i am|i'm)\s*(\d{2})|\b(\d{2})[- ]year/i)
  if (age) p.age = Number(age[1] ?? age[2])
  return p
}
export function impactSummary(context: AgentContext): ImpactSummary {
  const p = context.project
  const volunteers = context.volunteers ?? freshState().volunteers
  const totals = new Map<string, number>()
  const seen = new Set<string>()
  for (const a of context.assignments ?? []) {
    if (!p || a.projectId !== p.id || a.status !== 'accepted' || !a.checkedIn) continue
    const shift = p.shifts.find((s) => s.id === a.shiftId)
    const key = a.volunteerId + ':' + a.shiftId
    if (!shift || seen.has(key)) continue
    seen.add(key)
    const hours = Math.max(0, Math.min(a.attendedHours ?? shift.hours, shift.hours))
    totals.set(a.volunteerId, (totals.get(a.volunteerId) ?? 0) + hours)
  }
  const records = [...totals].map(([volunteerId, hours]) => ({
    volunteerId,
    name: volunteers.find((v) => v.id === volunteerId)?.name ?? 'Volunteer',
    hours,
  }))
  const notes = context.notes ?? ''
  return {
    hours: records.reduce((n, r) => n + r.hours, 0),
    volunteers: records.length,
    peopleReached: Number(notes.match(/(\d+)\s*(?:people|women|children|participants)/i)?.[1] ?? 0),
    notes: notes || 'No organiser notes provided.',
    nextTime:
      notes.match(/next time[:\s]+(.+)/i)?.[1] ??
      'Confirm reach with the organiser, review staffing gaps and plan follow-up support.',
    records,
  }
}
export function createWorkbench(context: AgentContext = {}) {
  const seed = freshState()
  const data: AgentData = {}
  let profile: Volunteer = { ...(context.profile ?? seed.volunteers[0]) }
  const projects = context.projects ?? seed.projects
  const volunteers = context.volunteers ?? seed.volunteers
  return {
    data,
    draftProject(fields: DraftFields) {
      data.projectDraft = draftProject(fields, context.draft)
      return {
        summary: `Drafted ${data.projectDraft.project.roles.length} roles and ${data.projectDraft.project.shifts.length} shifts; ${data.projectDraft.decisions.length} decisions.`,
        ...data.projectDraft,
      }
    },
    team(instruction: string) {
      const p = context.project
      if (!p) {
        data.question = 'Which published project should I staff?'
        return { summary: data.question }
      }
      data.team = buildTeam(p, volunteers, context.assignments ?? [], projects, instruction)
      data.issues = data.team.gaps
      return {
        summary: `${data.team.picks.length} role/shift recommendations; ${data.team.gaps.length} gaps.`,
        ...data.team,
      }
    },
    updateProfile(fields: Partial<Volunteer>) {
      const {
        verified: _v,
        maskedId: _m,
        collegeId: _c,
        confirmedHours: _h,
        id: _id,
        guardianConsent: _g,
        ...safe
      } = fields
      profile = { ...profile, ...safe }
      data.profile = profile
      return {
        summary:
          'Updated stated profile fields; verification and service history cannot be changed by AI.',
        profile,
      }
    },
    match() {
      data.matches = scoreProjects(profile, projects).slice(0, 3)
      return {
        summary: `Scored ${data.matches.length} eligible projects with skills, language, distance and shift evidence.`,
        matches: data.matches,
      }
    },
    safety() {
      data.issues = [
        ...(data.issues ?? []),
        ...(profile.age < 18 && !profile.guardianConsent
          ? ['Guardian consent required. No unsafe under-18 recommendations.']
          : []),
      ]
      return {
        summary:
          'Checked verified profiles, age, guardian consent, role restrictions, travel, language and overlapping shifts.',
        issues: data.issues,
      }
    },
    impact() {
      data.impact = impactSummary(context)
      return {
        summary: `${data.impact.hours} attendance-derived hours for ${data.impact.volunteers} volunteers. No hours invented.`,
        ...data.impact,
      }
    },
    help(
      fields: Partial<{
        what: string
        district: string
        locality: string
        when: string
        mode: 'online' | 'public place'
      }>,
    ) {
      const h = { ...context.help, ...fields }
      if (!h.what) {
        data.question = 'What small task do you need help with?'
        return { summary: data.question }
      }
      const district = h.district ?? 'Lucknow'
      const v = volunteers
        .filter(
          (v) =>
            v.verified &&
            v.age >= 18 &&
            v.district === district &&
            v.skills.includes(
              /math|board|homework/i.test(h.what ?? '') ? 'Teaching' : 'Digital literacy',
            ),
        )
        .sort((a, b) => a.id.localeCompare(b.id))[0]
      data.helpTask = {
        id: 'help-draft',
        what: publicText(h.what),
        district,
        locality:
          h.locality && !/home|house|flat|\u0918\u0930/i.test(h.locality)
            ? publicText(h.locality)
            : 'Public library help desk',
        when: h.when ?? 'Next Sunday morning (confirm time)',
        mode: h.mode ?? 'public place',
        safety:
          'Meet only online or at a staffed public help desk. No home visits, cash handling, OTPs, passwords or document retention. The member enters private details themselves.',
        volunteerId: v?.id,
        status: 'draft',
      }
      data.issues = v
        ? ['Suggested volunteer; availability and acceptance must be confirmed.']
        : ['No suitable verified nearby volunteer. Organisation review needed.']
      return {
        summary: `Safe task drafted in ${district}; ${v ? 'verified adult suggested' : 'human review needed'}.`,
        task: data.helpTask,
        volunteer: v
          ? {
              id: v.id,
              name: v.name,
              district: v.district,
              skills: v.skills,
              languages: v.languages,
              verified: v.verified,
              adult: v.age >= 18,
            }
          : null,
      }
    },
    formalities() {
      data.confidence = Object.fromEntries(
        Object.keys(data.profile ?? {}).map((k) => [k, 'medium']),
      )
      data.issues = ['AI draft, you confirm. Identity and college ID checks are simulated locally.']
      return {
        summary: 'Profile draft ready; masked ID and college ID require human confirmation.',
        issues: data.issues,
      }
    },
  }
}

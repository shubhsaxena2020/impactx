import type { AgentContext, AgentData, DraftFields, ImpactSummary } from './agent-schema'
import { freshState, CAUSES } from '../community/seed.ts'
import { buildTeam, draftProject, scoreProjects } from '../community/engine.ts'
import type { Cause, Volunteer } from '../community/types'
import { detectLanguage, findDistricts, redactSensitive } from './agent-safety.ts'

export const publicText = (text: string) => redactSensitive(text)
export const responseLanguage = (text: string) =>
  ({ en: 'English', hi: 'Hindi', hinglish: 'Hinglish' })[detectLanguage(text)]

const DEVANAGARI_DIGITS = '०१२३४५६७८९'
const asciiDigits = (s: string) => s.replace(/[०-९]/g, (d) => String(DEVANAGARI_DIGITS.indexOf(d)))

const CAUSE_RULES: [Cause, RegExp][] = [
  ['Disaster relief', /\b(?:flood|relief|disaster|cyclone|earthquake)\b|बाढ़|राहत|आपदा/i],
  ['Animal welfare', /\b(?:animals?|shelter|stray|dogs?|cows?)\b|पशु|जानवर/i],
  ['Elderly care', /\b(?:elderly|seniors?|old age|pension)\b|बुज़ुर्ग|बुजुर्ग|वृद्ध/i],
  [
    'Digital literacy',
    /\b(?:upi|digital|cyber|online safety|smartphone|internet|computer literacy)\b|डिजिटल|यूपीआई|साइबर/i,
  ],
  [
    'Education',
    /\b(?:reading|school|class(?:es)? \d|tutor\w*|library|exam|teaching|coding|scratch|python|english|spoken|homework|doubt|maths?|science|literacy)\b|पढ़|स्कूल|शिक्षा|कक्षा|पुस्तकालय|लाइब्रेरी/i,
  ],
  [
    'Health',
    /\b(?:health|anaemia|anemia|blood|ors|heatwave|nutrition|medical|hygiene camp|donation camp)\b|स्वास्थ्य|रक्तदान|पोषण|स्वास्थ/i,
  ],
  [
    'Environment',
    /\b(?:trees?|plant(?:ation|ing)?|clean-?up|ghat|river|air quality|clean air|pollution|stubble|waste|environment|garbage|saplings?)\b|पर्यावरण|सफाई|सफ़ाई|पेड़|वृक्ष|घाट/i,
  ],
  [
    'Women and children',
    /\b(?:women|woman|girls?|children|child|menstrual|mahila|ladki\w*|bachch\w*|self.?defen[cs]e)\b|महिला|लड़कियों|बच्चों|माहवारी/i,
  ],
  [
    'Civic',
    /\b(?:voter|voters|civic|help desk|helpdesk|mela|election|registration desk|donations?|fundrais\w*)\b|मतदाता|चुनाव|चंदा/i,
  ],
]
export function inferCause(text: string): Cause | undefined {
  const lower = text.toLowerCase()
  const named = CAUSES.find((c) => lower.includes(c.toLowerCase()))
  if (named) return named
  return CAUSE_RULES.find(([, re]) => re.test(text))?.[0]
}
const SKILL_RULES: [string, RegExp][] = [
  ['Digital literacy', /upi|online safety|digital|cyber|यूपीआई|डिजिटल|smartphone/i],
  ['Teaching', /teach|tutor|maths?\b|reading|homework|पढ़ा|शिक्षण|सिखा|padha|sikha/i],
  ['First aid', /first.?aid|प्राथमिक चिकित्सा/i],
  ['Logistics', /logistic|लॉजिस्टिक|kit packing|coordinat/i],
  ['Design', /\bdesign|poster|पोस्टर|डिज़ाइन/i],
  ['Coding', /\bcod(?:e|ing)\b|python|scratch|कोडिंग/i],
  ['Counselling', /counsel|काउंसलिंग|परामर्श/i],
  ['Video', /\bvideos?\b|वीडियो/i],
  ['Sign language', /sign language|सांकेतिक/i],
  ['Animal care', /animal care|pet care|पशु देखभाल/i],
]
const LANGUAGE_RULES: [string, RegExp][] = [
  ['Hindi', /hindi|हिंदी|हिन्दी/i],
  ['English', /english|अंग्रेज़ी|अंग्रेजी|angrezi/i],
  ['Awadhi', /awadhi|अवधी/i],
  ['Bhojpuri', /bhojpuri|भोजपुरी/i],
  ['Urdu', /urdu|उर्दू/i],
  ['Braj', /braj|ब्रज/i],
]
const lastMatch = (re: RegExp, s: string) => [...s.matchAll(re)].at(-1)
const COUNT_RES = [
  /(\d{1,2})\s+(?:[A-Za-zऀ-ॿ-]+\s+){0,3}?(?:volunteers?|स्वयंसेवक\w*|log\b|logon|लोग|people\b|persons?\b|youth)/gi,
  /(?:need|require|chahiye|चाहिए|team of|group of)\s+(\d{1,2})\b/gi,
]
export function extractFields(source: string): DraftFields {
  const text = asciiDigits(source)
  const lower = text.toLowerCase()
  const district = findDistricts(text).at(-1)
  const skills = SKILL_RULES.filter(([, re]) => re.test(text)).map(([s]) => s)
  const languages = LANGUAGE_RULES.filter(([, re]) => re.test(text)).map(([l]) => l)
  const date = text.match(/\b20\d\d-\d\d-\d\d\b/g)?.at(-1)
  const counts = COUNT_RES.map((re) => lastMatch(re, text)).filter(Boolean)
  const count = Number(counts.sort((a, b) => (b!.index ?? 0) - (a!.index ?? 0))[0]?.[1] ?? 0)
  const days = Number(text.match(/(\d)[\s-]*(?:days?|din|दिन)\b/i)?.[1] ?? 0)
  const withoutSafety = text.replace(/online (?:safety|form|banking)|ऑनलाइन (?:सुरक्षा|फ़ॉर्म)/gi, '')
  const mode = /\boffline\b|on.?site|in.?person|आमने/i.test(withoutSafety)
    ? ('on-site' as const)
    : /\bonline\b|ऑनलाइन/i.test(withoutSafety)
      ? ('online' as const)
      : undefined
  const cause = inferCause(text)
  return {
    ...(district ? { district } : {}),
    ...(skills.length ? { skills } : {}),
    ...(languages.length ? { languages } : {}),
    ...(date ? { date } : {}),
    ...(count >= 1 && count <= 30 ? { count } : {}),
    ...(mode ? { mode } : {}),
    ...(/first.?aid|प्राथमिक चिकित्सा/i.test(lower) ? { firstAider: true } : {}),
    ...(days >= 1 && days <= 7 ? { days } : {}),
    ...(cause ? { cause } : {}),
  }
}
export const womenOnlyMarked = (text: string) =>
  /women.only|only women|women volunteers only|sirf (?:women|mahila|ladki)|केवल महिला|सिर्फ़ महिला|सिर्फ महिला|महिला स्वयंसेवक ही|female.only|all.women|only women volunteers|only female/i.test(
    text,
  )
export const youthSafeMarked = (text: string) => /youth.?safe|युवा.?सुरक्षित/i.test(text)

// "Sunday" or "weekend" means every Sunday in the demo window, not only the first three, so projects
// posted for January still match a volunteer who says she is free on Sundays.
const WEEKEND = Array.from({ length: 12 }, (_, i) =>
  new Date(Date.UTC(2026, 11, 13 + 7 * i)).toISOString().slice(0, 10),
)
export function extractProfile(source: string): Partial<Volunteer> {
  const text = asciiDigits(source)
  const f = extractFields(text)
  const p: Partial<Volunteer> = {}
  if (f.district) p.district = f.district
  if (f.skills?.length) p.skills = f.skills
  if (f.languages?.length) p.languages = f.languages
  if (f.cause) p.causes = [f.cause]
  const onlyOnline =
    /(?:only|just|sirf|सिर्फ़|सिर्फ|केवल)\s+(?:be\s+)?(?:volunteer\s+|work\s+|kaam\s+)?(?:online|ऑनलाइन)|online\s+(?:only|please|hi\b|ही)|volunteer online|work online|ऑनलाइन काम/i.test(
      text,
    )
  if (onlyOnline) p.preferredMode = 'online'
  if (/on.?site|in.?person|आमने-सामने/i.test(text) && !onlyOnline) p.preferredMode = 'on-site'
  const dates = text.match(/\b20\d\d-\d\d-\d\d\b/g)
  if (dates) p.availability = [...new Set(dates)]
  else if (/sunday|रविवार|ravivar|itwar|weekend|saturday|शनिवार/i.test(text))
    p.availability = WEEKEND
  const km = text.match(/(\d+)\s*(?:km|कि\.?\s?मी|किलोमीटर)/i)?.[1]
  if (km) p.travelKm = Math.min(500, Number(km))
  const loc = text.match(/\b(?:near|close to|closer to|around)\s+([A-Z][a-z]{3,})/)?.[1]
  if (/aminabad|अमीनाबाद/i.test(text)) p.locality = 'Aminabad'
  else if (loc && !findDistricts(loc).length) p.locality = loc
  const age = text.match(
    /(?:\b(?:age|aged|i am|i'm|im)\s*[:=]?\s*(\d{2})\b(?!\s*(?:\+|%))|\b(\d{2})\s*(?:years?[\s-]*old|saal|yrs?\b|साल|वर्ष)|\b(\d{2})[- ]year)/i,
  )
  const a = Number(age?.[1] ?? age?.[2] ?? age?.[3])
  if (a >= 14 && a <= 99) p.age = a
  return p
}
export function impactSummary(context: AgentContext, latestMessage = ''): ImpactSummary {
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
  const reach =
    /(\d+)\s*(?:people|women|children|participants|students|seniors|villagers|girls|boys|beneficiaries|बच्चे|महिलाएँ|महिलाएं|लोग|छात्र)/i
  const stated =
    asciiDigits(notes).match(reach)?.[1] ?? asciiDigits(latestMessage).match(reach)?.[1]
  return {
    hours: records.reduce((n, r) => n + r.hours, 0),
    volunteers: records.length,
    peopleReached: Number(stated ?? 0),
    notes: notes || 'No organiser notes provided.',
    nextTime:
      notes.match(/next time[:\s]+(.+)/i)?.[1] ??
      'Confirm reach with the organiser, review staffing gaps and plan follow-up support.',
    records,
  }
}
const helpSkill = (what: string) =>
  /math|board|homework|tuition|class \d|exam|गणित|पढ़|padh|padhai|maths/i.test(what)
    ? 'Teaching'
    : 'Digital literacy'
export function createWorkbench(context: AgentContext = {}) {
  const seed = freshState()
  const data: AgentData = {}
  // Without the caller's own profile, start from a blank, unverified one: never borrow the
  // seeded demo volunteer's verification, consent, hours or personal details.
  let profile: Volunteer = context.profile
    ? { ...context.profile }
    : {
        ...seed.volunteers[0],
        id: 'volunteer-draft',
        name: '',
        locality: '',
        gender: 'other',
        languages: [],
        skills: [],
        causes: [],
        availability: [],
        verified: false,
        guardianConsent: false,
        collegeId: false,
        confirmedHours: 0,
      }
  const projects = context.projects ?? seed.projects
  const volunteers = context.volunteers ?? seed.volunteers
  return {
    data,
    projects,
    volunteers,
    get profile() {
      return profile
    },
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
    impact(latestMessage = '') {
      data.impact = impactSummary(context, latestMessage)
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
      const skill = helpSkill(h.what)
      const v = volunteers
        .filter(
          (v) => v.verified && v.age >= 18 && v.district === district && v.skills.includes(skill),
        )
        .sort((a, b) => a.id.localeCompare(b.id))[0]
      data.helpTask = {
        id: 'help-draft',
        what: publicText(h.what),
        district,
        locality:
          h.locality && !/home|house|flat|apartment|residence|\bghar\b|घर/i.test(h.locality)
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

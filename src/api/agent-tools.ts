import { matchGuides, makeGroups } from './engine.ts'
import { parseMembers } from './import.ts'
import { LANGUAGES, LEVELS, SLOTS, SUBJECTS, seedDatabase } from './seed.ts'
import { profileSchema } from './agent-schema.ts'
import type { AgentContext, AgentData, Confidence } from './agent-schema.ts'
import type { Guide, GuideFormalities, Intake, Member } from './types.ts'

export const missingPreferences = (profile: Partial<Intake>) =>
  ['goal', 'level', 'language', 'availability', 'budget']
    .filter((key) => {
      const value = profile[key as keyof Intake]
      return value === undefined || value === '' || (Array.isArray(value) && !value.length)
    })
    .concat(profile.mode === 'in-person' && !profile.city ? ['city'] : [])

const questions: Record<string, string> = {
  goal: 'What subject would you like to learn?',
  level: 'Are you a beginner, intermediate or advanced learner?',
  language: 'Which language would you like your guide to teach in?',
  availability: 'When are you free? For example, Saturday morning or weekday evenings (IST).',
  budget: 'What is your budget per session in rupees? Free sessions are available.',
  city: 'Which city should we search for an in-person guide in?',
}
export const questionFor = (missing: string[]) => questions[missing[0]] ?? ''

export function extractOfflineProfile(text: string): Partial<Intake> {
  const lower = text.toLowerCase()
  const result: Partial<Intake> = {}
  const subject = SUBJECTS.find((s) => lower.includes(s.toLowerCase()))
  if (subject) result.goal = subject
  if (/beginner|scratch|starting|new to/.test(lower)) result.level = 'Beginner'
  else for (const level of LEVELS) if (lower.includes(level.toLowerCase())) result.level = level
  const language = LANGUAGES.find((l) => lower.includes(l.toLowerCase()))
  if (language) result.language = language
  if (
    /can.?t pay|cannot pay|can.?t afford|free (sessions|guides|only)|no budget|budget.*\b0\b/.test(
      lower,
    )
  )
    result.budget = 0
  else {
    const budget = text.match(/(?:budget(?: of| is|:)?\s*|rs\.?\s*|₹\s*)(\d+)/i)
    if (budget) result.budget = Number(budget[1])
  }
  let slots = SLOTS.filter((s) => lower.includes(s.toLowerCase()))
  if (/weekend/.test(lower))
    slots = [
      ...slots,
      ...SLOTS.filter(
        (s) => /^(Sat|Sun)/.test(s) && s.includes(/evening/.test(lower) ? 'evening' : 'morning'),
      ),
    ]
  if (/weekday evenings/.test(lower))
    slots = [...slots, ...SLOTS.filter((s) => !/^(Sat|Sun)/.test(s) && s.includes('evening'))]
  if (slots.length) result.availability = [...new Set(slots)]
  const city = text.match(
    /(?:in|from)\s+(Lucknow|Kanpur|Delhi|Mumbai|Bengaluru|Chennai|Pune|Jaipur|Hyderabad|Kolkata)\b/i,
  )
  if (city) result.city = city[1]
  if (/in.person/.test(lower)) result.mode = 'in-person'
  else if (/online/.test(lower)) result.mode = 'online'
  return result
}

export function parseCohort(text: string, goal: string) {
  const members: (Member & { age?: number })[] = []
  const unparsed: string[] = []
  const issues: string[] = []
  const seen = new Set<string>()
  for (const [index, raw] of text.split(/\r?\n/).entries()) {
    const line = raw.trim().replace(/^(?:make|create|split|use|please)\b.*?[.!:]\s*/i, '')
    if (!line || /^name[,\t]/i.test(line)) continue
    const email = line.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i)?.[0]
    if (!email) {
      unparsed.push(`Line ${index + 1}: ${line}`)
      continue
    }
    if (seen.has(email.toLowerCase())) {
      unparsed.push(`Line ${index + 1}: duplicate email ${email}`)
      continue
    }
    let member: Omit<Member, 'id'> | undefined
    try {
      const parsed = parseMembers(line)[0]
      if (parsed && parsed.email === email && LEVELS.includes(parsed.level)) member = parsed
    } catch {
      /* Free-form rows are handled below and flagged when incomplete. */
    }
    if (!member) {
      const name = line
        .slice(0, line.indexOf(email))
        .replace(/[<,;|:\t]+/g, ' ')
        .replace(/^[-\d.)\s]+/, '')
        .trim()
      if (!name) {
        unparsed.push(`Line ${index + 1}: missing name`)
        continue
      }
      const level = LEVELS.find((l) => line.toLowerCase().includes(l.toLowerCase()))
      const availability = extractOfflineProfile(line).availability ?? []
      member = {
        name,
        email,
        level: level ?? 'Beginner',
        interests:
          SUBJECTS.filter((s) => line.toLowerCase().includes(s.toLowerCase())).join(', ') || goal,
        availability,
      }
      if (!level) issues.push(`${name}: confirm experience level (draft uses Beginner).`)
      if (!availability.length) issues.push(`${name}: confirm free time before scheduling.`)
    }
    if (!member.name.trim()) {
      unparsed.push(`Line ${index + 1}: missing name`)
      continue
    }
    const age =
      line.match(/(?:age[d]?\s*[:=]?\s*|\b)(\d{1,2})\s*(?:years? old|y\/o|yo)\b/i)?.[1] ??
      line.match(/age[d]?\s*[:=]?\s*(\d{1,2})\b/i)?.[1]
    if (age && Number(age) < 18)
      issues.push(`${member.name}: member under 18 needs guardian consent.`)
    members.push({ ...member, id: `import-${index + 1}`, ...(age ? { age: Number(age) } : {}) })
    seen.add(email.toLowerCase())
  }
  return { members, unparsed, issues }
}

export function createWorkbench(context: AgentContext, catalogue: Guide[] = seedDatabase().guides) {
  const data: AgentData = { profile: { ...context.profile } }
  let candidates: Guide[] | undefined
  let cohortGuides: Guide[] = []
  const profile = () => ({ why: 'Learn with a guide', mode: 'online', city: '', ...data.profile })
  const work = {
    data,
    updateProfile(fields: Partial<Intake>) {
      data.profile = { ...data.profile, ...fields }
      data.missing = missingPreferences(data.profile)
      return {
        profile: data.profile,
        missing: data.missing,
        summary: data.missing.length
          ? `Profile updated; ${data.missing.length} preferences to confirm.`
          : 'Learning preferences ready to match.',
      }
    },
    askLearner(question: string) {
      data.question = question
      return { question, summary: question }
    },
    searchGuides(filters: { subject?: string; language?: string; maxRate?: number } = {}) {
      candidates = catalogue.filter(
        (g) =>
          g.verified &&
          g.published &&
          (!filters.subject ||
            g.subjects.some((s) => s.toLowerCase().includes(filters.subject!.toLowerCase()))) &&
          (!filters.language || g.languages.includes(filters.language)) &&
          (filters.maxRate === undefined || g.rate <= filters.maxRate),
      )
      return {
        guides: candidates.map((g) => ({
          id: g.id,
          name: g.name,
          subjects: g.subjects,
          levels: g.levels,
          languages: g.languages,
          availability: g.availability,
          rate: g.rate,
        })),
        summary: `Found ${candidates.length} verified guides from ${catalogue.filter((g) => g.verified && g.published).length} listings.`,
      }
    },
    scoreGuides() {
      const parsed = profileSchema.safeParse(profile())
      data.missing = missingPreferences(data.profile ?? {})
      data.matches = parsed.success
        ? matchGuides(parsed.data, candidates ?? catalogue).slice(0, 3)
        : []
      return {
        matches: data.matches,
        missing: data.missing,
        summary: parsed.success
          ? `Scored ${(candidates ?? catalogue).filter((g) => g.verified && g.published).length} guides; ${data.matches.length} recommendations.`
          : `Confirm ${data.missing.join(', ')} before scoring.`,
      }
    },
    explainMatch(guideId: string) {
      const match = data.matches?.find((m) => m.guide.id === guideId)
      return match
        ? { guideId, reason: match.reason, breakdown: match.breakdown, summary: match.reason }
        : { error: 'unknown_match' }
    },
    parseMembers(text: string) {
      const parsed = parseCohort(text, context.cohort?.goal ?? 'Learning')
      if (parsed.members.length) {
        data.members = parsed.members
        data.unparsed = parsed.unparsed
        data.issues = parsed.issues
      } else {
        data.members = context.cohort?.members ?? []
        data.unparsed = parsed.unparsed
        data.issues = []
      }
      return {
        members: data.members,
        unparsed: data.unparsed,
        summary: `${data.members.length} real members ready; ${data.unparsed?.length ?? 0} rows need review.`,
      }
    },
    matchCohort() {
      const intake: Intake = {
        goal: context.cohort?.goal ?? 'Python',
        level: 'Beginner',
        language: 'English',
        budget: 10000,
        availability: [
          ...new Set(
            (data.members ?? context.cohort?.members ?? []).flatMap((m) => m.availability),
          ),
        ],
        mode: 'online',
        city: '',
        why: 'Cohort learning',
      }
      const selected = context.cohort?.selectedGuideIds ?? []
      cohortGuides = matchGuides(
        intake,
        selected.length ? catalogue.filter((g) => selected.includes(g.id)) : catalogue,
      )
        .slice(0, Math.max(context.cohort?.count ?? 6, 3))
        .map((m) => m.guide)
      return {
        guides: cohortGuides.map((g) => ({
          id: g.id,
          name: g.name,
          subjects: g.subjects,
          availability: g.availability,
        })),
        summary: `${cohortGuides.length} verified guides ranked for ${intake.goal}.`,
      }
    },
    groupMembers(count: number) {
      const members = data.members ?? context.cohort?.members ?? []
      data.members = members
      if (!members.length)
        return { groups: [], summary: 'Add member names and emails before making groups.' }
      if (!cohortGuides.length) work.matchCohort()
      data.groups = makeGroups(
        members,
        Math.min(count, members.length),
        cohortGuides,
        context.cohort?.goal ?? 'Python',
      )
      return {
        groups: data.groups,
        summary: `Made ${data.groups.length} balanced draft groups for ${members.length} people; one guide per group.`,
      }
    },
    flagReview() {
      const issues = new Set(data.issues ?? [])
      for (const row of data.unparsed ?? []) issues.add(`Review skipped row: ${row}`)
      const members = data.members ?? context.cohort?.members ?? []
      for (const member of members) {
        if ('age' in member && typeof member.age === 'number' && member.age < 18)
          issues.add(`${member.name}: member under 18 needs guardian consent.`)
        const group = data.groups?.find((g) => g.memberIds.includes(member.id))
        const guide = catalogue.find((g) => g.id === group?.guideId)
        if (guide && !member.availability.some((s) => guide.availability.includes(s)))
          issues.add(
            `${member.name}: no shared free time with assigned guide; choose another time or move this member.`,
          )
      }
      if (data.groups && new Set(data.groups.map((g) => g.guideId)).size < data.groups.length)
        issues.add(
          'A guide leads multiple groups. Confirm separate session times before scheduling.',
        )
      if (members.some((m) => !('age' in m)))
        issues.add(
          'Ages are not recorded for every member. Confirm guardian consent for anyone under 18.',
        )
      data.issues = [...issues]
      return {
        issues: data.issues,
        summary: `${data.issues.length} items need a human decision before scheduling.`,
      }
    },
    draftGuide(fields: Partial<GuideFormalities>, confidence: Confidence) {
      data.guideDraft = { fields, confidence }
      return {
        draft: data.guideDraft,
        summary: `Drafted ${Object.keys(fields).length} profile fields. You confirm every field.`,
      }
    },
    checkFormalities() {
      const fields = { ...context.guide, ...data.guideDraft?.fields }
      const missing = [
        'name',
        'title',
        'city',
        'bio',
        'subjects',
        'levels',
        'languages',
        'availability',
        'mode',
      ]
        .filter((key) => {
          const v = fields[key as keyof typeof fields]
          return !v || (Array.isArray(v) && !v.length)
        })
        .map((key) => `Confirm ${key === 'title' ? 'headline' : key}`)
      if (!context.formalities?.idProvided) missing.push('ID number')
      if (!context.formalities?.idFileProvided) missing.push('Identity document')
      if (!context.formalities?.credentialProvided) missing.push('Credential or certificate')
      data.formalities = missing
      return {
        missing,
        summary: `${missing.length} formalities to complete; identity verification remains a separate review.`,
      }
    },
    briefGuide() {
      const learner = context.learner
      data.brief = learner
        ? `${learner.name} wants to learn ${learner.goal}. ${learner.level ?? 'Level not provided'} · ${learner.language ?? 'Language not provided'}.${!learner.level || !learner.language ? ' Confirm level and language before starting.' : ' Start by asking about their learning goal.'}`
        : 'Learner details unavailable. Ask about their goal, level and language.'
      return { brief: data.brief, summary: data.brief }
    },
  }
  return work
}

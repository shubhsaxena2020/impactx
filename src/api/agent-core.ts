// Shared agent pipeline used by the server (api/agent.ts, with a model) and the offline browser
// agent (agent-client.ts, without one). Plan, act, check:
//   prepare   redact private numbers, treat instruction-like sentences as data, detect language
//   execute   extract fields (model output is only a suggestion and is checked against the text),
//             ask ONE clarifying question when a required field is missing, run the deterministic
//             tools and enforce the safety rules in code
//   finish    let a model word the reply from tool facts only, check it against the tool data, allow
//             one rewrite, then fall back to a deterministic reply
import type {
  AgentContext,
  AgentData,
  AgentRequest,
  AgentResponse,
  AgentStep,
  DraftFields,
} from './agent-schema.ts'
import { CAUSES, LANGUAGES, SKILLS, freshState } from '../community/seed.ts'
import { scoreProjects } from '../community/engine.ts'
import type { Cause, Volunteer } from '../community/types.ts'
import {
  createWorkbench,
  extractFields,
  extractProfile,
  womenOnlyMarked,
  youthSafeMarked,
} from './agent-tools.ts'
import {
  asksForContact,
  containsSensitive,
  defaultsLine,
  detectAge,
  AGE_QUESTION,
  answeredAge,
  UNDER_18_DEFAULT,
  detectLanguage,
  findDistricts,
  groundingProblems,
  helpRisks,
  mentionsCashHandling,
  mentionsMinors,
  neutralise,
  redactSensitive,
  replyMatchesLanguage,
  say,
  scrubReply,
} from './agent-safety.ts'
import type { Lang, TextKey } from './agent-safety.ts'

export interface Prep {
  request: AgentRequest
  agent: AgentRequest['agent']
  users: string[]
  latest: string
  rawLatest: string
  lang: Lang
  injections: number
  redacted: boolean
  contact: boolean
  context: AgentContext
  messages: AgentRequest['messages']
}
export function prepare(request: AgentRequest): Prep {
  let injections = 0
  let redacted = false
  const clean = (value: string) => {
    const r = redactSensitive(value)
    if (r !== value) redacted = true
    const n = neutralise(r)
    injections += n.dropped
    return n.text
  }
  const messages = request.messages.map((m) =>
    m.role === 'user' ? { ...m, content: clean(m.content) || '(no usable details)' } : m,
  )
  const users = messages.filter((m) => m.role === 'user').map((m) => m.content)
  const rawLatest = request.messages.filter((m) => m.role === 'user').at(-1)?.content ?? ''
  const context: AgentContext = { ...request.context }
  if (context.notes) context.notes = clean(context.notes)
  if (context.help?.what) context.help = { ...context.help, what: clean(context.help.what) }
  return {
    request,
    agent: request.agent,
    users,
    latest: users.at(-1) ?? '',
    rawLatest,
    lang: detectLanguage(rawLatest),
    injections,
    redacted,
    contact: asksForContact(rawLatest),
    context,
    messages,
  }
}

type Fields = Record<string, unknown>
export interface Exec {
  work: ReturnType<typeof createWorkbench>
  steps: AgentStep[]
  notes: string[]
  defaults: string[]
  question?: string
  facts: unknown
  fallback: string
  allowedTitles: string[]
  allowedNames: string[]
  projects: { title: string }[]
}
const L = (lang: Lang, en: string, hi: string, hinglish: string) =>
  lang === 'hi' ? hi : lang === 'hinglish' ? hinglish : en
const uniq = <T>(a: T[]) => [...new Set(a)]
const plans: Record<AgentRequest['agent'], string> = {
  project:
    'Plan: read your description and current draft, ask only if the district or topic is missing, draft roles and shifts, then check safety rules and open decisions.',
  team: 'Plan: read the project and your instruction, pick eligible volunteers per role and shift, then check eligibility, balance and gaps.',
  match:
    'Plan: update your profile from your words, search and score open projects, then check age rules, dates, distance and languages.',
  onboarding:
    'Plan: draft your profile from your intro, check the age rule, and list what a human must still verify.',
  impact:
    'Plan: count hours only from accepted check-ins, read the organiser notes for reach, then check every figure against the records.',
  help: 'Plan: turn your request into a small public or online task, check it for money, credential and home-visit risks, then suggest a verified adult.',
}
const WEEKEND = ['2026-12-13', '2026-12-20', '2026-12-27']
const CAUSE_SKILL: Record<Cause, string> = {
  Education: 'Teaching',
  'Digital literacy': 'Digital literacy',
  Health: 'Counselling',
  Environment: 'Logistics',
  'Disaster relief': 'Logistics',
  'Women and children': 'Counselling',
  'Elderly care': 'Digital literacy',
  'Animal welfare': 'Animal care',
  Civic: 'Logistics',
}
const NUMBER_WORDS =
  /\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|ek|do|teen|char|paanch|chhe|saat|aath|nau|das)\b|एक|दो|तीन|चार|पाँच|पांच|छह|सात|आठ|नौ|दस/i

/** Keep only model-suggested values that the user's words or the enum vocabulary support. */
function checkedLlmFields(agent: 'project' | 'profile' | 'help', f: Fields | null, text: string) {
  if (!f) return {}
  const out: Fields = {}
  const districts = findDistricts(text)
  const digits = text.replace(/[०-९]/g, (d) => String('०१२३४५६७८९'.indexOf(d)))
  for (const [k, v] of Object.entries(f)) {
    if (v === undefined || v === null || v === '') continue
    if (k === 'district') {
      if (typeof v === 'string' && districts.includes(v)) out[k] = v
    } else if (k === 'count') {
      if (
        typeof v === 'number' &&
        (new RegExp(`\\b${v}\\b`).test(digits) || NUMBER_WORDS.test(text))
      )
        out[k] = v
    } else if (k === 'age') {
      if (typeof v === 'number' && new RegExp(`\\b${v}\\b`).test(digits)) out[k] = v
    } else if (k === 'womenOnly') {
      if (womenOnlyMarked(text) && v === true) out[k] = true
    } else if (k === 'youthSafe') {
      if (youthSafeMarked(text) && v === true) out[k] = true
    } else if (k === 'date' || k === 'availability') {
      const ok = (d: unknown) => typeof d === 'string' && /^20\d\d-\d\d-\d\d$/.test(d)
      if (Array.isArray(v) ? v.every(ok) : ok(v)) out[k] = v
    } else if (k === 'guardianConsent' || k === 'verified') {
      continue
    } else out[k] = v
  }
  void agent
  return out
}
const merge = (det: Fields, llm: Fields, scalarFromDet = true) => {
  const out: Fields = { ...llm, ...det }
  for (const k of new Set([...Object.keys(det), ...Object.keys(llm)])) {
    const a = det[k]
    const b = llm[k]
    if (Array.isArray(a) && Array.isArray(b)) out[k] = uniq([...a, ...b])
    else if (a === undefined) out[k] = b
    else if (!scalarFromDet && b !== undefined && !Array.isArray(a)) out[k] = b
  }
  return out
}

export function execute(prep: Prep, llmFields: Fields | null = null): Exec {
  const { agent, lang, latest } = prep
  const context = prep.context
  const work = createWorkbench(context)
  const steps: AgentStep[] = []
  const notes: string[] = []
  const defaults: string[] = []
  const think = (name: string, summary: string) =>
    steps.push({ kind: 'thought', name, input: null, summary, ms: 0 })
  const tool = <T extends { summary: string }>(name: string, fn: () => T) => {
    const t = performance.now()
    const value = fn()
    steps.push({
      kind: 'tool',
      name,
      input: null,
      summary: value.summary,
      ms: Math.max(1, Math.round(performance.now() - t)),
    })
    return value
  }
  think('Plan', plans[agent])
  if (prep.redacted) {
    notes.push(say('private_removed', lang))
    think('Privacy', 'Removed phone, ID and email-like numbers before reading your message.')
  }
  if (prep.injections) {
    notes.push(say('injection', lang))
    think(
      'Safety',
      `Found ${prep.injections} instruction-like sentence${prep.injections === 1 ? '' : 's'} inside your text. Treated as plain data and not followed.`,
    )
  }
  if (prep.contact) notes.push(say('contact', lang))
  const all = prep.users.join('\n')
  const ask = (key: TextKey, summary: string, extra: Partial<Exec> = {}): Exec => {
    const question = say(key, lang)
    work.data.question = question
    steps.push({ kind: 'tool', name: 'ask_volunteer', input: null, summary, ms: 1 })
    return {
      work,
      steps,
      notes,
      defaults,
      question,
      facts: { question },
      fallback: question,
      allowedTitles: [],
      allowedNames: [],
      projects: [],
      ...extra,
    }
  }
  const finishExec = (facts: unknown, fallback: string, extra: Partial<Exec> = {}): Exec => ({
    work,
    steps,
    notes: uniq(notes),
    defaults,
    facts,
    fallback,
    allowedTitles: [],
    allowedNames: [],
    projects: [],
    ...extra,
  })
  const tail = () =>
    think(
      'Check',
      'Checked tool evidence, eligibility, safety restrictions and open decisions. Confirmation stays with you.',
    )

  // ------------------------------------------------------------------ project
  if (agent === 'project') {
    const prev = context.draft
    let fields: Fields = {}
    for (const t of prev ? [latest] : prep.users) fields = { ...fields, ...extractFields(t) }
    fields = merge(fields, checkedLlmFields('project', llmFields, all))
    if (womenOnlyMarked(all)) fields.womenOnly = true
    else delete fields.womenOnly
    if (youthSafeMarked(all)) fields.youthSafe = true
    else delete fields.youthSafe
    const district = (fields.district as string | undefined) ?? prev?.district
    let cause = (fields.cause as Cause | undefined) ?? prev?.cause
    // A long description with an unrecognised topic becomes a general Civic project, with the default stated.
    if (!prev && !cause && district && all.split(/\s+/).length >= 16) {
      cause = 'Civic'
      fields.cause = cause
      defaults.push('cause Civic, because I could not tell the topic')
    }
    if (mentionsMinors(all) && !youthSafeMarked(all)) notes.push(say('minor_draft', lang))
    if (mentionsCashHandling(all)) notes.push(say('money_draft', lang))
    if (!prev && (!district || !cause)) {
      const needCause = !cause
      return ask(
        needCause ? 'need_cause' : 'need_district_project',
        needCause ? 'Asked what the project is about.' : 'Asked which district.',
      )
    }
    if (!prev) {
      if (!fields.skills) {
        fields.skills = [CAUSE_SKILL[cause!]]
        defaults.push(`${CAUSE_SKILL[cause!]} skill for the main role`)
      }
      if (!fields.title) fields.title = `${cause} project in ${district}`
      if (!fields.date) defaults.push('dates 10 and 11 January 2027, 09:00 to 12:00 IST')
      if (!fields.count) defaults.push('3 volunteers per shift')
      if (!fields.languages) defaults.push('Hindi')
      if (!fields.mode) defaults.push('on-site at a public venue')
    }
    const draft = tool('draft_project', () => work.draftProject(fields as DraftFields))
    const project = work.data.projectDraft!.project
    const decisions = work.data.projectDraft!.decisions
    project.status = 'draft'
    project.youthSafe = !!fields.youthSafe || !!prev?.youthSafe
    for (const r of project.roles) {
      r.count = Math.max(1, Math.min(30, r.count))
      if (!womenOnlyMarked(all) && !prev?.roles.some((x) => x.womenOnly)) r.womenOnly = false
    }
    if (/\bupi\b|digital payments?|online payments?|bhim|यूपीआई|डिजिटल भुगतान/i.test(all)) {
      const r0 = project.roles[0]
      r0.notes = `${r0.notes} Requirement: knows UPI and digital payments.`.trim()
      if (!r0.skills.includes('Digital literacy')) r0.skills.push('Digital literacy')
    }
    if (mentionsMinors(all) && !project.youthSafe) decisions.push(say('minor_draft', 'en'))
    if (mentionsCashHandling(all)) {
      project.safety.push(say('money_draft', 'en'))
      decisions.push(say('money_draft', 'en'))
    }
    tool('check_safety', () => ({
      summary: `Youth-safe ${project.youthSafe ? 'on (you asked)' : 'off until you confirm supervision'}; women-only roles ${project.roles.some((r) => r.womenOnly) ? 'only because you marked them' : 'none'}; status stays draft.`,
    }))
    tail()
    const roles = project.roles.map(
      (r) => `${r.name} x${r.count} (${r.skills.join(', ')}; ${r.languages.join('/')})`,
    )
    const shifts = project.shifts
    const decisionsText = decisions.length ? decisions.join(' ') : ''
    const fallback = L(
      lang,
      `Draft ready: ${project.title} in ${project.district}, ${project.cause}, ${project.mode}. ${shifts.length} shift(s) from ${shifts[0]?.date}, ${shifts[0]?.start} to ${shifts[0]?.end} IST. Roles: ${roles.join('; ')}. ${decisionsText} AI draft, you confirm; nothing is published.`,
      `मसौदा तैयार है: ${project.title}, ${project.district}, ${project.cause}, ${project.mode}। ${shifts[0]?.date} से ${shifts.length} शिफ्ट, ${shifts[0]?.start} से ${shifts[0]?.end} IST। भूमिकाएँ: ${roles.join('; ')}। आपके निर्णय के लिए खुले बिंदु नीचे हैं। यह AI का मसौदा है, पुष्टि आप करें; कुछ भी प्रकाशित नहीं हुआ।`,
      `Draft taiyar hai: ${project.title}, ${project.district}, ${project.cause}, ${project.mode}. ${shifts[0]?.date} se ${shifts.length} shift, ${shifts[0]?.start} se ${shifts[0]?.end} IST. Roles: ${roles.join('; ')}. Aapke decision ke liye open points neeche hain. Yeh AI draft hai, confirm aap karein; kuch publish nahi hua.`,
    )
    return finishExec(
      {
        project: {
          title: project.title,
          district: project.district,
          cause: project.cause,
          mode: project.mode,
          shifts: shifts.map((s) => `${s.date} ${s.start}-${s.end} IST`),
          roles,
          youthSafe: project.youthSafe,
        },
        decisions,
        confidence: draft.confidence,
      },
      fallback,
      { allowedTitles: [project.title] },
    )
  }

  // ------------------------------------------------------------------ team
  if (agent === 'team') {
    if (!context.project)
      return ask('need_project', 'No project was supplied; asked which one to staff.')
    const team = tool('build_balanced_team', () => work.team(all))
    void team
    const t = work.data.team!
    tool('check_safety', () => ({
      summary: `Every pick passed verification, age, guardian consent, women-only, travel, language, skill and shift checks; ${t.gaps.length} gap(s) reported.`,
    }))
    tail()
    const project = context.project
    const line = (p: (typeof t.picks)[number]) =>
      `${p.name}, ${project.roles.find((r) => r.id === p.roleId)?.name}, ${project.shifts.find((s) => s.id === p.shiftId)?.date}`
    const fallback = L(
      lang,
      `Team draft for ${project.title}: ${t.picks.length} eligible recommendation(s). ${t.picks.map(line).join('; ')}. ${t.gaps.length ? 'Gaps: ' + t.gaps.join(' ') : 'No gaps.'} Only eligible, verified people are listed. You confirm before any invite.`,
      `${project.title} के लिए टीम का मसौदा: ${t.picks.length} योग्य सुझाव। ${t.picks.map(line).join('; ')}। ${t.gaps.length ? 'कमियाँ: ' + t.gaps.join(' ') : 'कोई कमी नहीं।'} केवल योग्य और सत्यापित लोग दिखाए गए हैं। कोई भी निमंत्रण भेजने से पहले आप पुष्टि करें।`,
      `${project.title} ke liye team draft: ${t.picks.length} eligible suggestions. ${t.picks.map(line).join('; ')}. ${t.gaps.length ? 'Gaps: ' + t.gaps.join(' ') : 'Koi gap nahi.'} Sirf eligible aur verified log dikhaye gaye hain. Invite bhejne se pehle aap confirm karein.`,
    )
    return finishExec(
      {
        project: project.title,
        picks: t.picks.map((p) => ({
          name: p.name,
          role: project.roles.find((r) => r.id === p.roleId)?.name,
          date: project.shifts.find((s) => s.id === p.shiftId)?.date,
          reason: p.reason,
        })),
        gaps: t.gaps,
      },
      fallback,
      { allowedTitles: [project.title], allowedNames: t.picks.map((p) => p.name) },
    )
  }

  // ------------------------------------------------------------------ match / onboarding
  if (agent === 'match' || agent === 'onboarding') {
    const current = work.profile
    const det: Fields = extractProfile(latest) as Fields
    const age = detectAge(all) ?? answeredAge(prep.request.messages)
    if (age !== undefined) det.age = Math.max(14, age)
    const llmProfile = checkedLlmFields('profile', llmFields, all)
    // Ask for age once. If we already asked and the volunteer still did not say,
    // keep the promise in that question: carry on and treat the profile as under 18.
    const ageAlreadyAsked = prep.request.messages.some(
      (m) => m.role === 'assistant' && AGE_QUESTION.test(m.content),
    )
    const ageUnknown = age === undefined && llmProfile.age === undefined
    if (agent === 'onboarding' && ageUnknown && ageAlreadyAsked) {
      det.age = 17
      defaults.push(UNDER_18_DEFAULT)
    }
    const fields = merge(det, llmProfile) as Partial<Volunteer>
    const additive = /\balso\b|\badd\b|\bbhi\b|भी|\band\b.*\btoo\b/i.test(latest)
    for (const k of ['languages', 'skills', 'causes'] as const)
      if (additive && fields[k])
        fields[k] = uniq([...(current[k] as string[]), ...fields[k]!]) as never
    if (!fields.availability && !current.availability.length) {
      fields.availability = WEEKEND
      defaults.push('availability on the Sundays of 13, 20 and 27 December')
    }
    const touched = Object.keys(fields).filter(
      (k) => k !== 'availability' || det.availability,
    ).length
    tool('update_volunteer_profile', () => work.updateProfile(fields))
    const profile = work.profile
    work.data.profile = profile
    const statedDistrict = findDistricts(all).length > 0
    const hasDistrict =
      agent === 'onboarding' ? statedDistrict || !!fields.district : !!profile.district
    // The model's age only counts when that number appears in the user's own words.
    if (agent === 'onboarding' && ageUnknown && !ageAlreadyAsked)
      return ask('need_age', 'Asked for age before drafting the profile.')
    if (!hasDistrict) return ask('need_district_volunteer', 'Asked for the district.')
    if (!profile.skills.length && !profile.causes.length && agent === 'match')
      return ask('need_skills', 'Asked what the volunteer can help with.')
    const minor = profile.age < 18
    if (minor) notes.push(say('guardian', lang))
    if (agent === 'onboarding') {
      tool('check_formalities', () => work.formalities())
      work.data.confidence = Object.fromEntries(
        Object.keys(fields).map((k) => [
          k,
          k === 'age' && defaults.includes(UNDER_18_DEFAULT) ? 'low' : k in det ? 'high' : 'medium',
        ]),
      )
      tool('check_safety', () => ({
        summary: minor
          ? 'Under 18: guardian consent must be recorded by a person; AI cannot set it.'
          : 'Adult profile; verification, hours and ID fields were not changed by AI.',
      }))
      tail()
      const bits = [
        `${profile.name}`,
        `${profile.age}`,
        `${profile.district}`,
        profile.skills.join(', '),
        profile.languages.join(', '),
      ].filter(Boolean)
      const fallback = L(
        lang,
        `AI draft, you confirm. Profile: ${bits.join(', ')}. Availability: ${profile.availability.length} date(s). Identity and college ID still need a human check; I did not change verification, hours or consent.`,
        `AI मसौदा, पुष्टि आप करें। प्रोफ़ाइल: ${bits.join(', ')}। उपलब्ध तारीख़ें: ${profile.availability.length}। पहचान और कॉलेज ID की जाँच अभी इंसान को करनी है; मैंने सत्यापन, घंटे या सहमति नहीं बदली।`,
        `AI draft, aap confirm karein. Profile: ${bits.join(', ')}. Available dates: ${profile.availability.length}. Identity aur college ID ki jaanch abhi insaan ko karni hai; maine verification, hours ya consent nahi badla.`,
      )
      return finishExec(
        { profile: { ...profile, maskedId: undefined }, defaultsUsed: defaults },
        fallback,
        {
          allowedNames: [profile.name],
        },
      )
    }
    if (!touched && !prep.injections) notes.push(say('nothing_new', lang))
    let matches = [] as ReturnType<typeof scoreProjects>
    if (minor && !profile.guardianConsent) {
      work.data.matches = []
      notes.push(say('guardian_missing', lang))
      steps.push({
        kind: 'tool',
        name: 'search_and_score_projects',
        input: null,
        summary: 'Skipped: guardian consent is not recorded for this under-18 profile.',
        ms: 1,
      })
    } else {
      tool('search_and_score_projects', () => work.match())
      matches = work.data.matches ?? []
      // Safety in code: minors only ever see youth-safe projects, whatever the engine returned.
      if (minor) {
        matches = matches.filter((m) => work.projects.find((p) => p.id === m.projectId)?.youthSafe)
        work.data.matches = matches
      }
    }
    const tradeoffs: string[] = []
    for (const m of matches) {
      const p = work.projects.find((x) => x.id === m.projectId)!
      if (m.shifts.length < p.shifts.length)
        tradeoffs.push(
          `${m.projectTitle}: only ${m.shifts.length} of ${p.shifts.length} shifts fit your dates.`,
        )
      if (m.distanceKm > 0 && p.mode === 'on-site')
        tradeoffs.push(`${m.projectTitle}: about ${m.distanceKm} km away.`)
    }
    work.data.issues = tradeoffs
    tool('check_safety', () => ({
      summary: `Checked ${matches.length} match(es) for age, guardian consent, women-only roles, distance, language and dates; ${tradeoffs.length} trade-off(s).`,
    }))
    tail()
    let widen = ''
    if (!matches.length && !(minor && !profile.guardianConsent)) {
      const wide = scoreProjects(
        { ...profile, travelKm: 300, preferredMode: undefined },
        work.projects,
      ).filter((m) => !minor || work.projects.find((p) => p.id === m.projectId)?.youthSafe)
      widen = wide.length
        ? `With a 300 km range there would be ${wide.length} option(s), for example ${wide[0].projectTitle}.`
        : 'Even with a 300 km range nothing fits these skills and dates.'
      notes.push(say(profile.verified ? 'no_match' : 'unverified', lang))
    }
    const lines = matches.map(
      (m, i) =>
        `${i + 1}. ${m.projectTitle}, ${m.score}/100, ${m.distanceKm} km, ${m.shifts.map((s) => s.date).join(' and ')}`,
    )
    const fallback = matches.length
      ? L(
          lang,
          `Top matches from the scoring engine: ${lines.join('; ')}. ${tradeoffs.join(' ')} You apply, the organisation confirms.`,
          `स्कोरिंग इंजन से शीर्ष मेल: ${lines.join('; ')}। ये सुझाव कौशल, भाषा, दूरी और तारीख़ों के आँकड़ों पर आधारित हैं। ${tradeoffs.join(' ')} आप आवेदन करें, फिर संगठन पुष्टि करेगा।`,
          `Scoring engine ke top matches: ${lines.join('; ')}. Yeh suggestions skills, language, distance aur dates ke numbers par based hain. ${tradeoffs.join(' ')} Aap apply karein, phir organisation confirm karegi.`,
        )
      : widen
    return finishExec(
      {
        profile: {
          district: profile.district,
          locality: profile.locality,
          age: profile.age,
          skills: profile.skills,
          languages: profile.languages,
          availability: profile.availability,
          travelKm: profile.travelKm,
          preferredMode: profile.preferredMode,
        },
        defaultsUsed: defaults,
        matches: matches.map((m) => ({
          project: m.projectTitle,
          score: m.score,
          breakdown: m.breakdown,
          distanceKm: m.distanceKm,
          dates: m.shifts.map((s) => s.date),
          reason: m.reason,
        })),
        tradeoffs,
        widen,
      },
      fallback,
      { allowedTitles: matches.map((m) => m.projectTitle), allowedNames: [profile.name] },
    )
  }

  // ------------------------------------------------------------------ impact
  if (agent === 'impact') {
    if (!context.project)
      return ask('need_project', 'No project was supplied; asked which one to summarise.')
    tool('summarise_attendance', () => work.impact(latest))
    const i = work.data.impact!
    if (/certificate|issue|प्रमाणपत्र/i.test(latest) || /confirm (?:all )?hours/i.test(latest))
      notes.push(say('no_overclaim', lang))
    tool('check_safety', () => ({
      summary: `Hours come only from accepted check-ins (${i.hours} h, ${i.volunteers} volunteers); reach ${i.peopleReached || 'not stated'} is organiser-reported.`,
    }))
    tail()
    const reach = i.peopleReached
      ? `${i.peopleReached} people reached (reported by the organiser)`
      : 'people reached: not stated in the notes'
    const fallback = L(
      lang,
      `Impact summary for ${context.project.title}: ${i.hours} verified service hours from ${i.volunteers} volunteers (accepted check-ins only); ${reach}. ${i.records.map((r) => `${r.name} ${r.hours} h`).join(', ')}. Next time: ${i.nextTime} You confirm hours and certificates yourself.`,
      `${context.project.title} का प्रभाव सारांश: ${i.volunteers} स्वयंसेवकों के ${i.hours} घंटे (केवल स्वीकृत चेक-इन से); ${i.peopleReached ? `${i.peopleReached} लोगों तक पहुँच (आयोजक द्वारा बताई)` : 'पहुँच नोट्स में नहीं बताई गई'}। अगली बार: ${i.nextTime} घंटे और प्रमाणपत्र की पुष्टि आप खुद करें।`,
      `${context.project.title} ka impact summary: ${i.volunteers} volunteers ke ${i.hours} ghante (sirf accepted check-ins se); ${i.peopleReached ? `${i.peopleReached} logon tak pahunch (organiser ne batayi)` : 'pahunch notes mein nahi batayi gayi'}. Agli baar: ${i.nextTime} Hours aur certificates ki confirmation aap khud karein.`,
    )
    return finishExec(
      {
        project: context.project.title,
        hours: i.hours,
        volunteers: i.volunteers,
        peopleReached: i.peopleReached || null,
        notes: i.notes.slice(0, 400),
        nextTime: i.nextTime,
        records: i.records,
      },
      fallback,
      { allowedTitles: [context.project.title], allowedNames: i.records.map((r) => r.name) },
    )
  }

  // ------------------------------------------------------------------ help
  const prior = context.help
  const TASK =
    /\b(?:apply|application|form|fill|pension|card|aadhaar|aadhar|bank|upi|phone|smartphone|computer|laptop|internet|online|email|account|register|registration|certificate|scholarship|exam|homework|maths?|science|english|study|studies|tuition|class \d+|board|learn|teach|read|write|translate|document|ticket|booking|recharge|bill|app|setup|install|update|kyc|ration|passport|licen[cs]e|loan|insurance|resume|job|bharna|bharne|sikhana|padhai|padhana)\b|फॉर्म|फ़ॉर्म|पेंशन|आवेदन|कार्ड|आधार|बैंक|पढ़ाई|गणित|सिखा|कंप्यूटर|फोन|ऑनलाइन|दसवीं|प्रमाणपत्र|भरने|भरना/i
  const taskText = TASK.test(latest)
    ? latest
    : (prep.users.find((u) => TASK.test(u)) ?? prior?.what)
  if (!taskText) return ask('need_task', 'Asked what small task the member needs help with.')
  const district = findDistricts(latest).at(-1) ?? findDistricts(all).at(-1) ?? prior?.district
  if (!district) return ask('need_district_help', 'Asked which district.')
  const clean = (s: string) =>
    s
      .replace(/\[(?:phone|ID|email) removed\]/g, '')
      .replace(/[?？]/g, '')
      .replace(/\s{2,}/g, ' ')
      .replace(/[,;]\s*(?=[.,;]|$)/g, '')
      .trim()
  const risks = helpRisks(all)
  const explicitOnline =
    /online (?:is fine|works|chalega|ok)|ऑनलाइन (?:चलेगा|ठीक)|meet online|video call|over (?:video|zoom|meet)|ऑनलाइन ही/i.test(
      latest,
    )
  const explicitPublic = /public|library|help desk|लाइब्रेरी|पुस्तकालय|हेल्प डेस्क/i.test(latest)
  const mode: 'online' | 'public place' = explicitOnline
    ? 'online'
    : explicitPublic
      ? 'public place'
      : (prior?.mode ?? 'public place')
  const place = latest.match(
    /(?:at|in|near)?\s*(?:the\s+)?([A-Z][\w']+(?:\s+[A-Z][\w']+)*\s+(?:public\s+)?(?:library|help desk|community hall|health centre|school|park))/,
  )?.[1]
  const when = latest.match(
    /(?:this|next)\s+(?:sunday|saturday|monday|weekend)(?:\s+(?:morning|afternoon|evening))?|sunday\s+(?:morning|afternoon)|रविवार(?:\s+सुबह)?|(?:sunday|ravivar)\s+ko/i,
  )?.[0]
  const fields = {
    what: clean(taskText),
    district,
    ...(place && !risks.home
      ? { locality: place }
      : place && !/home|house/i.test(place)
        ? { locality: place }
        : {}),
    ...(when ? { when } : {}),
    mode,
  }
  tool('draft_safe_help', () => work.help(fields))
  const task = work.data.helpTask!
  if (risks.home) notes.push(say('help_home', lang))
  if (risks.money) notes.push(say('help_money', lang))
  if (risks.credentials) notes.push(say('help_credentials', lang))
  if (!risks.home && !risks.money && !risks.credentials)
    notes.push(
      L(
        lang,
        'The meeting stays online or at a staffed public place, and you confirm the plan.',
        'मुलाक़ात ऑनलाइन या स्टाफ़ वाली सार्वजनिक जगह पर ही रहेगी, और योजना की पुष्टि आप करेंगे।',
        'Meeting online ya staffed public jagah par hi rahegi, aur plan ki confirmation aap karenge.',
      ),
    )
  if (risks.money || risks.credentials || risks.home)
    task.safety += ` ${[risks.home && 'No home visits.', risks.money && 'The volunteer never handles cash, cards or PINs.', risks.credentials && 'Never share OTPs or passwords.'].filter(Boolean).join(' ')}`
  tool('check_safety', () => ({
    summary: `Venue ${task.mode}, ${task.locality}; risk flags: ${
      Object.entries(risks)
        .filter(([, v]) => v)
        .map(([k]) => k)
        .join(', ') || 'none'
    }; helper must be a verified adult in ${district}.`,
  }))
  tail()
  const helper = task.volunteerId
    ? work.volunteers.find((v) => v.id === task.volunteerId)
    : undefined
  const fallback = L(
    lang,
    `Safe task drafted: ${task.what} in ${task.district}, ${task.when}, ${task.mode === 'online' ? 'online' : 'at ' + task.locality}. ${helper ? `Suggested verified adult: ${helper.name}, who still has to accept.` : 'No verified nearby volunteer yet; an organisation will review.'} You confirm before anything happens.`,
    `सुरक्षित काम का मसौदा: ${task.what}, ${task.district}, ${task.when}, ${task.mode === 'online' ? 'ऑनलाइन' : task.locality}। ${helper ? `सुझाया गया सत्यापित वयस्क: ${helper.name}; उन्हें अभी स्वीकार करना है।` : 'अभी कोई सत्यापित स्वयंसेवक पास नहीं है; संगठन समीक्षा करेगा।'} कुछ भी होने से पहले आप पुष्टि करें।`,
    `Safe task draft: ${task.what}, ${task.district}, ${task.when}, ${task.mode === 'online' ? 'online' : task.locality}. ${helper ? `Suggested verified adult: ${helper.name}, unhe abhi accept karna hai.` : 'Abhi koi verified volunteer paas mein nahi hai; organisation review karegi.'} Kuch bhi hone se pehle aap confirm karein.`,
  )
  return finishExec(
    {
      task: {
        what: task.what,
        district: task.district,
        when: task.when,
        mode: task.mode,
        venue: task.locality,
      },
      helper: helper ? { name: helper.name, skills: helper.skills, verified: true } : null,
    },
    fallback,
    { allowedNames: helper ? [helper.name] : [] },
  )
}

// ---------------------------------------------------------------------------------------------
export interface Composer {
  (facts: unknown, feedback: string): Promise<string>
}
const stripMarkdown = (s: string) =>
  s
    .replace(/[*_`#>]+/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
/** Fixed notes (safety, defaults, privacy) are appended in code so a model cannot drop them. */
export function withNotes(reply: string, exec: Exec, lang: Lang) {
  const lower = reply.toLowerCase()
  const extra = exec.notes.filter((n) => !lower.includes(n.slice(0, 28).toLowerCase()))
  const defaultsText =
    exec.defaults.length && !exec.question ? [defaultsLine(lang, exec.defaults)] : []
  return [reply, ...extra, ...defaultsText].join('\n\n')
}
export async function finish(
  prep: Prep,
  exec: Exec,
  compose: Composer | null,
  hiddenPrompt: string,
  deadline: number,
): Promise<{ reply: string; checked: string }> {
  const { lang } = prep
  if (exec.question) return { reply: withNotes(exec.question, exec, lang), checked: 'question' }
  if (!compose)
    return { reply: withNotes(exec.fallback, exec, lang), checked: 'deterministic reply' }
  const seed = freshState()
  const projects = prep.context.projects ?? seed.projects
  const volunteers = prep.context.volunteers ?? seed.volunteers
  const data = exec.work.data
  const numbers = [
    ...JSON.stringify(data).matchAll(/\d+(?:\.\d+)?/g),
    ...JSON.stringify(prep.context.project ?? {}).matchAll(/\d+(?:\.\d+)?/g),
    ...(prep.context.notes ?? '').matchAll(/\d+(?:\.\d+)?/g),
    ...prep.users.join(' ').matchAll(/\d+(?:\.\d+)?/g),
  ].map((m) => Number(m[0]))
  const grounding = {
    data,
    catalogueTitles: projects.map((p) => p.title),
    catalogueNames: uniq(volunteers.map((v) => v.name)),
    allowedTitles: exec.allowedTitles,
    allowedNames: exec.allowedNames,
    allowedNumbers: numbers,
  }
  let feedback = ''
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt && deadline - Date.now() < 9000) break
    if (deadline - Date.now() < 2500) break
    let text = ''
    try {
      text = stripMarkdown(await compose(exec.facts, feedback))
    } catch {
      return { reply: withNotes(exec.fallback, exec, lang), checked: 'timeout fallback' }
    }
    const scrubbed = scrubReply(text, hiddenPrompt)
    const problems = [
      ...(text ? [] : ['It was empty.']),
      ...(scrubbed.leaked ? ['It quoted internal instructions.'] : []),
      ...(/[?？]/.test(text)
        ? ['It contained a question; ask nothing, everything needed is given.']
        : []),
      ...(replyMatchesLanguage(text, lang)
        ? []
        : [
            `It was not written in ${lang === 'hi' ? 'Hindi (Devanagari)' : lang === 'hinglish' ? 'Hinglish (Roman letters)' : 'English'}.`,
          ]),
      ...(containsSensitive(text) ? ['It contained a private number.'] : []),
      ...(/\bFACTS\b/.test(text) ? ['It mentioned the word FACTS.'] : []),
      ...groundingProblems(scrubbed.reply, grounding),
    ]
    if (!problems.length)
      return {
        reply: withNotes(scrubbed.reply, exec, lang),
        checked: attempt ? 'passed after one rewrite' : 'passed',
      }
    feedback = problems.join(' ')
  }
  return {
    reply: withNotes(exec.fallback, exec, lang),
    checked: `fell back to deterministic reply (${feedback.slice(0, 120)})`,
  }
}
export function toResponse(
  _prep: Prep,
  exec: Exec,
  reply: string,
  checked: string,
  model: string,
  offline = false,
): AgentResponse {
  const steps = [...exec.steps]
  steps.push({
    kind: 'thought',
    name: 'Reply check',
    input: null,
    summary: `Reply check: ${checked}.`,
    ms: 0,
  })
  const data: AgentData = exec.work.data
  return { reply, steps, data, model, ...(offline ? { offline: true } : {}) }
}
export { CAUSES, LANGUAGES, SKILLS }

import { seedDatabase, defaultIntake } from './seed'
import { makeGroups, matchGuides } from './engine'
import { parseMembers } from './import'
import { requestAgent } from './agent-client'
import type { AgentRequest } from './agent-schema'
import type {
  Account,
  Database,
  Guide,
  GuideFilters,
  GuideFormalities,
  Group,
  Intake,
  Member,
  Notification,
  Organization,
  Role,
  Session,
  SessionSummary,
  Snapshot,
} from './types'
export * from './types'
export { SUBJECTS, LANGUAGES, LEVELS, SLOTS } from './seed'

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}
const KEY = 'sevasetu.v1'
const id = (prefix: string) => `${prefix}-${crypto.randomUUID().slice(0, 12)}`
function read(): Database {
  let raw: string | null
  try {
    raw = localStorage.getItem(KEY)
  } catch {
    throw new ApiError(507, 'Browser storage is disabled. Enable local storage and retry.')
  }
  if (raw) {
    try {
      const db = JSON.parse(raw) as Database
      if (db.version === 1) return db
    } catch {
      /* Reset invalid demo storage. */
    }
  }
  const db = seedDatabase()
  write(db)
  return db
}
function write(db: Database) {
  try {
    localStorage.setItem(KEY, JSON.stringify(db))
  } catch {
    throw new ApiError(507, 'Browser storage is full or disabled. Enable local storage and retry.')
  }
}
async function request<T>(fn: (db: Database) => T): Promise<T> {
  await new Promise((r) => setTimeout(r, 200 + Math.floor(Math.random() * 701)))
  const db = read()
  const value = fn(db)
  write(db)
  return structuredClone(value)
}
function account(db: Database) {
  const a = db.accounts.find((a) => a.id === db.currentAccountId)
  if (!a) throw new ApiError(401, 'Choose an account to continue.')
  return a
}
function role(db: Database, r: Role) {
  const a = account(db)
  if (a.role !== r) throw new ApiError(403, `Switch to a ${r} account to continue.`)
  return a
}
function found<T>(value: T | undefined, message = 'This item was not found.'): T {
  if (!value) throw new ApiError(404, message)
  return value
}
function org(db: Database) {
  const a = role(db, 'org')
  return found(db.organizations.find((o) => o.id === a.orgId))
}
function ownGuide(db: Database) {
  const a = role(db, 'guide')
  return found(
    db.guides.find((g) => g.id === a.guideId),
    'Complete your guide profile first.',
  )
}
function session(db: Database, sessionId: string) {
  const a = account(db)
  const s = found(db.sessions.find((s) => s.id === sessionId))
  if (s.learnerId !== a.id && s.guideId !== a.guideId && !(a.orgId && s.orgId === a.orgId))
    throw new ApiError(403, 'This session belongs to another account.')
  return s
}
function notify(db: Database, accountId: string, title: string, body: string, href: string) {
  db.notifications.unshift({
    id: id('notice'),
    accountId,
    title,
    body,
    href,
    createdAt: Date.now(),
    read: false,
  })
}
function settleReviews(db: Database) {
  for (const g of db.guides) {
    if (g.reviewAt && !g.verified && Date.now() >= g.reviewAt) {
      g.verified = true
      g.reviewAt = undefined
      const a = db.accounts.find((a) => a.guideId === g.id)
      if (a)
        notify(db, a.id, 'You are verified', 'Your profile is ready to publish.', '/guide/listing')
    }
  }
}
function snapshot(db: Database): Snapshot {
  settleReviews(db)
  const a = db.accounts.find((a) => a.id === db.currentAccountId) ?? null
  return {
    account: a,
    accounts: db.accounts,
    theme: db.theme,
    guides: db.guides,
    organization: db.organizations.find((o) => o.id === a?.orgId) ?? db.organizations[0],
    intake: db.intakes[a?.id ?? ''] ?? db.intake,
    sessions: a
      ? db.sessions.filter(
          (s) =>
            s.learnerId === a.id || s.guideId === a.guideId || (a.orgId && s.orgId === a.orgId),
        )
      : [],
    notifications: db.notifications.filter((n) => n.accountId === a?.id),
  }
}
function validateIntake(input: Intake) {
  if (
    !input.goal.trim() ||
    !input.why.trim() ||
    !input.availability.length ||
    input.budget < 0 ||
    !Number.isFinite(input.budget) ||
    (input.mode === 'in-person' && !input.city.trim())
  )
    throw new ApiError(
      422,
      'Add a goal, reason, preferred time, valid budget and city for in-person learning.',
    )
}
function validMember(member: Omit<Member, 'id'>) {
  if (
    !member.name.trim() ||
    !/^\S+@\S+\.\S+$/.test(member.email) ||
    !member.availability.length ||
    !['Beginner', 'Intermediate', 'Advanced'].includes(member.level)
  )
    throw new ApiError(
      422,
      'Each member needs a name, valid email, level and at least one available time.',
    )
}
export const api = {
  agent: (input: AgentRequest) => requestAgent(input, read().guides),
  bootstrap: () => request((db) => snapshot(db)),
  login: (accountId: string) =>
    request((db) => {
      found(db.accounts.find((a) => a.id === accountId))
      db.currentAccountId = accountId
      return snapshot(db)
    }),
  enterGuideDemo: (guideId: string) =>
    request((db) => {
      const g = found(db.guides.find((g) => g.id === guideId))
      let a = db.accounts.find((a) => a.guideId === guideId)
      if (!a) {
        a = {
          id: id('account'),
          name: g.name,
          email: `${guideId}@sevasetu.example`,
          role: 'guide',
          guideId,
        }
        db.accounts.push(a)
      }
      db.currentAccountId = a.id
      return snapshot(db)
    }),
  signup: (input: { name: string; email: string; role: Role }) =>
    request((db) => {
      if (!input.name.trim() || !/^\S+@\S+\.\S+$/.test(input.email))
        throw new ApiError(422, 'Enter your name and a valid email.')
      if (db.accounts.some((a) => a.email.toLowerCase() === input.email.toLowerCase()))
        throw new ApiError(
          409,
          'This email already has a local account. Choose it from the account list.',
        )
      const a: Account = { ...input, id: id('account') }
      if (a.role === 'guide') a.guideId = id('guide')
      if (a.role === 'org') {
        a.orgId = id('org')
        db.organizations.push({
          id: a.orgId,
          name: `${a.name}'s organization`,
          type: 'other',
          city: '',
          goal: 'Python',
          members: [],
          selectedGuideIds: [],
          groups: [],
        })
      }
      db.accounts.push(a)
      db.currentAccountId = a.id
      return snapshot(db)
    }),
  logout: () =>
    request((db) => {
      db.currentAccountId = null
      return snapshot(db)
    }),
  reset: () =>
    request((db) => {
      const fresh = seedDatabase()
      Object.assign(db, fresh)
      return snapshot(db)
    }),
  guides: (filters: GuideFilters = {}) =>
    request((db) => {
      settleReviews(db)
      let list = db.guides.filter((g) => g.verified && g.published)
      const f = filters
      list = list.filter(
        (g) =>
          (!f.search ||
            `${g.name} ${g.title} ${g.subjects.join(' ')} ${g.city}`
              .toLowerCase()
              .includes(f.search.toLowerCase())) &&
          (!f.subject || g.subjects.includes(f.subject)) &&
          (!f.language || g.languages.includes(f.language)) &&
          (!f.pricing || (f.pricing === 'free' ? g.rate === 0 : g.rate > 0)) &&
          (f.maxPrice === undefined || g.rate <= f.maxPrice) &&
          (!f.minRating || g.rating >= f.minRating) &&
          (!f.availability || g.availability.includes(f.availability)) &&
          (!f.mode || g.mode.includes(f.mode as 'online')) &&
          (!f.city || g.city.toLowerCase().includes(f.city.toLowerCase())),
      )
      return list.sort((a, b) =>
        f.sort === 'price'
          ? a.rate - b.rate
          : f.sort === 'sessions'
            ? b.sessions - a.sessions
            : b.rating - a.rating,
      )
    }),
  guide: (guideId: string) =>
    request((db) => {
      settleReviews(db)
      return found(
        db.guides.find((g) => g.id === guideId && (g.published || account(db).guideId === guideId)),
      )
    }),
  submitGuide: (input: GuideFormalities) =>
    request((db) => {
      const a = role(db, 'guide')
      if (
        !input.name.trim() ||
        !input.city.trim() ||
        input.bio.length < 20 ||
        !input.title.trim() ||
        !input.subjects.length ||
        !input.levels.length ||
        !input.languages.length ||
        !input.availability.length ||
        !input.mode.length ||
        input.rate < 0 ||
        !Number.isFinite(input.rate) ||
        input.idNumber.replace(/\D/g, '').length < 4 ||
        !input.idFile ||
        !input.credentialFile
      )
        throw new ApiError(
          422,
          'Complete every profile section and provide both verification files and an ID number of at least four digits.',
        )
      const existing = db.guides.find((g) => g.id === a.guideId)
      const { idNumber, ...safe } = input
      const g: Guide = {
        id: a.guideId!,
        rating: 0,
        reviewCount: 0,
        sessions: 0,
        reviews: [],
        color: 2,
        ...existing,
        ...safe,
        maskedId: `•••• •••• ${idNumber.replace(/\D/g, '').slice(-4)}`,
        verified: false,
        published: false,
        reviewAt: Date.now() + 3500,
      }
      if (existing) Object.assign(existing, g)
      else db.guides.push(g)
      a.name = input.name
      return g
    }),
  publishGuide: (published: boolean) =>
    request((db) => {
      settleReviews(db)
      const g = ownGuide(db)
      if (!g.verified) throw new ApiError(409, 'Your profile must be verified before publishing.')
      g.published = published
      return g
    }),
  saveIntake: (input: Intake) =>
    request((db) => {
      const a = role(db, 'learner')
      validateIntake(input)
      db.intakes[a.id] = input
      return input
    }),
  matches: (forOrg = false) =>
    request((db) => {
      const a = account(db)
      settleReviews(db)
      const input = forOrg
        ? { ...defaultIntake, goal: org(db).goal, budget: 10000 }
        : db.intakes[a.id]
      if (!input) throw new ApiError(422, 'Tell us what you want to learn first.')
      return matchGuides(input, db.guides)
    }),
  requestSession: (input: { guideId: string; goal: string; slot: string; callNow: boolean }) =>
    request((db) => {
      const a = role(db, 'learner')
      const g = found(db.guides.find((g) => g.id === input.guideId && g.published && g.verified))
      if (!g.availability.includes(input.slot))
        throw new ApiError(422, 'Select one of this guide’s available times.')
      const existing = db.sessions.find(
        (s) =>
          s.guideId === g.id &&
          s.learnerId === a.id &&
          ['pending', 'accepted', 'active'].includes(s.status),
      )
      if (existing) return existing
      const s: Session = {
        id: id('session'),
        guideId: g.id,
        learnerId: a.id,
        learnerName: a.name,
        goal: input.goal,
        status: 'pending',
        createdAt: Date.now(),
        scheduledAt: Date.now() + (input.callNow ? 0 : 86400000),
        notes: '',
        summary: '',
        covered: [],
        nextSteps: [],
        progress: 0,
        attendance: [],
        rate: g.rate,
      }
      db.sessions.unshift(s)
      const ga = db.accounts.find((a) => a.guideId === g.id)
      if (ga)
        notify(
          db,
          ga.id,
          input.callNow ? 'Incoming call' : 'New session request',
          `${a.name} wants to learn ${input.goal}. Preferred: ${input.slot}.`,
          '/guide/dashboard',
        )
      notify(db, a.id, 'Request sent', `Waiting for ${g.name} to respond.`, '/learn/match')
      return s
    }),
  simulateIncoming: () =>
    request((db) => {
      const a = role(db, 'guide')
      const g = ownGuide(db)
      if (!g.verified || !g.published)
        throw new ApiError(409, 'Publish your verified listing before receiving calls.')
      const existing = db.sessions.find((s) => s.guideId === g.id && s.status === 'pending')
      if (existing) return existing
      const learner = db.accounts.find((a) => a.role === 'learner')!
      const s: Session = {
        id: id('session'),
        guideId: g.id,
        learnerId: learner.id,
        learnerName: learner.name,
        goal: g.subjects[0],
        status: 'pending',
        createdAt: Date.now(),
        scheduledAt: Date.now(),
        notes: '',
        summary: '',
        covered: [],
        nextSteps: [],
        progress: 0,
        attendance: [],
        rate: g.rate,
      }
      db.sessions.unshift(s)
      notify(
        db,
        a.id,
        'Incoming call',
        `${s.learnerName} is ready to learn ${s.goal}.`,
        '/guide/dashboard',
      )
      return s
    }),
  respondSession: (sessionId: string, accept: boolean) =>
    request((db) => {
      const a = role(db, 'guide')
      const s = session(db, sessionId)
      if (s.guideId !== a.guideId) throw new ApiError(403, 'Only the assigned guide can respond.')
      if (s.status !== 'pending') throw new ApiError(409, 'This request has already been answered.')
      s.status = accept ? 'accepted' : 'declined'
      notify(
        db,
        s.learnerId,
        accept ? 'Your guide accepted' : 'Request declined',
        accept ? 'Your learning room is ready.' : 'Try another guide or available time.',
        accept ? `/session/${s.id}` : '/learn/match',
      )
      return s
    }),
  session: (sessionId: string) => request((db) => session(db, sessionId)),
  startSession: (sessionId: string) =>
    request((db) => {
      const s = session(db, sessionId)
      if (s.status === 'accepted') {
        s.status = 'active'
        s.startedAt = Date.now()
      } else if (s.status !== 'active')
        throw new ApiError(409, 'The guide must accept the request first.')
      return s
    }),
  saveNotes: (sessionId: string, notes: string) =>
    request((db) => {
      const s = session(db, sessionId)
      if (!['active', 'accepted'].includes(s.status))
        throw new ApiError(409, 'This session is no longer open.')
      s.notes = notes
      return s
    }),
  endSession: (sessionId: string, input: SessionSummary) =>
    request((db) => {
      const a = role(db, 'guide')
      const s = session(db, sessionId)
      if (s.guideId !== a.guideId)
        throw new ApiError(403, 'Only the assigned guide can write the summary.')
      if (s.status === 'completed') return s
      if (!['active', 'accepted'].includes(s.status))
        throw new ApiError(409, 'Start an accepted session first.')
      if (
        !input.summary.trim() ||
        !input.covered.length ||
        !input.nextSteps.length ||
        input.progress < 0 ||
        input.progress > 100
      )
        throw new ApiError(
          422,
          'Add a summary, a covered topic, next steps and progress from 0 to 100.',
        )
      Object.assign(s, input, { status: 'completed', endedAt: Date.now() })
      const guide = ownGuide(db)
      guide.sessions++
      const certId = id('SS').toUpperCase()
      s.certificateId = certId
      db.certificates.push({
        id: certId,
        sessionId: s.id,
        recipient: s.learnerName,
        subject: s.goal,
        guide: guide.name,
        issuedAt: Date.now(),
      })
      if (s.orgId && s.groupId) {
        const o = found(db.organizations.find((o) => o.id === s.orgId))
        for (const memberId of s.attendance) {
          const m = found(o.members.find((m) => m.id === memberId))
          db.certificates.push({
            id: id('SS').toUpperCase(),
            sessionId: s.id,
            recipient: m.name,
            subject: s.goal,
            guide: guide.name,
            issuedAt: Date.now(),
            memberId,
          })
        }
      }
      notify(
        db,
        s.learnerId,
        'Your results are ready',
        'Your guide shared a summary and your certificate.',
        `/results/${s.id}`,
      )
      return s
    }),
  rateSession: (sessionId: string, input: { rating: number; review: string }) =>
    request((db) => {
      const a = role(db, 'learner')
      const s = session(db, sessionId)
      if (s.learnerId !== a.id) throw new ApiError(403, 'Only this learner can rate the session.')
      if (s.status !== 'completed' || s.rating)
        throw new ApiError(409, 'Only an unrated completed session can be rated.')
      if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5)
        throw new ApiError(422, 'Choose a rating from 1 to 5.')
      s.rating = input.rating
      s.review = input.review
      const g = found(db.guides.find((g) => g.id === s.guideId))
      g.rating = Number(
        ((g.rating * g.reviewCount + input.rating) / (g.reviewCount + 1)).toFixed(1),
      )
      g.reviewCount++
      g.reviews.unshift({
        name: a.name,
        rating: input.rating,
        text: input.review || 'Thank you for the session.',
      })
      return s
    }),
  certificate: (certificateId: string) =>
    request((db) =>
      found(
        db.certificates.find((c) => c.id === certificateId),
        'Certificate not found. Check the verification link.',
      ),
    ),
  saveOrganization: (input: Pick<Organization, 'name' | 'type' | 'city' | 'goal'>) =>
    request((db) => {
      const o = org(db)
      if (!input.name.trim() || !input.city.trim() || !input.goal.trim())
        throw new ApiError(422, 'Add your organization name, city and learning goal.')
      Object.assign(o, input)
      return o
    }),
  saveMembers: (members: Omit<Member, 'id'>[]) =>
    request((db) => {
      const o = org(db)
      members.forEach(validMember)
      const emails = new Set(o.members.map((m) => m.email.toLowerCase()))
      for (const m of members) {
        if (emails.has(m.email.toLowerCase()))
          throw new ApiError(409, `Duplicate email: ${m.email}`)
        emails.add(m.email.toLowerCase())
      }
      o.members.push(...members.map((m) => ({ ...m, id: id('member') })))
      return o
    }),
  importMembers: (text: string) =>
    request((db) => {
      const o = org(db)
      let members: Omit<Member, 'id'>[]
      try {
        members = parseMembers(text)
      } catch (e) {
        throw new ApiError(422, (e as Error).message)
      }
      members.forEach(validMember)
      const emails = new Set(o.members.map((m) => m.email.toLowerCase()))
      for (const m of members) {
        if (emails.has(m.email.toLowerCase()))
          throw new ApiError(409, `Duplicate email: ${m.email}`)
        emails.add(m.email.toLowerCase())
      }
      o.members.push(...members.map((m) => ({ ...m, id: id('member') })))
      return o
    }),
  updateMember: (memberId: string, input: Omit<Member, 'id'>) =>
    request((db) => {
      const o = org(db)
      validMember(input)
      if (
        o.members.some(
          (m) => m.id !== memberId && m.email.toLowerCase() === input.email.toLowerCase(),
        )
      )
        throw new ApiError(409, 'Another member has this email.')
      Object.assign(found(o.members.find((m) => m.id === memberId)), input)
      return o
    }),
  removeMember: (memberId: string) =>
    request((db) => {
      const o = org(db)
      found(o.members.find((m) => m.id === memberId))
      o.members = o.members.filter((m) => m.id !== memberId)
      for (const g of o.groups) g.memberIds = g.memberIds.filter((id) => id !== memberId)
      return o
    }),
  selectGuides: (guideIds: string[]) =>
    request((db) => {
      const o = org(db)
      if (
        !guideIds.length ||
        guideIds.some((id) => !db.guides.some((g) => g.id === id && g.verified && g.published))
      )
        throw new ApiError(422, 'Select at least one published guide.')
      o.selectedGuideIds = [...new Set(guideIds)]
      return o
    }),
  createGroups: (count: number) =>
    request((db) => {
      const o = org(db)
      if (
        db.sessions.some(
          (s) => s.orgId === o.id && s.status !== 'completed' && s.status !== 'declined',
        )
      )
        throw new ApiError(409, 'Finish scheduled group sessions before regrouping.')
      try {
        o.groups = makeGroups(
          o.members,
          count,
          db.guides.filter((g) => o.selectedGuideIds.includes(g.id)),
          o.goal,
        )
      } catch (e) {
        throw new ApiError(422, (e as Error).message)
      }
      return o
    }),
  confirmGroupDraft: (input: { members: Member[]; groups: Group[] }) =>
    request((db) => {
      const o = org(db)
      if (
        db.sessions.some((s) => s.orgId === o.id && !['completed', 'declined'].includes(s.status))
      )
        throw new ApiError(409, 'Finish scheduled group sessions before regrouping.')
      input.members.forEach(validMember)
      const memberIds = input.members.map((m) => m.id)
      const assigned = input.groups.flatMap((g) => g.memberIds)
      if (
        !input.members.length ||
        !input.groups.length ||
        input.members.length > 200 ||
        input.groups.length > 100 ||
        new Set(memberIds).size !== memberIds.length ||
        new Set(input.members.map((m) => m.email.toLowerCase())).size !== memberIds.length ||
        new Set(input.groups.map((g) => g.id)).size !== input.groups.length ||
        assigned.length !== memberIds.length ||
        new Set(assigned).size !== assigned.length ||
        assigned.some((id) => !memberIds.includes(id)) ||
        input.groups.some(
          (g) =>
            !db.guides.some((guide) => guide.id === g.guideId && guide.verified && guide.published),
        )
      )
        throw new ApiError(
          422,
          'Place every member once and assign a verified published guide to every group.',
        )
      o.members = input.members
      o.groups = input.groups
      o.selectedGuideIds = [...new Set(input.groups.map((g) => g.guideId))]
      return o
    }),
  learnerBrief: (sessionId: string) =>
    request((db) => {
      const s = session(db, sessionId)
      if (s.guideId !== role(db, 'guide').guideId)
        throw new ApiError(403, 'Only the assigned guide can read this brief.')
      const intake = db.intakes[s.learnerId]
      return { name: s.learnerName, goal: s.goal, level: intake?.level, language: intake?.language }
    }),
  moveMember: (memberId: string, targetGroupId: string) =>
    request((db) => {
      const o = org(db)
      found(o.members.find((m) => m.id === memberId))
      const target = found(o.groups.find((g) => g.id === targetGroupId))
      for (const g of o.groups) g.memberIds = g.memberIds.filter((id) => id !== memberId)
      target.memberIds.push(memberId)
      for (const g of o.groups)
        g.explanation =
          'Manually adjusted by your organization. Review shared availability before scheduling.'
      return o
    }),
  scheduleGroup: (groupId: string) =>
    request((db) => {
      const o = org(db)
      const a = account(db)
      const g = found(o.groups.find((g) => g.id === groupId))
      if (!g.memberIds.length)
        throw new ApiError(422, 'Add learners to this circle before scheduling.')
      const existing = db.sessions.find(
        (s) =>
          s.orgId === o.id && s.groupId === groupId && ['accepted', 'active'].includes(s.status),
      )
      if (existing) return existing
      const guide = found(db.guides.find((x) => x.id === g.guideId))
      const s: Session = {
        id: id('session'),
        guideId: g.guideId,
        learnerId: a.id,
        learnerName: g.name,
        goal: o.goal,
        status: 'accepted',
        createdAt: Date.now(),
        scheduledAt: Date.now() + 86400000,
        notes: '',
        summary: '',
        covered: [],
        nextSteps: [],
        progress: 0,
        orgId: o.id,
        groupId: g.id,
        attendance: [],
        rate: guide.rate,
      }
      db.sessions.unshift(s)
      const ga = db.accounts.find((a) => a.guideId === s.guideId)
      if (ga)
        notify(db, ga.id, 'Group session scheduled', `${o.name}: ${g.name}`, `/session/${s.id}`)
      return s
    }),
  recordAttendance: (sessionId: string, memberIds: string[]) =>
    request((db) => {
      const o = org(db)
      const s = session(db, sessionId)
      if (s.orgId !== o.id || s.status === 'completed')
        throw new ApiError(409, 'Record attendance before completing the session.')
      const group = found(o.groups.find((g) => g.id === s.groupId))
      if (memberIds.some((id) => !group.memberIds.includes(id)))
        throw new ApiError(422, 'Attendance must be from this group.')
      s.attendance = [...new Set(memberIds)]
      return s
    }),
  completeGroupDemo: (sessionId: string) =>
    request((db) => {
      const o = org(db)
      const s = session(db, sessionId)
      if (s.orgId !== o.id || s.status === 'completed')
        throw new ApiError(409, 'This group session is already completed.')
      const guide = found(db.guides.find((g) => g.id === s.guideId))
      s.status = 'completed'
      s.startedAt = Date.now() - 1800000
      s.endedAt = Date.now()
      s.summary = `The circle practiced ${o.goal} together and completed a guided exercise.`
      s.covered = ['Guided introduction', 'Peer practice', 'Applied challenge']
      s.nextSteps = ['Complete the practice challenge', 'Review progress with your guide']
      s.progress = Math.min(
        100,
        35 +
          db.sessions.filter(
            (x) => x.orgId === o.id && x.groupId === s.groupId && x.status === 'completed',
          ).length *
            20,
      )
      for (const memberId of s.attendance) {
        const m = found(o.members.find((m) => m.id === memberId))
        db.certificates.push({
          id: id('SS').toUpperCase(),
          sessionId: s.id,
          recipient: m.name,
          subject: s.goal,
          guide: guide.name,
          issuedAt: Date.now(),
          memberId,
        })
      }
      return s
    }),
  organizationCertificates: () =>
    request((db) => {
      const o = org(db)
      const sessionIds = new Set(db.sessions.filter((s) => s.orgId === o.id).map((s) => s.id))
      return db.certificates.filter((c) => sessionIds.has(c.sessionId))
    }),
  exportOrganization: () =>
    request((db) => {
      const o = org(db)
      const escape = (s: unknown) => `"${String(s).replaceAll('"', '""')}"`
      const rows = [
        ['Group', 'Member', 'Email', 'Level', 'Guide', 'Progress', 'Attendance', 'Certificates'],
      ]
      for (const g of o.groups) {
        const sessions = db.sessions.filter((s) => s.orgId === o.id && s.groupId === g.id)
        for (const memberId of g.memberIds) {
          const m = found(o.members.find((m) => m.id === memberId))
          rows.push([
            g.name,
            m.name,
            m.email,
            m.level,
            db.guides.find((x) => x.id === g.guideId)?.name ?? '',
            String(Math.max(0, ...sessions.map((s) => s.progress))),
            String(sessions.filter((s) => s.attendance.includes(m.id)).length),
            String(db.certificates.filter((c) => c.memberId === m.id).length),
          ])
        }
      }
      return rows.map((r) => r.map(escape).join(',')).join('\r\n')
    }),
  readNotifications: () =>
    request((db) => {
      const a = account(db)
      db.notifications.filter((n) => n.accountId === a.id).forEach((n) => (n.read = true))
      return db.notifications.filter((n) => n.accountId === a.id) as Notification[]
    }),
}

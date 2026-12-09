import { useCommunity } from '../community/store'
import type { CommunityState, OrgDraft, ProfileDraft, Volunteer } from '../community/types'
import { DEMO_NEW_VOLUNTEER, volunteerIndex } from '../community/active'
import { datesForWeekdays, emptyOrg, emptyProfile } from './data'

/** The volunteer record the signed-up account fills in (the demo slot when none is active). */
function ownVolunteer(s: CommunityState) {
  return s.volunteers[s.account === 'new' ? volunteerIndex(s) : DEMO_NEW_VOLUNTEER]!
}

/** Keep the active account's unfinished drafts on its own entry before another account takes over. */
export function stashDrafts(s: CommunityState) {
  const ob = s.onboarding
  if (!ob?.email) return
  const entry = ob.accounts.find((a) => a.email === ob.email)
  if (!entry) return
  if (ob.profile) entry.profile = ob.profile
  if (ob.org) entry.org = ob.org
}

/** Make a known account the active one, restoring its record and drafts. */
export function switchToAccount(s: CommunityState, email: string) {
  stashDrafts(s)
  const ob = s.onboarding
  const entry = ob?.accounts.find((a) => a.email === email)
  if (!ob || !entry) return
  ob.email = entry.email
  if (entry.role === 'new' && entry.volunteerIndex !== undefined) {
    s.activeVolunteerIndex = entry.volunteerIndex
    ob.volunteerId = s.volunteers[entry.volunteerIndex]?.id
    ob.profile = entry.profile
  }
  if (entry.role === 'org' && entry.orgId) {
    s.activeOrgId = entry.orgId
    ob.orgId = entry.orgId
    ob.org = entry.org
  }
}

export function useOnboarding() {
  const { state, update } = useCommunity()
  const ob = state.onboarding
  const volunteer: Volunteer = ownVolunteer(state)
  const profile: ProfileDraft = ob?.profile ?? emptyProfile(volunteer.district)
  const orgRecord = state.organisations.find((o) => o.id === ob?.orgId)
  const org: OrgDraft = ob?.org ?? emptyOrg(orgRecord?.name ?? '', orgRecord?.district ?? '')
  return {
    state,
    update,
    volunteer,
    profile,
    org,
    orgRecord,
    setProfile(patch: Partial<ProfileDraft>) {
      update((s) => {
        s.onboarding ??= { email: '', accounts: [] }
        s.onboarding.profile = { ...(s.onboarding.profile ?? profile), ...patch }
      })
    },
    setOrg(patch: Partial<OrgDraft>) {
      update((s) => {
        s.onboarding ??= { email: '', accounts: [] }
        s.onboarding.org = { ...(s.onboarding.org ?? org), ...patch }
      })
    },
  }
}

export function signUpVolunteer(
  update: ReturnType<typeof useCommunity>['update'],
  f: { name: string; email: string; district: string },
) {
  update((s) => {
    stashDrafts(s)
    const index = s.volunteers.length
    // A blank record: nothing is inherited from the seeded demo volunteer (or its demo edits).
    const v: Volunteer = {
      id: `volunteer-signup-${index + 1}`,
      name: f.name,
      email: f.email,
      district: f.district,
      locality: '',
      age: 18,
      gender: 'other',
      travelKm: 20,
      languages: ['Hindi'],
      skills: [],
      causes: [],
      availability: [],
      verified: false,
      collegeId: false,
      guardianConsent: false,
      maskedId: '•••• •••• ••••',
      confirmedHours: 0,
      headline: '',
      bio: '',
      experience: [],
      education: [],
      photo: '',
      profileLive: false,
    }
    s.volunteers.push(v)
    s.account = 'new'
    s.activeVolunteerIndex = index
    s.activeOrgId = undefined
    const prev = s.onboarding
    s.onboarding = {
      email: f.email,
      accounts: [
        ...(prev?.accounts ?? []).filter((a) => a.email !== f.email),
        { email: f.email, role: 'new', volunteerIndex: index },
      ],
      volunteerId: v.id,
      orgId: prev?.orgId,
      profile: emptyProfile(f.district),
      org: prev?.org,
    }
  })
}

export function signUpOrganisation(
  update: ReturnType<typeof useCommunity>['update'],
  f: { name: string; contactName: string; email: string; district: string },
) {
  update((s) => {
    stashDrafts(s)
    const id = `org-${s.organisations.length + 1}`
    s.organisations.push({
      id,
      name: f.name,
      district: f.district,
      kind: '',
      email: f.email,
      contactName: f.contactName,
    })
    s.account = 'org'
    s.activeOrgId = id
    const prev = s.onboarding
    s.onboarding = {
      email: f.email,
      accounts: [
        ...(prev?.accounts ?? []).filter((a) => a.email !== f.email),
        { email: f.email, role: 'org', orgId: id },
      ],
      volunteerId: prev?.volunteerId,
      profile: prev?.profile,
      orgId: id,
      org: { ...emptyOrg(f.name, f.district), contactName: f.contactName },
    }
  })
}

export function commitProfile(update: ReturnType<typeof useCommunity>['update'], p: ProfileDraft) {
  update((s) => {
    const v = ownVolunteer(s)
    v.district = p.district
    v.locality = p.locality.trim()
    v.age = Number(p.age)
    v.gender = p.gender
    v.guardianConsent = Number(p.age) >= 18 ? true : p.guardianConsent
    v.travelKm = p.travelKm
    v.preferredMode = p.mode === 'either' ? undefined : p.mode
    v.languages = p.languages.map((l) => l.name)
    v.languageLevels = Object.fromEntries(p.languages.map((l) => [l.name, l.level]))
    v.skills = p.skills
    v.causes = p.cause ? [p.cause] : []
    v.activities = p.activities
    v.headline = p.headline.trim()
    v.bio = p.bio.trim()
    v.experience = p.experience
    v.education = p.education
    v.photo = p.photo
    v.phone = p.phone.trim()
    v.weekdays = p.weekdays
    v.timeSlots = p.timeSlots
    v.hoursPerWeek = p.hoursPerWeek
    v.availability = datesForWeekdays(p.weekdays)
    v.profileLive = true
  })
}

import { useCommunity } from '../community/store'
import type { OrgDraft, ProfileDraft, Volunteer } from '../community/types'
import { datesForWeekdays, emptyOrg, emptyProfile } from './data'

const NEW_VOLUNTEER_SLOT = 59 // the existing "New volunteer" slot that useVolunteer() maps account 'new' to

export function useOnboarding() {
  const { state, update } = useCommunity()
  const ob = state.onboarding
  const volunteer: Volunteer = state.volunteers[NEW_VOLUNTEER_SLOT]!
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
    const v = s.volunteers[NEW_VOLUNTEER_SLOT]!
    Object.assign(v, {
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
      confirmedHours: 0,
      headline: '',
      bio: '',
      experience: [],
      education: [],
      photo: '',
      profileLive: false,
    } satisfies Partial<Volunteer>)
    s.account = 'new'
    const prev = s.onboarding
    s.onboarding = {
      email: f.email,
      accounts: [
        ...(prev?.accounts ?? []).filter((a) => a.email !== f.email),
        { email: f.email, role: 'new' },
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
        { email: f.email, role: 'org' },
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
    const v = s.volunteers[NEW_VOLUNTEER_SLOT]!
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

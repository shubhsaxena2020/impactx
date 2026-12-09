export type Cause =
  | 'Education'
  | 'Digital literacy'
  | 'Health'
  | 'Environment'
  | 'Disaster relief'
  | 'Women and children'
  | 'Elderly care'
  | 'Animal welfare'
  | 'Civic'
export type AccountRole = 'volunteer' | 'new' | 'org' | 'community'
export interface Organisation {
  id: string
  name: string
  district: string
  kind: string
  // Optional fields added by onboarding (additive, store version unchanged).
  about?: string
  website?: string
  contactName?: string
  contactRole?: string
  contactPhone?: string
  email?: string
  causes?: Cause[]
}
export interface PastVolunteering {
  id: string
  title: string
  organisation: string
  place: string
  from: string
  to: string
  current: boolean
  summary: string
}
export interface EducationEntry {
  id: string
  school: string
  level: string
  field: string
  from: string
  to: string
}
export interface Shift {
  id: string
  date: string
  start: string
  end: string
  hours: number
}
export interface ProjectRole {
  id: string
  name: string
  count: number
  skills: string[]
  languages: string[]
  minimumAge: number
  womenOnly: boolean
  notes: string
}
export interface Project {
  id: string
  title: string
  cause: Cause
  organisationId: string
  district: string
  locality: string
  mode: 'on-site' | 'online'
  shifts: Shift[]
  roles: ProjectRole[]
  expectedHours: number
  youthSafe: boolean
  safety: string[]
  status: 'draft' | 'recruiting' | 'staffed' | 'in progress' | 'completed'
  description: string
  impact?: { peopleReached: number; notes: string; nextTime: string }
}
export interface Volunteer {
  id: string
  name: string
  age: number
  gender: 'woman' | 'man' | 'other'
  district: string
  locality: string
  travelKm: number
  preferredMode?: 'online' | 'on-site'
  languages: string[]
  skills: string[]
  causes: Cause[]
  availability: string[]
  verified: boolean
  guardianConsent: boolean
  maskedId: string
  collegeId: boolean
  confirmedHours: number
  // Optional fields added by onboarding (additive, store version unchanged).
  email?: string
  headline?: string
  bio?: string
  experience?: PastVolunteering[]
  education?: EducationEntry[]
  photo?: string
  activities?: string[]
  languageLevels?: Record<string, string>
  weekdays?: string[]
  timeSlots?: string[]
  hoursPerWeek?: number
  phone?: string
  profileLive?: boolean
}
/** Wizard progress for the volunteer profile, kept in the store so a reload does not lose it. */
export interface ProfileDraft {
  cause: Cause | ''
  activities: string[]
  skills: string[]
  headline: string
  experience: PastVolunteering[]
  education: EducationEntry[]
  languages: { name: string; level: string }[]
  bio: string
  weekdays: string[]
  timeSlots: string[]
  hoursPerWeek: number
  travelKm: number
  mode: 'on-site' | 'online' | 'either'
  age: string
  gender: 'woman' | 'man' | 'other'
  guardianConsent: boolean
  district: string
  locality: string
  phone: string
  photo: string
  skipped: string[]
}
export interface OrgDraft {
  name: string
  kind: string
  district: string
  about: string
  website: string
  causes: Cause[]
  contactName: string
  contactRole: string
  contactPhone: string
}
export interface OnboardingState {
  email: string
  accounts: {
    email: string
    role: AccountRole
    /** Volunteer record this account owns (role 'new'). */
    volunteerIndex?: number
    /** Organisation this account owns (role 'org'). */
    orgId?: string
    /** Unfinished drafts kept while another account is active. */
    profile?: ProfileDraft
    org?: OrgDraft
  }[]
  volunteerId?: string
  orgId?: string
  profile?: ProfileDraft
  org?: OrgDraft
}
export interface Assignment {
  id: string
  projectId: string
  volunteerId: string
  roleId: string
  shiftId: string
  status: 'applied' | 'invited' | 'accepted' | 'declined'
  checkedIn?: boolean
  attendedHours?: number
}
export interface Certificate {
  id: string
  projectId: string
  volunteerId: string
  organisationId: string
  hours: number
  issuedAt: string
}
export interface HelpTask {
  id: string
  what: string
  district: string
  locality: string
  when: string
  mode: 'online' | 'public place'
  safety: string
  volunteerId?: string
  status: 'draft' | 'requested' | 'accepted' | 'completed'
}
export interface Notice {
  id: string
  recipient: string
  text: string
  href: string
  /** Set when the recipient opens Messages; only unread notices count on the badge. */
  read?: boolean
}
export interface CommunityState {
  version: 3
  account: AccountRole | null
  projects: Project[]
  volunteers: Volunteer[]
  organisations: Organisation[]
  assignments: Assignment[]
  certificates: Certificate[]
  help: HelpTask[]
  notices: Notice[]
  onboarding?: OnboardingState
  /** Organisation the 'org' account acts as; unset means the seeded demo organisation. */
  activeOrgId?: string
  /** Volunteer record the 'new' account acts as; unset means the seeded "New volunteer". */
  activeVolunteerIndex?: number
  /** Reminders already shown in Notifications, as "owner|id|text"; a changed reminder counts as new. */
  seenReminders?: string[]
}

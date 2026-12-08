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
}

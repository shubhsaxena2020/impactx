export type Role = 'guide' | 'learner' | 'org'
export type Level = 'Beginner' | 'Intermediate' | 'Advanced'
export type Mode = 'online' | 'in-person'
export type Theme = 'dark' | 'light'
export interface Account {
  id: string
  name: string
  email: string
  role: Role
  guideId?: string
  orgId?: string
}
export interface Review {
  name: string
  rating: number
  text: string
}
export interface Guide {
  id: string
  name: string
  title: string
  city: string
  bio: string
  subjects: string[]
  levels: Level[]
  languages: string[]
  availability: string[]
  rate: number
  rating: number
  reviewCount: number
  sessions: number
  verified: boolean
  published: boolean
  mode: Mode[]
  color: number
  reviews: Review[]
  maskedId?: string
  idFile?: string
  credentialFile?: string
  reviewAt?: number
}
export interface Intake {
  goal: string
  level: Level
  why: string
  language: string
  budget: number
  availability: string[]
  mode: Mode
  city: string
}
export interface Match {
  guide: Guide
  score: number
  reason: string
  breakdown: {
    subject: number
    level: number
    availability: number
    language: number
    budget: number
  }
}
export interface Member {
  id: string
  name: string
  email: string
  level: Level
  interests: string
  availability: string[]
}
export interface Group {
  id: string
  name: string
  memberIds: string[]
  guideId: string
  explanation: string
}
export interface Organization {
  id: string
  name: string
  type: 'college' | 'NGO' | 'company' | 'other'
  city: string
  goal: string
  members: Member[]
  selectedGuideIds: string[]
  groups: Group[]
}
export interface Session {
  id: string
  guideId: string
  learnerId: string
  learnerName: string
  goal: string
  status: 'pending' | 'accepted' | 'declined' | 'active' | 'completed'
  createdAt: number
  scheduledAt: number
  startedAt?: number
  endedAt?: number
  notes: string
  summary: string
  covered: string[]
  nextSteps: string[]
  progress: number
  rating?: number
  review?: string
  certificateId?: string
  orgId?: string
  groupId?: string
  attendance: string[]
  rate: number
}
export interface Certificate {
  id: string
  sessionId: string
  recipient: string
  subject: string
  guide: string
  issuedAt: number
  memberId?: string
}
export interface Notification {
  id: string
  accountId: string
  title: string
  body: string
  read: boolean
  href: string
  createdAt: number
}
export interface Database {
  version: number
  accounts: Account[]
  currentAccountId: string | null
  theme: Theme
  guides: Guide[]
  organizations: Organization[]
  intakes: Record<string, Intake>
  intake: Intake
  sessions: Session[]
  certificates: Certificate[]
  notifications: Notification[]
}
export interface Snapshot {
  account: Account | null
  accounts: Account[]
  theme: Theme
  guides: Guide[]
  organization: Organization
  intake: Intake
  sessions: Session[]
  notifications: Notification[]
}
export interface GuideFilters {
  search?: string
  subject?: string
  language?: string
  pricing?: string
  maxPrice?: number
  minRating?: number
  availability?: string
  mode?: string
  city?: string
  sort?: string
}
export type GuideFormalities = Pick<
  Guide,
  | 'name'
  | 'title'
  | 'city'
  | 'bio'
  | 'subjects'
  | 'levels'
  | 'languages'
  | 'availability'
  | 'rate'
  | 'mode'
> & { idNumber: string; idFile: string; credentialFile: string }
export interface SessionSummary {
  summary: string
  covered: string[]
  nextSteps: string[]
  progress: number
}

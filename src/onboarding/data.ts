import type { Cause, OrgDraft, ProfileDraft } from '../community/types'

// 75 districts of Uttar Pradesh. "Kanpur" and "Noida" use the names already used in seed data so the match engine recognises them.
export const UP_DISTRICTS = [
  'Agra',
  'Aligarh',
  'Ambedkar Nagar',
  'Amethi',
  'Amroha',
  'Auraiya',
  'Ayodhya',
  'Azamgarh',
  'Baghpat',
  'Bahraich',
  'Ballia',
  'Balrampur',
  'Banda',
  'Barabanki',
  'Bareilly',
  'Basti',
  'Bhadohi',
  'Bijnor',
  'Budaun',
  'Bulandshahr',
  'Chandauli',
  'Chitrakoot',
  'Deoria',
  'Etah',
  'Etawah',
  'Farrukhabad',
  'Fatehpur',
  'Firozabad',
  'Ghaziabad',
  'Ghazipur',
  'Gonda',
  'Gorakhpur',
  'Hamirpur',
  'Hapur',
  'Hardoi',
  'Hathras',
  'Jalaun',
  'Jaunpur',
  'Jhansi',
  'Kannauj',
  'Kanpur',
  'Kanpur Dehat',
  'Kasganj',
  'Kaushambi',
  'Kushinagar',
  'Lakhimpur Kheri',
  'Lalitpur',
  'Lucknow',
  'Maharajganj',
  'Mahoba',
  'Mainpuri',
  'Mathura',
  'Mau',
  'Meerut',
  'Mirzapur',
  'Moradabad',
  'Muzaffarnagar',
  'Noida',
  'Pilibhit',
  'Pratapgarh',
  'Prayagraj',
  'Raebareli',
  'Rampur',
  'Saharanpur',
  'Sambhal',
  'Sant Kabir Nagar',
  'Shahjahanpur',
  'Shamli',
  'Shravasti',
  'Siddharthnagar',
  'Sitapur',
  'Sonbhadra',
  'Sultanpur',
  'Unnao',
  'Varanasi',
]

export const ACTIVITIES = [
  'Teaching or tutoring',
  'Running awareness drives',
  'Organising events',
  'Home visits and check-ins',
  'Online mentoring',
  'Photo and video support',
  'Data entry and records',
  'Collecting and distributing supplies',
  'First aid support',
  'Fundraising help',
]
export const CAUSE_BLURB: Record<Cause, string> = {
  Education: 'Tutoring, reading circles, exam help',
  'Digital literacy': 'Phones, UPI safety, online forms',
  Health: 'Camps, check-ups, hygiene drives',
  Environment: 'Clean-ups, tree planting, water',
  'Disaster relief': 'Floods, fires, urgent supplies',
  'Women and children': 'Safe spaces, nutrition, learning',
  'Elderly care': 'Company, errands, pension help',
  'Animal welfare': 'Shelters, vaccination, feeding',
  Civic: 'Voter help, local planning, safety',
}
export const LEVELS = ['Basic', 'Conversational', 'Fluent', 'Native']
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export const TIME_SLOTS = ['Morning (6 to 12)', 'Afternoon (12 to 4)', 'Evening (4 to 8)']
export const HOURS_OPTIONS = [
  { value: 2, label: 'Up to 2 hours a week' },
  { value: 5, label: '2 to 5 hours a week' },
  { value: 10, label: '5 to 10 hours a week' },
  { value: 15, label: 'More than 10 hours a week' },
]
export const TRAVEL_OPTIONS = [5, 10, 20, 30, 50]
export const ORG_KINDS = [
  'Youth club',
  'College NSS unit',
  'Community association',
  'NGO',
  'Resident association',
  'School group',
  'Community health group',
  'Environment group',
  'Other',
]
export const EDU_LEVELS = [
  'Class 10',
  'Class 12',
  'Diploma',
  'Bachelor’s degree',
  'Master’s degree',
  'Other',
]
export const MAX_SKILLS = 12

export const emptyProfile = (district = ''): ProfileDraft => ({
  cause: '',
  activities: [],
  skills: [],
  headline: '',
  experience: [],
  education: [],
  languages: [{ name: 'Hindi', level: 'Native' }],
  bio: '',
  weekdays: [],
  timeSlots: [],
  hoursPerWeek: 5,
  travelKm: 20,
  mode: 'either',
  age: '',
  gender: 'other',
  guardianConsent: false,
  district,
  locality: '',
  phone: '',
  photo: '',
  skipped: [],
})
export const emptyOrg = (name = '', district = ''): OrgDraft => ({
  name,
  kind: '',
  district,
  about: '',
  website: '',
  causes: [],
  contactName: '',
  contactRole: '',
  contactPhone: '',
})

export const STEPS = [
  { slug: 'start', title: 'Get started', next: 'choose your cause' },
  { slug: 'causes', title: 'Your cause', next: 'add your skills' },
  { slug: 'skills', title: 'Your skills', next: 'write a headline' },
  { slug: 'headline', title: 'Your headline', next: 'add volunteering experience' },
  { slug: 'experience', title: 'Experience', next: 'add your education', optional: true },
  { slug: 'education', title: 'Education', next: 'add your languages', optional: true },
  { slug: 'languages', title: 'Languages', next: 'write your bio' },
  { slug: 'bio', title: 'About you', next: 'set your availability' },
  { slug: 'availability', title: 'Availability', next: 'add your location' },
  { slug: 'location', title: 'Location and photo', next: 'preview your profile' },
] as const
export type StepSlug = (typeof STEPS)[number]['slug']

const DAY_INDEX: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }
/** Turns chosen weekdays into the ISO dates the match engine compares against project shifts (10 Dec 2026 to 28 Feb 2027). */
export function datesForWeekdays(weekdays: string[]): string[] {
  const out: string[] = []
  const want = new Set(weekdays.map((d) => DAY_INDEX[d]))
  for (let t = Date.UTC(2026, 11, 10); t <= Date.UTC(2027, 1, 28); t += 86400000) {
    const d = new Date(t)
    if (want.has(d.getUTCDay())) out.push(d.toISOString().slice(0, 10))
  }
  return out
}
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => Array.from(w)[0]!.toUpperCase())
    .join('') || 'SV'
/** Keeps only digits and drops a pasted +91 or 0 prefix, so "+91 98765 43210" becomes 9876543210. */
export const cleanPhone = (v: string) => {
  const digits = v.replace(/\D/g, '')
  return (digits.length > 10 ? digits.replace(/^(91|0)/, '') : digits).slice(0, 10)
}
export const monthYear = (iso: string) => {
  if (!iso) return ''
  const [y, m] = iso.split('-')
  return m
    ? new Date(Number(y), Number(m) - 1, 1).toLocaleString('en-IN', {
        month: 'short',
        year: 'numeric',
      })
    : y
}

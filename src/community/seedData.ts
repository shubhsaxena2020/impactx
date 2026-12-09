// Template data for the generated part of the demo seed (project-31..project-100 and
// volunteer-61..volunteer-200). Everything here is deterministic and index-driven; all people,
// organisations and projects are fictional.
import type { Cause, Project, Volunteer } from './types'

/** Districts used for generated records. Every one is known to the match engine. */
export const SPREAD_DISTRICTS = [
  'Lucknow',
  'Kanpur',
  'Varanasi',
  'Gorakhpur',
  'Prayagraj',
  'Agra',
  'Bareilly',
  'Meerut',
  'Noida',
  'Jhansi',
  'Barabanki',
  'Bahraich',
  'Ayodhya',
  'Hardoi',
  'Sitapur',
  'Aligarh',
  'Mathura',
  'Ghaziabad',
  'Banda',
  'Shravasti',
  'Delhi',
  'Gonda',
  'Azamgarh',
  'Jaunpur',
  'Unnao',
  'Raebareli',
  'Moradabad',
  'Saharanpur',
  'Firozabad',
  'Etawah',
  'Mirzapur',
  'Lakhimpur Kheri',
  'Sultanpur',
  'Deoria',
  'Basti',
  'Fatehpur',
  'Muzaffarnagar',
]

const ONLINE = 'Online community room'
type Row = [string, Cause, string, string[], string[], string, boolean?]
const row = (
  title: string,
  cause: Cause,
  role: string,
  skills: string[],
  languages: string[],
  locality: string,
  womenOnly = false,
): Row => [title, cause, role, skills, languages, locality, womenOnly]
const H = ['Hindi']
const HA = ['Hindi', 'Awadhi']
const HB = ['Hindi', 'Bhojpuri']
const HE = ['English', 'Hindi']
const HU = ['Hindi', 'Urdu']
const HBr = ['Hindi', 'Braj']

const PROJECT_ROWS: Row[] = [
  // Education
  row('Evening maths clinic for Class 8', 'Education', 'Maths tutor', ['Teaching'], H, 'Government upper-primary school'),
  row('Story hour at the mohalla library', 'Education', 'Story reader', ['Teaching'], HA, 'Mohalla library'),
  row('Spoken English practice for first-generation students', 'Education', 'Conversation partner', ['Teaching'], HE, 'Community learning centre'),
  row('Online science experiments from the kitchen', 'Education', 'Science explainer', ['Teaching'], HE, ONLINE),
  row('Scholarship form help for Class 12 students', 'Education', 'Form guide', ['Digital literacy'], H, 'School computer room'),
  row('Weekend drawing and craft workshop', 'Education', 'Art helper', ['Design'], H, 'Government girls school'),
  row('Peer tutoring for board exam revision', 'Education', 'Revision tutor', ['Teaching'], HU, ONLINE),
  row('Braj folk tales recording project', 'Education', 'Story recorder', ['Video'], HBr, 'Cultural centre'),
  row('Learning to read with picture cards', 'Education', 'Reading helper', ['Teaching'], HB, 'Primary school courtyard'),
  row('Homework hour for children in the labour colony', 'Education', 'Homework helper', ['Teaching'], H, 'Colony community room'),
  // Digital literacy
  row('UPI safety workshop for shopkeepers', 'Digital literacy', 'Payments guide', ['Digital literacy'], H, 'Town market hall'),
  row('Smartphone basics for grandparents', 'Digital literacy', 'Phone buddy', ['Digital literacy', 'Teaching'], H, 'Senior citizens’ club'),
  row('DigiLocker and Aadhaar update camp', 'Digital literacy', 'Camp helper', ['Digital literacy'], HA, 'Panchayat bhawan'),
  row('Online job-portal profile help for youth', 'Digital literacy', 'Profile coach', ['Digital literacy', 'Counselling'], HE, ONLINE),
  row('Spotting fake messages: a classroom session', 'Digital literacy', 'Session assistant', ['Digital literacy'], H, 'Government inter college'),
  row('Typing and email lessons at the panchayat bhawan', 'Digital literacy', 'Typing coach', ['Digital literacy', 'Teaching'], HB, 'Panchayat bhawan'),
  row('Computer lab set-up and clean-up day', 'Digital literacy', 'Lab helper', ['Coding', 'Logistics'], H, 'School computer room'),
  row('Safe browsing sessions for teenagers', 'Digital literacy', 'Safety mentor', ['Digital literacy'], HE, ONLINE),
  // Health
  row('Free eye-check camp registration desk', 'Health', 'Registration helper', ['Logistics'], H, 'Primary health centre'),
  row('Hand-washing and hygiene week', 'Health', 'Hygiene demonstrator', ['Teaching'], HA, 'Government primary school'),
  row('Dengue prevention door-to-door awareness', 'Health', 'Awareness walker', ['Counselling'], H, 'Ward office hall'),
  row('Community yoga morning', 'Health', 'Event helper', ['Logistics'], H, 'Town park'),
  row('Anaemia screening camp support', 'Health', 'Camp assistant', ['First aid', 'Logistics'], HU, 'Community health centre'),
  row('Appointment booking help for tele-health visits', 'Health', 'Booking helper', ['Digital literacy'], HE, ONLINE),
  row('Mental well-being listening circle for students', 'Health', 'Circle assistant', ['Counselling'], HE, 'Inter college hall'),
  row('Vaccination drive queue helper', 'Health', 'Queue guide', ['Logistics', 'First aid'], HB, 'Urban health post'),
  // Environment
  row('Pond edge clean-up', 'Environment', 'Clean-up helper', ['Logistics'], HA, 'Village pond'),
  row('Kitchen-waste composting demo', 'Environment', 'Demo helper', ['Teaching'], H, 'Resident welfare hall'),
  row('Neighbourhood tree census', 'Environment', 'Tree counter', ['Logistics'], H, 'Ward park'),
  row('Plastic-free market day', 'Environment', 'Cloth-bag volunteer', ['Design', 'Logistics'], HB, 'Weekly market ground'),
  row('Rainwater harvesting model for a school', 'Environment', 'Model builder', ['Design', 'Teaching'], H, 'Government school hall'),
  row('Seed-ball making workshop', 'Environment', 'Workshop helper', ['Teaching'], HBr, 'Community garden'),
  row('Online eco-quiz for schools', 'Environment', 'Quiz host', ['Teaching'], HE, ONLINE),
  row('Rooftop kitchen garden set-up', 'Environment', 'Garden helper', ['Logistics'], HA, 'Mahila mandal rooftop'),
  // Disaster relief
  row('Flood-preparedness drill at the village school', 'Disaster relief', 'Drill marshal', ['First aid', 'Logistics'], HA, 'Village school ground'),
  row('Dry ration packing for relief stock', 'Disaster relief', 'Packing volunteer', ['Logistics'], HB, 'District relief store'),
  row('Cold-wave blanket collection and sorting', 'Disaster relief', 'Sorting volunteer', ['Logistics'], H, 'Town hall'),
  row('Emergency contact card drive', 'Disaster relief', 'Card writer', ['Design'], H, 'Ward office hall'),
  row('Shelter inventory check', 'Disaster relief', 'Inventory helper', ['Logistics'], HA, 'Relief shelter'),
  row('Fire-safety awareness for market lanes', 'Disaster relief', 'Awareness helper', ['First aid', 'Teaching'], H, 'Market association office'),
  // Women and children
  row('Girls’ safety and helpline awareness session', 'Women and children', 'Session buddy', ['Counselling'], H, 'Government girls inter college', true),
  row('Anganwadi activity day', 'Women and children', 'Activity helper', ['Teaching'], HA, 'Anganwadi centre'),
  row('Children’s nutrition cooking demonstration', 'Women and children', 'Demo assistant', ['Teaching'], H, 'Community kitchen'),
  row('Self-help group book-keeping basics', 'Women and children', 'Book-keeping buddy', ['Digital literacy'], HB, 'Mahila mandal hall'),
  row('Safe-touch awareness for primary students', 'Women and children', 'Story and talk helper', ['Counselling', 'Teaching'], H, 'Primary school hall'),
  row('Mothers and toddlers reading morning', 'Women and children', 'Reading helper', ['Teaching'], HA, 'Block library'),
  row('Women’s legal-rights information desk', 'Women and children', 'Desk volunteer', ['Counselling'], HU, 'Legal services office', true),
  row('Stitching and savings circle support', 'Women and children', 'Circle helper', ['Logistics'], HB, 'Mahila mandal hall', true),
  // Elderly care
  row('Weekly tea and chat at the old-age home', 'Elderly care', 'Visiting friend', ['Counselling'], H, 'Old-age home'),
  row('Photo memory books for grandparents', 'Elderly care', 'Memory book designer', ['Design'], H, 'Senior citizens’ club'),
  row('Medicine reminder charts for seniors', 'Elderly care', 'Chart maker', ['Design'], H, 'Community health centre'),
  row('Morning walking club for senior citizens', 'Elderly care', 'Walking buddy', ['First aid'], H, 'Town park'),
  row('Bank passbook and pension help', 'Elderly care', 'Form helper', ['Digital literacy'], HA, 'Block office help desk'),
  row('Festival evening with the elders', 'Elderly care', 'Event helper', ['Logistics'], HU, 'Old-age home'),
  row('Phone-call friends for seniors living alone', 'Elderly care', 'Phone friend', ['Counselling'], H, ONLINE),
  row('Large-print notice boards for the senior centre', 'Elderly care', 'Notice designer', ['Design'], HE, 'Senior centre'),
  // Animal welfare
  row('Stray-dog vaccination camp helper', 'Animal welfare', 'Camp helper', ['Animal care'], H, 'Veterinary dispensary'),
  row('Cattle shelter fodder day', 'Animal welfare', 'Fodder helper', ['Animal care', 'Logistics'], HBr, 'Gaushala'),
  row('Bird water-bowl drive', 'Animal welfare', 'Drive helper', ['Logistics'], H, 'Neighbourhood park'),
  row('Adoption day for rescued puppies', 'Animal welfare', 'Adoption desk helper', ['Animal care'], HE, 'Community animal shelter'),
  row('Gaushala cleaning morning', 'Animal welfare', 'Cleaning helper', ['Animal care'], HA, 'Gaushala'),
  row('Kindness to animals school talk', 'Animal welfare', 'Talk assistant', ['Teaching', 'Animal care'], H, 'Government primary school'),
  // Civic
  row('Ward meeting notes and notices', 'Civic', 'Note taker', ['Digital literacy'], H, 'Ward office hall'),
  row('Footpath and streetlight mapping', 'Civic', 'Mapper', ['Design'], H, 'Neighbourhood walk'),
  row('Market lane cleanliness survey', 'Civic', 'Survey helper', ['Logistics'], HB, 'Town market hall'),
  row('Lost-and-found board for the fair', 'Civic', 'Board keeper', ['Logistics'], H, 'Fair ground help tent'),
  row('Library membership drive', 'Civic', 'Drive helper', ['Teaching'], HA, 'District library'),
  row('Ration-shop information sheets', 'Civic', 'Sheet designer', ['Design'], H, 'Block office help desk'),
  row('Voter-list name check desk', 'Civic', 'Desk helper', ['Digital literacy'], H, 'Ward office hall'),
  row('Online workshop on using the right to information', 'Civic', 'Workshop helper', ['Digital literacy', 'Teaching'], HE, ONLINE),
]

const END = '2027-02-28'
const addDay = (iso: string) => new Date(Date.parse(iso) + 86400000).toISOString().slice(0, 10)
/** Every Saturday and Sunday from 13 December 2026 to 28 February 2027. */
export const WEEKEND_DATES: string[] = (() => {
  const out: string[] = []
  for (let d = '2026-12-13'; d <= END; d = addDay(d)) {
    const day = new Date(d).getUTCDay()
    if (day === 0 || day === 6) out.push(d)
  }
  return out
})()
/** Dates the original volunteers are available on. */
export const STANDARD_DATES = [
  '2026-12-13',
  '2026-12-14',
  '2026-12-20',
  '2026-12-21',
  '2026-12-27',
  '2026-12-28',
  '2027-01-10',
  '2027-01-11',
]
const STANDARD_PAIRS = [0, 2, 4, 6].map((i) => [STANDARD_DATES[i]!, STANDARD_DATES[i + 1]!])

const END_TIME = (start: string, hours: number) =>
  `${String(Number(start.slice(0, 2)) + hours).padStart(2, '0')}:00`

export function generatedProjects(organisationCount: number): Project[] {
  return PROJECT_ROWS.map(([title, cause, role, skills, languages, locality, womenOnly], j) => {
    const online = locality === ONLINE
    const district = SPREAD_DISTRICTS[(j * 11 + 3) % SPREAD_DISTRICTS.length]!
    // Even projects reuse the dates existing volunteers are free on; odd ones spread over the window.
    const first = j % 2 === 0 ? STANDARD_PAIRS[(j / 2) % 4]![0]! : WEEKEND_DATES[(j * 5) % WEEKEND_DATES.length]!
    const dates = [first, addDay(first)].filter((d) => d <= END).slice(0, j % 3 === 0 ? 1 : 2)
    const start = ['09:00', '10:00', '14:00', '16:00', '08:00'][j % 5]!
    const hours = [3, 2, 3, 4, 2][(j + 2) % 5]!
    const shifts = dates.map((date, n) => ({
      id: `shift-${n + 1}`,
      date,
      start,
      end: END_TIME(start, hours),
      hours,
    }))
    const demandsAdults = womenOnly || cause === 'Disaster relief' || skills.includes('First aid') || skills.includes('Animal care') || j % 4 === 0
    const count = 2 + ((j * 3) % 5)
    const roles: Project['roles'] = [
      {
        id: 'role-1',
        name: role,
        count,
        skills,
        languages,
        minimumAge: demandsAdults ? 18 : 16,
        womenOnly: !!womenOnly,
        notes: online
          ? 'Join from a quiet place with a stable connection; the organisation lead hosts the call.'
          : 'Work with the on-site organisation lead.',
      },
    ]
    if (j % 5 === 0 && !skills.includes('Logistics')) {
      roles.push({
        id: 'role-2',
        name: online ? 'Session host helper' : 'Welcome and sign-in desk',
        count: 1 + (j % 2),
        skills: ['Logistics'],
        languages: H,
        minimumAge: 18,
        womenOnly: false,
        notes: 'Greet participants and keep the attendance sheet.',
      })
    }
    const youthSafe = roles[0]!.minimumAge === 16
    const orgNumber = ((j * 3) % organisationCount) + 1
    return {
      id: `project-${31 + j}`,
      title,
      cause,
      organisationId: `org-${orgNumber}`,
      district,
      locality,
      mode: online ? 'online' : 'on-site',
      shifts,
      roles,
      expectedHours: hours * shifts.length,
      youthSafe,
      safety: [
        online
          ? 'Online session in the organisation’s public room; no private chats with participants.'
          : 'Meet at the public venue; organisation lead present.',
        ...(youthSafe ? ['Under-18s need guardian consent.'] : []),
        ...(womenOnly ? ['Women-only roles explicitly marked by organiser.'] : []),
      ],
      status: [4, 29, 52].includes(j) ? 'staffed' : 'recruiting',
      description: `A small, practical ${cause.toLowerCase()} project with local neighbours${online ? ' online' : ` in ${district}`}. All organisations and participant records in this demo are fictional.`,
    } satisfies Project
  })
}

const WOMEN = [
  'Aanya', 'Bhavna', 'Charu', 'Deepika', 'Esha', 'Falguni', 'Gauri', 'Harsha', 'Ishita', 'Jhanvi',
  'Kritika', 'Lavanya', 'Mansi', 'Nandini', 'Ojaswi', 'Palak', 'Radhika', 'Sakshi', 'Tanvi', 'Uma',
  'Vaishnavi', 'Yashika', 'Zainab', 'Rubina', 'Shabnam', 'Anjali', 'Komal', 'Preeti', 'Rekha', 'Sunita',
  'Divya', 'Hina', 'Khushi', 'Lata', 'Mahima', 'Naina', 'Payal', 'Roshni', 'Shreya', 'Trisha',
  'Aarti', 'Bushra', 'Chandni', 'Garima', 'Isha', 'Juhi', 'Kajal', 'Neha', 'Priyanka', 'Simran',
  'Swati', 'Tanisha', 'Vidhi', 'Alka', 'Madhuri', 'Rashmi', 'Sarita', 'Taruna', 'Urvashi', 'Varsha',
  'Nikhat', 'Sumaiya', 'Rabia', 'Heena', 'Gunjan', 'Ritika', 'Poonam', 'Mamta', 'Seema', 'Pallavi',
]
const MEN = [
  'Abhay', 'Bharat', 'Chirag', 'Deepak', 'Eshan', 'Farhan', 'Gaurav', 'Harsh', 'Irfan', 'Jatin',
  'Kunal', 'Lokesh', 'Manish', 'Naveen', 'Omkar', 'Pranav', 'Qasim', 'Rahul', 'Sandeep', 'Tarun',
  'Utkarsh', 'Varun', 'Yash', 'Zubair', 'Aman', 'Brijesh', 'Chetan', 'Dinesh', 'Faizan', 'Gopal',
  'Himanshu', 'Ishaan', 'Jai', 'Karan', 'Lalit', 'Mohit', 'Nitin', 'Om', 'Piyush', 'Rajat',
  'Saurabh', 'Tushar', 'Uday', 'Vikas', 'Wasim', 'Yogesh', 'Ankit', 'Bilal', 'Dhruv', 'Girish',
  'Hemant', 'Imtiyaz', 'Jitendra', 'Kamal', 'Mukesh', 'Nikhil', 'Prateek', 'Ritesh', 'Suraj', 'Tanmay',
  'Vishal', 'Ajay', 'Ashish', 'Rakesh', 'Sunil', 'Mayank', 'Naman', 'Ayush', 'Lakshya', 'Shaurya',
]
const UNISEX = ['Kiran', 'Arya', 'Sasha', 'Noor', 'Jaya']
const LAST = [
  'Agarwal', 'Bajpai', 'Chauhan', 'Dubey', 'Dixit', 'Gautam', 'Kashyap', 'Lodhi', 'Mehra', 'Nigam',
  'Awasthi', 'Pathak', 'Rastogi', 'Saxena', 'Tandon', 'Upadhyay', 'Vishwakarma', 'Rawat', 'Chaudhary', 'Bhatt',
  'Qureshi', 'Rizvi', 'Sheikh', 'Mirza', 'Khatun', 'Bhardwaj', 'Joshi', 'Rathore', 'Solanki', 'Kushwaha',
  'Sonkar', 'Nishad', 'Rajbhar', 'Baghel', 'Katiyar', 'Srivastava', 'Chaturvedi', 'Bansal', 'Goyal', 'Malik',
]

/** Hand-picked profile of the handful of volunteers outside the usual 16 to 29 range. */
const OLDER_AGES: Record<number, number> = { 33: 32, 71: 38, 104: 45, 121: 34, 133: 41 }
/** 12 young volunteers: 8 with guardian consent, 4 without. */
const YOUNG: Record<number, [number, boolean]> = {
  3: [16, true],
  14: [17, true],
  22: [16, false],
  38: [17, true],
  47: [16, true],
  60: [17, false],
  77: [16, true],
  85: [17, true],
  96: [16, false],
  109: [17, true],
  118: [17, false],
  130: [16, true],
}

export function generatedVolunteers(startIndex: number, count: number, languages: string[], skills: string[], causes: Cause[]): Volunteer[] {
  return Array.from({ length: count }, (_, k) => {
    const n = startIndex + k
    const other = k % 28 === 27
    const woman = !other && k % 2 === 1
    const firstPool = other ? UNISEX : woman ? WOMEN : MEN
    const first = firstPool[Math.floor(k / (other ? 28 : 2)) % firstPool.length]!
    const last = LAST[(k * 7 + Math.floor(k / 40) * 3) % LAST.length]!
    const young = YOUNG[k]
    const age = young?.[0] ?? OLDER_AGES[k] ?? 18 + ((k * 5) % 12)
    const unverified = k % 9 === 8 || (!!young && !young[1] && k % 2 === 0)
    const regional = languages[2 + ((k * 3) % 4)]!
    const langs = new Set(['Hindi', regional, ...(k % 2 === 0 ? ['English'] : [])])
    const skillSet = new Set([
      skills[(k * 3) % 10]!,
      skills[(k * 3 + 4) % 10]!,
      ...(k % 4 === 0 ? [skills[(k + 7) % 10]!] : []),
    ])
    const causeSet = new Set<Cause>([
      causes[(k * 2) % 9]!,
      ...(k % 3 === 0 ? [causes[(k * 2 + 5) % 9]!] : []),
    ])
    const weekends = WEEKEND_DATES.filter((_, i) => (i + k) % 3 !== 0)
    const availability = [...new Set([...(k % 5 < 2 ? STANDARD_DATES : []), ...weekends])].sort()
    return {
      id: `volunteer-${n + 1}`,
      name: `${first} ${last}`,
      age,
      gender: other ? 'other' : woman ? 'woman' : 'man',
      district: SPREAD_DISTRICTS[(k * 5 + 1) % SPREAD_DISTRICTS.length]!,
      locality: ['District centre', 'Civil Lines', 'Station Road', 'Old City', 'Block headquarters'][k % 5]!,
      travelKm: [20, 30, 40, 60, 100, 30, 15][k % 7]!,
      ...(k % 11 === 0 ? { preferredMode: k % 22 === 0 ? ('online' as const) : ('on-site' as const) } : {}),
      languages: [...langs],
      skills: [...skillSet],
      causes: [...causeSet],
      availability,
      verified: !unverified,
      guardianConsent: young ? young[1] : true,
      maskedId: `•••• •••• ${1000 + ((k * 37) % 9000)}`,
      collegeId: !unverified,
      confirmedHours: [0, 0, 6, 12, 18, 24, 30, 42, 60][k % 9]!,
    } satisfies Volunteer
  })
}

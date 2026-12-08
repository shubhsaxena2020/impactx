import { offlineAgent } from '../api/agent-client'
import type { AgentKind, AgentResponse } from '../api/agent-schema'
import { freshState, organisations, projects, volunteers } from '../community/seed'

export const demoCounts = {
  projects: projects.length,
  volunteers: volunteers.length,
  organisations: organisations.length,
  districts: new Set(projects.map((p) => p.district)).size,
}

export const agentExamples: {
  id: Exclude<AgentKind, 'onboarding'>
  name: string
  prompt: string
  to: string
}[] = [
  {
    id: 'project',
    name: 'Project',
    prompt:
      'We want a 2-day digital literacy camp for 40 SHG women in Barabanki, Hindi, UPI and one first-aider.',
    to: '/org/post',
  },
  {
    id: 'team',
    name: 'Team',
    prompt: 'Build a balanced team for this Barabanki camp. Show any first-aid or shift gaps.',
    to: '/org/team/project-2',
  },
  {
    id: 'match',
    name: 'Match',
    prompt:
      'Find projects for my current profile. Check my skills, languages, travel radius and available shifts.',
    to: '/volunteer/match',
  },
  {
    id: 'help',
    name: 'Help',
    prompt: 'Help my mother apply for her pension online in Lucknow at a public help desk.',
    to: '/help',
  },
  {
    id: 'impact',
    name: 'Impact',
    prompt: 'Summarise the attendance and show the hours that the organisation can confirm.',
    to: '/org/project/project-3',
  },
]

/** Read-only demonstration: the exact same offline engine as the working app. */
export function runExample(id: AgentKind): AgentResponse {
  const seed = freshState()
  const example = agentExamples.find((a) => a.id === id)!
  return offlineAgent({
    agent: id,
    messages: [{ role: 'user', content: example.prompt }],
    context: {
      projects: seed.projects,
      volunteers: seed.volunteers.map((v) => ({ ...v, maskedId: 'masked' as const })),
      profile: { ...seed.volunteers[0], maskedId: 'masked' },
      project: seed.projects[id === 'impact' ? 2 : 1],
      assignments: seed.assignments,
      notes:
        id === 'impact'
          ? 'Demo has no checked-in attendance. Confirm attendance before issuing any hours.'
          : undefined,
    },
  })
}

export const kitChapters = [
  {
    id: 'post',
    label: 'Organisation',
    module: 'Project brief',
    title: 'Start with a need.\nMake a plan.',
    text: 'A women’s self-help group in Barabanki needs a two-day UPI and online-safety camp. The organiser describes the idea; the project agent turns it into a reviewable plan.',
    ai: 'Draft roles, languages, shifts and safety needs. Mark assumptions and missing decisions.',
    human: 'Confirm the venue, dates, supervision and volunteer numbers before publishing.',
    to: '/org/post',
    action: 'Post a project',
    detail: 'BRIEF → ROLES + SHIFTS',
  },
  {
    id: 'match',
    label: 'Volunteer',
    module: 'Match card',
    title: 'Bring your skills.\nFind your place.',
    text: 'A student who speaks Hindi and Awadhi should see projects that fit their skills, travel radius and free time. Every match has a score and a reason you can inspect.',
    ai: 'Score eligible projects using skills, language, distance, availability and cause.',
    human: 'Choose a role and shift, then apply. The organisation confirms the place.',
    to: '/volunteer/match',
    action: 'Find my project',
    detail: 'PROFILE → EXPLAINED MATCH',
  },
  {
    id: 'check-in',
    label: 'At the project',
    module: 'Check-in pass',
    title: 'Show up.\nMake it count.',
    text: 'At the public venue, a volunteer checks in for the assigned shift. The organisation reviews attendance so service hours come from a record of participation.',
    ai: 'Keep the assigned role, shift and safety information together.',
    human:
      'Check attendance and confirm the hours actually served. QR scanning is simulated in this demo.',
    to: '/check-in/project-3',
    action: 'Explore shift check-in',
    detail: 'SHIFT → ATTENDANCE',
  },
  {
    id: 'service',
    label: 'After the project',
    module: 'Service record',
    title: 'Hours served.\nA record to keep.',
    text: 'Once attendance is confirmed, a certificate links the volunteer, project, organisation and service hours. A public verification page opens from its QR.',
    ai: 'Summarise attendance and prepare a service record. Never add unrecorded hours.',
    human: 'The organisation confirms hours and issues the certificate.',
    to: '/verify/SS-DEMO-2026',
    action: 'Verify a demo certificate',
    detail: 'ATTENDANCE → CERTIFICATE',
  },
  {
    id: 'help',
    label: 'Community member',
    module: 'Help request',
    title: 'Small request.\nA nearby helping hand.',
    text: 'A neighbour needs help with a pension application. The help agent makes it a small task at a staffed public help desk or online, then suggests a verified adult.',
    ai: 'Write a safe task and flag anything that needs review. No home visits or cash handling.',
    human: 'Confirm the task, time and public venue. The volunteer still has to accept.',
    to: '/help',
    action: 'Ask for help',
    detail: 'A REQUEST → A SAFE TASK',
  },
] as const

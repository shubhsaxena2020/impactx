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

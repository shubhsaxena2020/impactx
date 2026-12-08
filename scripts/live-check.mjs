import { freshState } from '../src/community/seed.ts'
import { writeFileSync } from 'node:fs'
const state = freshState()
const safe = (v) => ({ ...v, maskedId: 'masked' })
const common = {
  projects: state.projects,
  volunteers: state.volunteers.map(safe),
  assignments: [],
  profile: safe(state.volunteers[0]),
}
const project = state.projects[1]
const cases = [
  [
    'project',
    'We want a 2-day digital literacy camp for 40 women in Barabanki on 2027-01-10, Hindi, need 3 volunteers who know UPI and one first-aider.',
    common,
  ],
  [
    'team',
    'Build a balanced team per role and shift. We need one more Awadhi speaker.',
    { ...common, project },
  ],
  [
    'match',
    'I am in Lucknow near Aminabad. I can help with digital literacy in Hindi on Sunday mornings within 30 km.',
    common,
  ],
  [
    'onboarding',
    'I am 20, in Lucknow. I can teach and help with digital literacy in Hindi and Awadhi on Sundays.',
    common,
  ],
  [
    'impact',
    'Summarise the impact from the attendance and notes.',
    {
      ...common,
      project,
      notes: '40 women reached. Digital safety practice went well.',
      assignments: [
        {
          id: 'live-attendance',
          projectId: project.id,
          volunteerId: 'volunteer-2',
          roleId: 'role-1',
          shiftId: 'shift-1',
          status: 'accepted',
          checkedIn: true,
          attendedHours: 3,
        },
      ],
    },
  ],
  [
    'help',
    'Mujhe Lucknow mein maa ki pension online apply karne mein madad chahiye. Sunday ko public library mein mil sakte hain.',
    common,
  ],
]
const records = []
for (const [agent, content, context] of cases) {
  const start = Date.now()
  try {
    const response = await fetch('http://127.0.0.1:5180/api/agent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ agent, messages: [{ role: 'user', content }], context }),
      signal: AbortSignal.timeout(28000),
    })
    const result = await response.json()
    const record = {
      agent,
      status: response.status,
      ms: Date.now() - start,
      model: result.model ?? null,
      tools: (result.steps ?? [])
        .filter((s) => s.kind === 'tool')
        .map((s) => ({ name: s.name, summary: s.summary })),
      reply: result.reply ?? result.error,
      data: result.data,
    }
    records.push(record)
    console.log(JSON.stringify({ ...record, data: undefined }))
  } catch {
    records.push({ agent, status: 'transport_failure', ms: Date.now() - start })
    console.log(agent + ': transport failure')
  }
}
writeFileSync('docs/live-round3.json', JSON.stringify(records, null, 2))

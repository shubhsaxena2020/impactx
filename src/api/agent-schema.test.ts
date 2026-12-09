import { describe, expect, it } from 'vitest'
import { agentRequestSchema } from './agent-schema'
import { freshState } from '../community/seed'

describe('agent request schema at full seed size', () => {
  it('accepts the whole seeded catalogue the client sends as context, within the body limit', () => {
    const s = freshState()
    expect(s.projects).toHaveLength(100)
    expect(s.volunteers).toHaveLength(200)
    // Mirrors useAgentContext (src/community/organisation.tsx): everything is sent, IDs masked.
    const safe = (v: (typeof s.volunteers)[number]) => ({ ...v, maskedId: 'masked' as const })
    // Sign-ups append more volunteers; include headroom for them.
    const volunteers = [...s.volunteers, ...s.volunteers.slice(0, 20)].map(safe)
    const body = {
      agent: 'match',
      messages: [{ role: 'user', content: 'Find projects for me' }],
      context: {
        projects: s.projects,
        volunteers,
        assignments: s.assignments,
        profile: safe(s.volunteers[0]!),
      },
    }
    const parsed = agentRequestSchema.safeParse(body)
    expect(parsed.success, parsed.success ? '' : JSON.stringify(parsed.error.issues.slice(0, 3))).toBe(true)
    // api/agent.ts rejects bodies over this many bytes.
    expect(Buffer.byteLength(JSON.stringify(body))).toBeLessThan(256000)
  })
})

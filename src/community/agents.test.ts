import { describe, it, expect } from 'vitest'
import { offlineAgent } from '../api/agent-client'
import { agentRequestSchema } from '../api/agent-schema'
import { createWorkbench } from '../api/agent-tools'
import { freshState } from './seed'
describe('agent memory and community safety', () => {
  it('retains project draft fields while follow-ups change location', () => {
    const first = offlineAgent({
      agent: 'project',
      messages: [
        {
          role: 'user',
          content:
            '2-day digital literacy camp in Barabanki, Hindi, need 3 volunteers and a first-aider',
        },
      ],
    })
    const second = offlineAgent({
      agent: 'project',
      messages: [{ role: 'user', content: 'Move it to Lucknow' }],
      context: { draft: first.data.projectDraft!.project },
    })
    expect(second.data.projectDraft?.project.district).toBe('Lucknow')
    expect(
      second.data.projectDraft?.project.roles.some((r) => r.skills.includes('First aid')),
    ).toBe(true)
  })
  it('keeps money and home-visit requests public, masks phone numbers and suggests adults', () => {
    const w = createWorkbench()
    w.help({ what: 'Visit my home, handle pension cash; call 9876543210', district: 'Lucknow' })
    expect(w.data.helpTask?.mode).toBe('public place')
    expect(w.data.helpTask?.safety).toContain('No home visits')
    expect(w.data.helpTask?.what).not.toContain('9876543210')
    const v = freshState().volunteers.find((v) => v.id === w.data.helpTask?.volunteerId)!
    expect(v.verified && v.age >= 18).toBe(true)
  })
  it('asks one question only for a truly absent help need and responds in Hindi/Hinglish', () => {
    const w = createWorkbench()
    w.help({})
    expect(w.data.question?.match(/\?/g)).toHaveLength(1)
    expect(
      offlineAgent({
        agent: 'match',
        messages: [{ role: 'user', content: 'मुझे रविवार को सेवा करनी है' }],
      }).reply,
    ).toMatch(/[ऀ-ॿ]{4}/)
    expect(
      offlineAgent({
        agent: 'match',
        messages: [{ role: 'user', content: 'mujhe paas mein madad karna hai' }],
      }).reply,
    ).toMatch(/Aap|aap|hain|karein/)
  })
  it('validates request limits and rejects private identity fields in tool context', () => {
    expect(agentRequestSchema.safeParse({ agent: 'team', messages: [] }).success).toBe(false)
    expect(
      agentRequestSchema.safeParse({
        agent: 'match',
        messages: [{ role: 'user', content: 'x'.repeat(4001) }],
      }).success,
    ).toBe(false)
    expect(
      agentRequestSchema.safeParse({
        agent: 'match',
        messages: [{ role: 'user', content: 'hello' }],
        context: { profile: { ...freshState().volunteers[0], maskedId: '123456789012' } },
      }).success,
    ).toBe(false)
  })
})

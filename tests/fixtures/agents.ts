import { offlineAgent } from '../../src/api/agent-client'
import type { AgentRequest, AgentResponse } from '../../src/api/agent-schema'
// Fixed deterministic tool outputs behind a realistic AI response envelope.
export function fixture(request: AgentRequest): AgentResponse {
  const response = offlineAgent(request)
  return {
    ...response,
    offline: undefined,
    model: 'fixture/model',
    reply:
      'I used the project catalogue and safety tools. Review your draft and the evidence below before confirming.',
  }
}

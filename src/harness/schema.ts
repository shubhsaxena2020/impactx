import { z } from 'zod'

const toolCall = z.object({
  id: z.string().max(120),
  type: z.literal('function'),
  function: z.object({ name: z.string().max(60), arguments: z.string().max(4000) }),
})
const message = z.discriminatedUnion('role', [
  z.object({ role: z.literal('user'), content: z.string().min(1).max(4000) }),
  z.object({
    role: z.literal('assistant'),
    content: z.string().max(4000).nullable(),
    tool_calls: z.array(toolCall).max(6).optional(),
  }),
  z.object({ role: z.literal('tool'), tool_call_id: z.string().max(120), content: z.string().max(7000) }),
])
export const harnessRequest = z.object({
  role: z.enum(['volunteer', 'org']),
  name: z.string().max(80).optional(),
  page: z.string().max(120).optional(),
  lang: z.enum(['en', 'hi']).optional(),
  messages: z.array(message).min(1).max(30),
  feedback: z.string().max(1500).optional(),
})
export type HarnessRequest = z.infer<typeof harnessRequest>
export type ToolCall = z.infer<typeof toolCall>

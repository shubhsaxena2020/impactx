import { z } from 'zod'
import type { Group, GuideFormalities, Intake, Match, Member } from './types'

const text = z.string().trim().max(4000)
const short = z.string().trim().max(200)
export const levelSchema = z.enum(['Beginner', 'Intermediate', 'Advanced'])
export const profileSchema = z.object({
  goal: short.min(1),
  level: levelSchema,
  why: text,
  language: short.min(1),
  budget: z.number().finite().min(0).max(100000),
  availability: z.array(short.min(1)).min(1).max(30),
  mode: z.enum(['online', 'in-person']),
  city: short,
})
export const draftFieldsSchema = z
  .object({
    name: short,
    title: short,
    city: short,
    bio: text,
    subjects: z.array(short).max(20),
    levels: z.array(levelSchema).max(3),
    languages: z.array(short).max(10),
    availability: z.array(short).max(30),
    rate: z.number().min(0).max(100000),
    mode: z.array(z.enum(['online', 'in-person'])).max(2),
  })
  .partial()
export const confidenceSchema = z.record(short, z.enum(['high', 'medium', 'low']))
export const memberSchema = z.object({
  id: short.min(1),
  name: short.min(1),
  email: z.email().max(200),
  level: levelSchema,
  interests: short,
  availability: z.array(short).max(30),
  age: z.number().int().min(1).max(120).optional(),
})
export const publicGuideSchema = z.object({
  id: short.min(1),
  name: short,
  title: short,
  city: short,
  bio: text,
  subjects: z.array(short).max(20),
  levels: z.array(levelSchema).max(3),
  languages: z.array(short).max(10),
  availability: z.array(short).max(30),
  rate: z.number().min(0).max(100000),
  rating: z.number().min(0).max(5),
  reviewCount: z.number().int().min(0),
  sessions: z.number().int().min(0),
  verified: z.literal(true),
  published: z.literal(true),
  mode: z.array(z.enum(['online', 'in-person'])).max(2),
  color: z.number().int().min(0).max(5),
})
export const contextSchema = z
  .object({
    catalogue: z.array(publicGuideSchema).max(80).optional(),
    profile: profileSchema.partial().optional(),
    cohort: z
      .object({
        goal: short.min(1),
        members: z.array(memberSchema).max(200),
        selectedGuideIds: z.array(short).max(80),
        count: z.number().int().min(1).max(100),
      })
      .optional(),
    guide: draftFieldsSchema.optional(),
    formalities: z
      .object({
        idProvided: z.boolean(),
        idFileProvided: z.boolean(),
        credentialProvided: z.boolean(),
      })
      .optional(),
    learner: z
      .object({
        name: short,
        goal: short,
        level: levelSchema.optional(),
        language: short.optional(),
      })
      .optional(),
  })
  .strict()
export const agentRequestSchema = z
  .object({
    agent: z.enum(['match', 'group', 'onboarding']),
    messages: z
      .array(z.object({ role: z.enum(['user', 'assistant']), content: text.min(1) }).strict())
      .min(1)
      .max(20),
    context: contextSchema.optional(),
  })
  .strict()
export type AgentRequest = z.infer<typeof agentRequestSchema>
export type AgentContext = z.infer<typeof contextSchema>
export type AgentKind = AgentRequest['agent']
export type Confidence = Record<string, 'high' | 'medium' | 'low'>
export type GuideDraft = { fields: Partial<GuideFormalities>; confidence: Confidence }
export interface AgentData {
  profile?: Partial<Intake>
  missing?: string[]
  question?: string
  matches?: Match[]
  members?: Member[]
  unparsed?: string[]
  groups?: Group[]
  issues?: string[]
  guideDraft?: GuideDraft
  formalities?: string[]
  brief?: string
}
export interface AgentStep {
  kind: 'thought' | 'tool'
  name: string
  input: unknown
  summary: string
  ms: number
}
export interface AgentResponse {
  reply: string
  steps: AgentStep[]
  data: AgentData
  model: string
  offline?: boolean
}

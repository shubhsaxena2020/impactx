import { z } from 'zod'
import type { Assignment, HelpTask, Project, Volunteer } from '../community/types'
import type { DraftFields, ProjectDraft, ProjectMatch, TeamDraft } from '../community/engine'
import { CAUSES, SKILLS, LANGUAGES } from '../community/seed.ts'
const short = z.string().trim().max(200),
  text = z.string().trim().max(4000)
const date = short
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => !Number.isNaN(Date.parse(v + 'T12:00:00Z')), 'Invalid date')
const time = short.regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
export const profileFields = z
  .object({
    name: short.min(1),
    age: z.number().int().min(16).max(29),
    gender: z.enum(['woman', 'man', 'other']),
    district: short,
    locality: short,
    travelKm: z.number().min(0).max(500),
    preferredMode: z.enum(['online', 'on-site']).optional(),
    languages: z.array(z.enum(LANGUAGES)).max(10),
    skills: z.array(z.enum(SKILLS)).max(20),
    causes: z.array(z.enum(CAUSES)).max(9),
    availability: z.array(date).max(60),
    guardianConsent: z.boolean(),
  })
  .partial()
export const draftFieldsSchema = z
  .object({
    title: short.min(1),
    district: short.min(1),
    locality: short,
    cause: z.enum(CAUSES),
    skills: z.array(z.enum(SKILLS)).max(10),
    languages: z.array(z.enum(LANGUAGES)).min(1).max(10),
    count: z.number().int().min(1).max(30),
    date,
    days: z.number().int().min(1).max(7),
    mode: z.enum(['on-site', 'online']),
    firstAider: z.boolean(),
    womenOnly: z.boolean(),
    youthSafe: z.boolean(),
    start: time,
    end: time,
  })
  .partial()
const shiftSchema = z.object({
  id: short,
  date,
  start: time,
  end: time,
  hours: z.number().positive().max(12),
})
const roleSchema = z.object({
  id: short,
  name: short,
  count: z.number().int().min(1).max(30),
  skills: z.array(short).max(10),
  languages: z.array(short).min(1).max(10),
  minimumAge: z.number().int().min(16).max(29),
  womenOnly: z.boolean(),
  notes: short,
})
export const projectSchema = z.object({
  id: short,
  title: short,
  cause: z.enum(CAUSES),
  organisationId: short,
  district: short,
  locality: short,
  mode: z.enum(['on-site', 'online']),
  shifts: z.array(shiftSchema).min(1).max(7),
  roles: z.array(roleSchema).min(1).max(10),
  expectedHours: z.number().min(0).max(84),
  youthSafe: z.boolean(),
  safety: z.array(short).max(20),
  status: z.enum(['draft', 'recruiting', 'staffed', 'in progress', 'completed']),
  description: text,
  impact: z
    .object({ peopleReached: z.number().int().min(0).max(1000000), notes: text, nextTime: text })
    .optional(),
})
const volunteerSchema = z.object({
  id: short,
  name: short,
  age: z.number().int().min(16).max(60),
  gender: z.enum(['woman', 'man', 'other']),
  district: short,
  locality: short,
  travelKm: z.number().min(0).max(500),
  preferredMode: z.enum(['online', 'on-site']).optional(),
  languages: z.array(short).max(10),
  skills: z.array(short).max(20),
  causes: z.array(z.enum(CAUSES)).max(9),
  availability: z.array(date).max(60),
  verified: z.boolean(),
  guardianConsent: z.boolean(),
  maskedId: z.literal('masked'),
  collegeId: z.boolean(),
  confirmedHours: z.number().min(0).max(100000),
})
const assignmentSchema = z.object({
  id: short,
  projectId: short,
  volunteerId: short,
  roleId: short,
  shiftId: short,
  status: z.enum(['applied', 'invited', 'accepted', 'declined']),
  checkedIn: z.boolean().optional(),
  attendedHours: z.number().min(0).max(12).optional(),
})
export const contextSchema = z
  .object({
    projects: z.array(projectSchema).max(200).optional(),
    volunteers: z.array(volunteerSchema).max(400).optional(),
    assignments: z.array(assignmentSchema).max(500).optional(),
    project: projectSchema.optional(),
    profile: volunteerSchema.optional(),
    draft: projectSchema.optional(),
    notes: text.optional(),
    help: z
      .object({
        what: text,
        district: short,
        locality: short,
        when: short,
        mode: z.enum(['online', 'public place']),
      })
      .partial()
      .optional(),
  })
  .strict()
export const agentRequestSchema = z
  .object({
    agent: z.enum(['project', 'team', 'match', 'onboarding', 'impact', 'help']),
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
export interface AgentStep {
  kind: 'thought' | 'tool'
  name: string
  input: unknown
  summary: string
  ms: number
}
export interface ImpactSummary {
  hours: number
  volunteers: number
  peopleReached: number
  notes: string
  nextTime: string
  records: { volunteerId: string; name: string; hours: number }[]
}
export interface AgentData {
  profile?: Volunteer
  projectDraft?: ProjectDraft
  team?: TeamDraft
  matches?: ProjectMatch[]
  issues?: string[]
  question?: string
  impact?: ImpactSummary
  helpTask?: HelpTask
  confidence?: Record<string, string>
}
export interface AgentResponse {
  reply: string
  steps: AgentStep[]
  data: AgentData
  model: string
  offline?: boolean
  notice?: string
}
export type { DraftFields, Assignment, Project }

// Saathi's tool schemas: sent to the model by the server (api/harness.ts), executed in the browser
// (tools.ts). Server-imported, so runtime imports carry explicit .ts extensions.
import { CAUSES, LANGUAGES, SKILLS } from '../community/seed.ts'
import { UP_DISTRICTS } from '../onboarding/data.ts'

export type HarnessRole = 'volunteer' | 'org'
type Json = Record<string, unknown>
export interface ToolDef {
  name: string
  description: string
  parameters: Json
  roles: HarnessRole[]
  /** Changes data: the user must confirm before it runs. */
  write?: boolean
}

const str = (description: string, extra: Json = {}) => ({ type: 'string', description, ...extra })
const int = (description: string, minimum = 0, maximum = 1000) => ({ type: 'integer', description, minimum, maximum })
const list = (description: string, values?: readonly string[]) => ({
  type: 'array',
  description,
  items: values ? { type: 'string', enum: values } : { type: 'string' },
  maxItems: 12,
})
const obj = (properties: Json, required: string[] = []) => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
})

export const TOOL_DEFS: ToolDef[] = [
  {
    name: 'search_projects',
    description:
      'Search the community projects on this site by words (title, cause, skill, place, description) and filters. Returns matching projects with their ids. Use this before naming any project.',
    parameters: obj({
      query: str('Words to look for, e.g. "teaching kids Lucknow". Empty means all.'),
      district: str('Exact district name.'),
      cause: str('Cause.', { enum: CAUSES }),
      mode: str('Mode.', { enum: ['on-site', 'online'] }),
      skill: str('Skill a role needs.', { enum: SKILLS }),
      status: str('Project status. Default recruiting.', {
        enum: ['recruiting', 'staffed', 'in progress', 'completed', 'any'],
      }),
      dateFrom: str('Only projects with a shift on or after this date, YYYY-MM-DD.'),
      dateTo: str('Only projects with a shift on or before this date, YYYY-MM-DD.'),
      limit: int('How many to return, at most 10.', 1, 10),
    }),
    roles: ['volunteer', 'org'],
  },
  {
    name: 'search_help',
    description:
      'Look up how SevaSetu works: applying, confirming, check-in, certificates and /verify, age and youth safety, women-only roles, privacy, what Saathi can and cannot do. Returns short chunks with ids like kb:apply; cite the id when you rely on one. Use it for any "how does / can I / is it allowed" question instead of guessing.',
    parameters: obj({ query: str('The question or topic in plain words.') }, ['query']),
    roles: ['volunteer', 'org'],
  },
  {
    name: 'get_project',
    description:
      'Full details of one project: organisation, place, every shift (id, date, time, hours), every role (id, skills, languages, minimum age, places left), safety notes.',
    parameters: obj({ projectId: str('Project id from a search result.') }, ['projectId']),
    roles: ['volunteer', 'org'],
  },
  {
    name: 'open_page',
    description:
      'Open a page of this website for the user, e.g. /projects/<id>, /volunteer/commitments, /org/team/<projectId>.',
    parameters: obj({ path: str('Site path starting with /.') }, ['path']),
    roles: ['volunteer', 'org'],
  },
  {
    name: 'my_profile',
    description: "The signed-in volunteer's profile: district, skills, languages, causes, available dates, travel distance, verified hours.",
    parameters: obj({}),
    roles: ['volunteer'],
  },
  {
    name: 'recommend_projects',
    description:
      'Rank recruiting projects for the signed-in volunteer with the match engine (score out of 100, breakdown, distance, eligible shifts). Only eligible shifts are returned.',
    parameters: obj({ limit: int('How many, at most 8.', 1, 8) }),
    roles: ['volunteer'],
  },
  {
    name: 'my_commitments',
    description:
      "The signed-in volunteer's applications, invitations and confirmed shifts (with assignment ids) and certificates.",
    parameters: obj({}),
    roles: ['volunteer'],
  },
  {
    name: 'apply_to_shift',
    description: 'Apply the signed-in volunteer to one role and shift of a project. The organisation confirms later.',
    parameters: obj(
      { projectId: str('Project id.'), roleId: str('Role id.'), shiftId: str('Shift id.') },
      ['projectId', 'roleId', 'shiftId'],
    ),
    roles: ['volunteer'],
    write: true,
  },
  {
    name: 'respond_to_invite',
    description: 'Accept or decline an invitation the volunteer received.',
    parameters: obj(
      { assignmentId: str('Assignment id from my_commitments.'), accept: { type: 'boolean' } },
      ['assignmentId', 'accept'],
    ),
    roles: ['volunteer'],
    write: true,
  },
  {
    name: 'check_in',
    description: 'Check the volunteer in for a confirmed shift, which records its hours.',
    parameters: obj({ assignmentId: str('Assignment id of an accepted shift.') }, ['assignmentId']),
    roles: ['volunteer'],
    write: true,
  },
  {
    name: 'update_my_profile',
    description: 'Change fields of the signed-in volunteer profile. Only send the fields the user asked to change.',
    parameters: obj({
      district: str('District.', { enum: UP_DISTRICTS }),
      locality: str('Locality or neighbourhood.'),
      travelKm: int('How far they will travel, km.', 0, 200),
      preferredMode: str('Preferred mode.', { enum: ['on-site', 'online'] }),
      skills: list('Full new skill list.', SKILLS),
      languages: list('Full new language list.', LANGUAGES),
      causes: list('Full new cause list.', CAUSES),
      availability: list('Available dates, YYYY-MM-DD.'),
    }),
    roles: ['volunteer'],
    write: true,
  },
  {
    name: 'my_org_projects',
    description: "The signed-in organisation's projects with status and how many applied, were invited and are confirmed.",
    parameters: obj({}),
    roles: ['org'],
  },
  {
    name: 'list_applicants',
    description: 'Applications and invitations for one of the organisation projects, with assignment ids, volunteer name, skills and status.',
    parameters: obj({ projectId: str('Project id.') }, ['projectId']),
    roles: ['org'],
  },
  {
    name: 'search_volunteers',
    description: 'Search volunteers who have a live profile, by words and filters. No contact details are returned.',
    parameters: obj({
      query: str('Words, e.g. a name, skill or cause.'),
      district: str('District.'),
      skill: str('Skill.', { enum: SKILLS }),
      language: str('Language.', { enum: LANGUAGES }),
      limit: int('At most 10.', 1, 10),
    }),
    roles: ['org'],
  },
  {
    name: 'suggest_team',
    description: 'Draft a team for one organisation project with the match engine: eligible picks per role and shift, and gaps.',
    parameters: obj({ projectId: str('Project id.') }, ['projectId']),
    roles: ['org'],
  },
  {
    name: 'impact_summary',
    description: 'Verified service hours, volunteers and certificates for the organisation, or for one of its projects.',
    parameters: obj({ projectId: str('Optional project id.') }),
    roles: ['org'],
  },
  {
    name: 'accept_application',
    description: 'Confirm a volunteer application (status applied).',
    parameters: obj({ assignmentId: str('Assignment id from list_applicants.') }, ['assignmentId']),
    roles: ['org'],
    write: true,
  },
  {
    name: 'decline_application',
    description: 'Decline a volunteer application (status applied).',
    parameters: obj({ assignmentId: str('Assignment id from list_applicants.') }, ['assignmentId']),
    roles: ['org'],
    write: true,
  },
  {
    name: 'invite_volunteer',
    description: 'Invite one volunteer to a role and shift of an organisation project.',
    parameters: obj(
      {
        projectId: str('Project id.'),
        volunteerId: str('Volunteer id.'),
        roleId: str('Role id.'),
        shiftId: str('Shift id.'),
      },
      ['projectId', 'volunteerId', 'roleId', 'shiftId'],
    ),
    roles: ['org'],
    write: true,
  },
  {
    name: 'publish_project',
    description:
      'Publish a new project for the organisation from what the organiser said. Only include fields they stated. District and locality are required.',
    parameters: obj(
      {
        title: str('Short title.'),
        district: str('District.', { enum: UP_DISTRICTS }),
        locality: str('Venue area, a public place.'),
        cause: str('Cause.', { enum: CAUSES }),
        skills: list('Skills volunteers need.', SKILLS),
        languages: list('Languages volunteers need.', LANGUAGES),
        count: int('Number of volunteers wanted.', 1, 200),
        date: str('First date, YYYY-MM-DD.'),
        days: int('Number of consecutive days.', 1, 14),
        start: str('Start time HH:MM.'),
        end: str('End time HH:MM.'),
        mode: str('Mode.', { enum: ['on-site', 'online'] }),
        womenOnly: { type: 'boolean' },
        youthSafe: { type: 'boolean' },
        firstAider: { type: 'boolean', description: 'Needs a first-aider role.' },
      },
      ['district', 'locality'],
    ),
    roles: ['org'],
    write: true,
  },
]

export const toolsFor = (role: HarnessRole) => TOOL_DEFS.filter((t) => t.roles.includes(role))
export const isWrite = (name: string) => !!TOOL_DEFS.find((t) => t.name === name)?.write


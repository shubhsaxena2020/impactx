# SevaSetu backend contract

This is the HTTP mapping of **every method currently implemented in `src/api/index.ts`**. There is no HTTP server in this application. Components call the typed asynchronous API module; replacing that module with a fetch adapter is the integration seam. All calls take 200–900 ms and return cloned typed objects or reject with `ApiError { status, message }`.

The mock stores a versioned database under `sevasetu.v1` in localStorage. Writes read the latest database after latency so overlapping requests within one tab do not overwrite a captured stale snapshot. It is a single-device demo, not an authentication or real-time service. Times are epoch milliseconds; weekly slots are in IST; money is nonnegative rupees per session. JSON request/response unless specified below. There is no pagination in the current implementation.

## Types

### Real agent endpoint (round two)

`POST /api/agent` is the only real domain HTTP operation. The same Node handler runs as a Vercel function and in Vite's development middleware on port 5180. Use `npm run dev -- --port 5180 --strictPort`, not `vercel dev`. Production SPA rewrites exclude API paths.

```ts
type AgentRequest = {
  agent: 'match' | 'group' | 'onboarding'
  messages: { role: 'user' | 'assistant'; content: string }[]
  context?: {
    profile?: Partial<Intake>
    cohort?: { goal: string; members: Member[]; selectedGuideIds: string[]; count: number }
    guide?: Partial<
      Pick<
        GuideFormalities,
        | 'name'
        | 'title'
        | 'city'
        | 'bio'
        | 'subjects'
        | 'levels'
        | 'languages'
        | 'availability'
        | 'rate'
        | 'mode'
      >
    >
    formalities?: { idProvided: boolean; idFileProvided: boolean; credentialProvided: boolean }
    learner?: { name: string; goal: string; level?: Level; language?: string }
    catalogue?: PublicGuide[]
  }
}
type AgentResponse = {
  reply: string
  steps: { kind: 'thought' | 'tool'; name: string; input: unknown; summary: string; ms: number }[]
  data: {
    profile?: Partial<Intake>
    missing?: string[]
    question?: string
    matches?: Match[]
    members?: Member[]
    unparsed?: string[]
    groups?: Group[]
    issues?: string[]
    guideDraft?: {
      fields: Partial<GuideFormalities>
      confidence: Record<string, 'high' | 'medium' | 'low'>
    }
    formalities?: string[]
    brief?: string
  }
  model: string
  offline?: boolean // browser fallback only; never asserted by the real HTTP server
}
```

Canonical runtime schemas are in `src/api/agent-schema.ts`. `PublicGuide` contains only the public profile, ID, subjects, levels, languages, slots, price, rating/counts, mode, color and published/verified flags; no ID number, document filename, credential or review metadata. The browser adapter strips private fields before requesting AI. The current demo accepts this bounded catalogue so newly published local guides can be matched. A production service must use authenticated server-owned records instead.

Validation: 1–20 messages, each 1–4,000 trimmed characters; only user/assistant roles; strict top-level/context fields; body at most 256,000 bytes; at most 200 cohort members, 100 groups and 80 public guides. Strings, array lengths, enum values, emails and numeric ranges are bounded by zod. Context is optional. The API never accepts identity-number contents or files. An age may be supplied on imported member records to flag guardian consent.

| Status | JSON error                         | Meaning                                                 |
| ------ | ---------------------------------- | ------------------------------------------------------- |
| 400    | `invalid_body` / `invalid_request` | Malformed JSON or invalid payload                       |
| 405    | `method_not_allowed`               | Only POST is accepted; `Allow: POST`                    |
| 413    | `invalid_body`                     | Body exceeds the size limit                             |
| 429    | `rate_limited`                     | 20 requests per IP per minute; `Retry-After: 60`        |
| 503    | `llm_unavailable`                  | No configured compatible provider or gateway credential |
| 502    | `agent_unavailable`                | Provider failure, generation timeout or tool failure    |

Responses use `Cache-Control: no-store`. Provider exception bodies and headers are never logged or returned. Throttling is per process/instance and resets with a server restart, not a production distributed rate limiter.

Provider priority: explicit `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL` (default `cc/claude-sonnet-5-5`); otherwise AI Gateway when `AI_GATEWAY_API_KEY` or `VERCEL_OIDC_TOKEN` exists, with `AI_MODEL` (default `openai/gpt-5.4-mini`); otherwise 503. Vite supplies 9Router defaults in memory when `NINEROUTER_API_KEY` exists: `http://127.0.0.1:20128/v1`, matching server-only key and the default compatible model. No credential is stored in source or exposed through Vite's public environment.

Generation uses `generateText`, `stopWhen: isStepCount(8)`, `maxOutputTokens: 2200`, no automatic retries and `AbortSignal.timeout(24000)`. Compatible-provider requests explicitly include `stream: false` because 9Router defaults to SSE if the field is omitted. Vercel function duration is 25 seconds. The model extracts intent into validated tool inputs and reasons over results; deterministic scores and groups come from `engine.ts` only. The next required tool is selected from the completed workflow, then the model writes a concise final recommendation. Display steps are assembled from `result.steps` tool calls/results and public completion summaries, with measured tool durations; hidden model reasoning is never returned.

| Agent      | Tool                      | Result / mutation                                                                          |
| ---------- | ------------------------- | ------------------------------------------------------------------------------------------ |
| Match      | `update_learner_profile`  | Merge extracted preferences in the current workbench; return missing fields                |
| Match      | `ask_learner`             | One clarifying question; no matching until required fields exist                           |
| Match      | `search_guides`           | Filter actual verified/published catalogue records                                         |
| Match      | `score_guides`            | Engine scores and breakdowns; top three matches                                            |
| Match      | `explain_match`           | Engine reason for a known scored guide ID; unknown IDs rejected                            |
| Group      | `parse_members`           | Parse original user rows or load the existing cohort; no fabricated names/emails           |
| Group      | `match_guides_for_cohort` | Engine ranking of real selected/available guides                                           |
| Group      | `make_groups`             | Engine's balanced split and one assigned guide per group                                   |
| Group      | `flag_for_review`         | Skipped rows, missing times, schedule conflicts, shared-guide timing and consent decisions |
| Onboarding | `draft_guide_profile`     | Editable public profile fields and per-field confidence; no verification claims            |
| Onboarding | `check_formalities`       | Missing fields, ID-number presence and document-presence checks                            |
| Onboarding | `brief_for_guide`         | Actual learner goal, level and language; unknown values are flagged                        |

Tools modify only the ephemeral workbench, not browser/domain storage. Learners confirm before saving preferences; admins acknowledge decisions before saving draft groups; guides apply a draft and complete existing verification/publication steps. Any HTTP/network failure triggers the same deterministic tool functions in the browser, with `offline: true`, model `deterministic offline engine` and the explicit **Offline demo agent (AI unavailable)** label. This fallback never claims to be a live model.

Additional local-to-HTTP mappings:

| Local method               | Future HTTP path                      | Request                                           | Response / errors                                                                   |
| -------------------------- | ------------------------------------- | ------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `agent(input)`             | POST `/api/agent` (implemented)       | `AgentRequest`; adapter attaches public catalogue | `AgentResponse`, or labelled offline response                                       |
| `confirmGroupDraft(input)` | PUT `/api/organization/groups/draft`  | `{ members: Member[], groups: Group[] }`          | Updated organisation; 422 invalid membership/guide/member, 409 active org sessions  |
| `learnerBrief(sessionId)`  | GET `/api/sessions/:id/learner-brief` | Session ID                                        | `{ name, goal, level?, language? }`; 403 unless assigned guide, 404 unknown session |

Draft confirmation preserves manual moves, atomically saves the reviewed member list and groups, validates unique IDs/emails and places every member exactly once. Every group must have a real verified published guide. Imported drafts replace the current member list only after confirmation. Active/scheduled organisation sessions block regrouping. Empty availability must be filled before confirmation; guardian consent remains an explicit human review, not an inferred approval.

Canonical definitions: [`src/api/types.ts`](../src/api/types.ts). Optional fields below are marked `?`.

```ts
type Role = 'guide' | 'learner' | 'org'
type Level = 'Beginner' | 'Intermediate' | 'Advanced'
type Mode = 'online' | 'in-person'
type Theme = 'dark'
type Account = {
  id: string
  name: string
  email: string
  role: Role
  guideId?: string
  orgId?: string
}
type Review = { name: string; rating: number; text: string }
type Guide = {
  id: string
  name: string
  title: string
  city: string
  bio: string
  subjects: string[]
  levels: Level[]
  languages: string[]
  availability: string[]
  rate: number
  rating: number
  reviewCount: number
  sessions: number
  verified: boolean
  published: boolean
  mode: Mode[]
  color: number
  reviews: Review[]
  maskedId?: string
  idFile?: string
  credentialFile?: string
  reviewAt?: number
}
type GuideFormalities = Pick<
  Guide,
  | 'name'
  | 'title'
  | 'city'
  | 'bio'
  | 'subjects'
  | 'levels'
  | 'languages'
  | 'availability'
  | 'rate'
  | 'mode'
> & { idNumber: string; idFile: string; credentialFile: string }
type Intake = {
  goal: string
  level: Level
  why: string
  language: string
  budget: number
  availability: string[]
  mode: Mode
  city: string
}
type Match = {
  guide: Guide
  score: number
  reason: string
  breakdown: {
    subject: number
    level: number
    availability: number
    language: number
    budget: number
  }
}
type Member = {
  id: string
  name: string
  email: string
  level: Level
  interests: string
  availability: string[]
}
type Group = {
  id: string
  name: string
  memberIds: string[]
  guideId: string
  explanation: string
}
type Organization = {
  id: string
  name: string
  type: 'college' | 'NGO' | 'company' | 'other'
  city: string
  goal: string
  members: Member[]
  selectedGuideIds: string[]
  groups: Group[]
}
type Session = {
  id: string
  guideId: string
  learnerId: string
  learnerName: string
  goal: string
  status: 'pending' | 'accepted' | 'declined' | 'active' | 'completed'
  createdAt: number
  scheduledAt: number
  startedAt?: number
  endedAt?: number
  notes: string
  summary: string
  covered: string[]
  nextSteps: string[]
  progress: number
  rating?: number
  review?: string
  certificateId?: string
  orgId?: string
  groupId?: string
  attendance: string[]
  rate: number
}
type SessionSummary = {
  summary: string
  covered: string[]
  nextSteps: string[]
  progress: number
}
type Certificate = {
  id: string
  sessionId: string
  recipient: string
  subject: string
  guide: string
  issuedAt: number
  memberId?: string
}
type Notification = {
  id: string
  accountId: string
  title: string
  body: string
  read: boolean
  href: string
  createdAt: number
}
type Snapshot = {
  account: Account | null
  accounts: Account[]
  theme: Theme
  guides: Guide[]
  organization: Organization
  intake: Intake
  sessions: Session[]
  notifications: Notification[]
}
```

`Snapshot.sessions` contains only sessions owned by the selected learner, assigned guide, or organization. Notifications are account-specific. Snapshot includes all guide records to support local onboarding and marketplace previews; the marketplace endpoint separately restricts visibility to published verified guides. For the browser demo, account selection and guide impersonation are explicitly available. A real implementation must replace those demo operations with authenticated authorization and return public guide fields separately from a guide’s own verification metadata.

## Shared error model

An HTTP implementation should serialize errors as `{ "status": 422, "message": "Human-readable explanation" }`. No retries are automatic. The UI displays errors in toasts or error panels with retry controls.

| Status | Meaning                                                                                                                             |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| 401    | No account selected                                                                                                                 |
| 403    | Wrong role, session owner, or assigned guide                                                                                        |
| 404    | Account, guide, session, member, group or certificate not found                                                                     |
| 409    | Conflicting state: unverified publish, duplicate email, answered request, completed session, repeated rating, active group sessions |
| 422    | Missing or invalid form fields, slot, member rows, group count, attendance or rating                                                |
| 507    | Browser storage is disabled or full; applies to all mock calls because the database is persisted                                    |

## Accounts and preferences

| API method                | HTTP method / path              | Request                                       | Response                                                            | Additional errors                           |
| ------------------------- | ------------------------------- | --------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------- |
| `bootstrap()`             | GET `/api/bootstrap`            | None                                          | `Snapshot`                                                          | 507                                         |
| `login(accountId)`        | POST `/api/demo/login`          | `{ accountId: string }`                       | `Snapshot` with selected account                                    | 404                                         |
| `enterGuideDemo(guideId)` | POST `/api/demo/guide-account`  | `{ guideId: string }`                         | `Snapshot`; selects or creates a demo account for that guide        | 404                                         |
| `signup(input)`           | POST `/api/accounts`            | `{ name: string, email: string, role: Role }` | `Snapshot`; selects the new account, creates organization if needed | 422 invalid name/email; 409 duplicate email |
| `logout()`                | POST `/api/logout`              | None                                          | `Snapshot` with account null                                        | None                                        |
| `reset()`                 | POST `/api/demo/reset`          | None                                          | Fresh seeded `Snapshot`, logged out, dark theme                     | None                                        |
| `readNotifications()`     | PATCH `/api/notifications/read` | None                                          | `Notification[]`; marks all current account notifications read      | 401                                         |

Demo endpoints are development features and must not be exposed as authentication in a production backend.

## Guides and verification

| API method                | HTTP method / path         | Request                                                                                                                                                                        | Response                                                                         | Additional errors                                |
| ------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- | ------------------------------------------------ |
| `guides(filters)`         | GET `/api/guides`          | Optional query: `search`, `subject`, `language`, `pricing=free\|paid`, `maxPrice: number`, `minRating: number`, `availability`, `mode`, `city`, `sort=rating\|price\|sessions` | `Guide[]`                                                                        | None                                             |
| `guide(guideId)`          | GET `/api/guides/:guideId` | Path ID                                                                                                                                                                        | `Guide`; published profile or current guide’s own draft                          | 404; 401 on a private profile without an account |
| `submitGuide(input)`      | PUT `/api/guide/profile`   | `GuideFormalities`                                                                                                                                                             | `Guide` with `verified=false`, `published=false`, `reviewAt=now+3500`, masked ID | 401/403; 422 incomplete formalities              |
| `publishGuide(published)` | PATCH `/api/guide/listing` | `{ published: boolean }`                                                                                                                                                       | Updated `Guide`                                                                  | 401/403/404; 409 unverified                      |

Marketplace search is case-insensitive across name, title, subjects and city. Subject and language use exact inclusion. Price is an inclusive maximum. Availability matches a weekly slot string. In-person filtering checks mode; the matching engine additionally requires an exact city match. Default sort is descending rating; price is ascending; sessions is descending.

Formalities require name, title, city, bio of at least 20 characters, nonempty subjects/levels/languages/availability/formats, nonnegative finite rate, both filenames, and at least four numeric ID digits. The original ID is never saved: the API stores `•••• •••• 1234`. The UI limits files to images/PDF and 5 MB; only filenames cross the mock API boundary. Real uploads require dedicated upload/token and file-validation endpoints when that backend is built; this mock has no file content endpoint.

Review settlement occurs on bootstrap, guide fetches, matches, and publish. The onboarding screen polls bootstrap every 1.2 seconds during review. Editing resubmits verification and pauses the listing. Verification does not automatically publish: the guide chooses Publish.

## Learner intake and matching

| API method          | HTTP method / path               | Request                                                                               | Response                                  | Additional errors                                                                        |
| ------------------- | -------------------------------- | ------------------------------------------------------------------------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------- |
| `saveIntake(input)` | PUT `/api/learner/intake`        | `Intake`                                                                              | Saved `Intake`, scoped to learner account | 401/403; 422 missing goal/reason/time, negative/nonfinite budget, missing in-person city |
| `matches(false)`    | POST `/api/matches/learner`      | None; reads saved intake                                                              | Ranked `Match[]`                          | 401; 422 no saved learner intake                                                         |
| `matches(true)`     | POST `/api/matches/organization` | None; reads org goal and default English/online/weekend preferences, budget Rs 10,000 | Ranked `Match[]`                          | 401/403/404                                                                              |

Deterministic engine in `src/api/engine.ts`:

- Published, verified guides only. Guide must support the mode; in-person requires the same city.
- Subject: 40 for exact normalized match, 30 for a containing subject/goal, otherwise 0.
- Level: 20 if taught, otherwise 0.
- Availability: `round(20 * matching requested slots / requested slots)`; 0 if no requested slots.
- Language: 10 if spoken. Budget: 10 if guide rate is at most budget.
- Score is the sum, in 0–100. Tie breaks: guide rating descending, then guide ID lexicographically. The reason names subject experience, overlap, language, and budget fit or mismatch.

## Requests, room, outcomes and certificates

| API method                   | HTTP method / path                 | Request                                                             | Response                                                                           | Additional errors                                                                        |
| ---------------------------- | ---------------------------------- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `requestSession(input)`      | POST `/api/sessions`               | `{ guideId: string, goal: string, slot: string, callNow: boolean }` | Pending `Session`; returns existing open session for that learner/guide if present | 401/403/404; 422 unavailable slot                                                        |
| `simulateIncoming()`         | POST `/api/demo/incoming-call`     | None; current guide                                                 | Pending `Session`; returns existing pending request if present                     | 401/403/404; 409 unpublished/unverified guide                                            |
| `respondSession(id, accept)` | PATCH `/api/sessions/:id/response` | `{ accept: boolean }`                                               | Accepted or declined `Session`                                                     | 401/403/404; 409 not pending                                                             |
| `session(id)`                | GET `/api/sessions/:id`            | Path ID                                                             | `Session`                                                                          | 401/403/404                                                                              |
| `startSession(id)`           | POST `/api/sessions/:id/start`     | None                                                                | Active `Session`, `startedAt` set; idempotent if already active                    | 401/403/404; 409 not accepted/active                                                     |
| `saveNotes(id, notes)`       | PUT `/api/sessions/:id/notes`      | `{ notes: string }`                                                 | Updated `Session`                                                                  | 401/403/404; 409 not active/accepted                                                     |
| `endSession(id, input)`      | POST `/api/sessions/:id/complete`  | `SessionSummary`                                                    | Completed `Session` with certificate ID and end time; idempotent if completed      | 401/403/404; 409 invalid state; 422 empty summary/topics/steps or progress outside 0–100 |
| `rateSession(id, input)`     | POST `/api/sessions/:id/rating`    | `{ rating: number, review: string }`                                | Updated `Session`; guide aggregate rating and public review updated                | 401/403/404; 409 not completed/already rated; 422 not integer 1–5                        |
| `certificate(id)`            | GET `/api/certificates/:id`        | Certificate ID, public                                              | `Certificate`                                                                      | 404                                                                                      |

Only the assigned guide can accept/decline or complete a learner session. Session fetch/start/notes require the learner, assigned guide, or owning organization. Notes are explicitly saved, not live collaborative editing. A new request notifies guide accounts if they exist and the learner; accepting or declining notifies the learner. Completion creates a certificate and notifies the learner.

Mock scheduling: Call now sets scheduledAt to now; Request sets it one day ahead. The selected weekly slot is checked against guide availability, but there is no calendar/date reservation system. Room controls do not request device access. The elapsed timer uses the persisted start timestamp. Leaving as a learner opens the results page, which waits for the guide’s summary.

Certificate QR codes encode the current origin plus `/verify/:id`. The public page verifies the ID in this browser’s database, explicitly labels the certificate as a demo, and supports printing. Certificates created on one device are not available on another device without the future real backend.

## Organization setup and members

Organization operations scope to the selected admin’s `orgId` and require role `org` (401/403/404 as applicable).

| API method                | HTTP method / path                      | Request                                                | Response                                                | Additional errors                               |
| ------------------------- | --------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------- | ----------------------------------------------- |
| `saveOrganization(input)` | PUT `/api/organization`                 | `{ name, type, city, goal }` using Organization fields | `Organization`                                          | 422 missing name/city/goal                      |
| `saveMembers(members)`    | POST `/api/organization/members`        | `{ members: Omit<Member,'id'>[] }`                     | Updated `Organization`                                  | 422 invalid member; 409 duplicate email         |
| `importMembers(text)`     | POST `/api/organization/members/import` | `{ text: string }`                                     | Updated `Organization`                                  | 422 invalid CSV/row; 409 duplicate email        |
| `updateMember(id,input)`  | PUT `/api/organization/members/:id`     | `Omit<Member,'id'>`                                    | Updated `Organization`                                  | 404 member; 422 validation; 409 duplicate email |
| `removeMember(id)`        | DELETE `/api/organization/members/:id`  | None                                                   | Updated `Organization`; removes from all current groups | 404 member                                      |

Member requires nonempty name, valid email, one of the three levels, at least one available time. Email uniqueness is case-insensitive within the organization and within the entire imported batch. Imports validate atomically before adding anyone.

CSV/tab columns are `name,email,level,interests,availability`. An optional header is accepted. Availability uses semicolons. Quote fields containing commas; doubled quotes escape quotes. Blank lines are skipped. An unmatched quote or any row without five columns reports the line number. Example:

```csv
name,email,level,interests,availability
Ira Soni,ira@example.com,Beginner,"Python, Data science",Sat morning;Sun morning
```

## Organization guides, groups, sessions and exports

| API method                           | HTTP method / path                                | Request                                       | Response                                                                           | Additional errors                                                                      |
| ------------------------------------ | ------------------------------------------------- | --------------------------------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `selectGuides(guideIds)`             | PUT `/api/organization/guides`                    | `{ guideIds: string[] }`                      | Updated `Organization`                                                             | 422 empty selection or unverified/unpublished guide                                    |
| `createGroups(count)`                | POST `/api/organization/groups`                   | `{ count: number }`                           | Updated `Organization` with explained groups                                       | 422 invalid count, no members/guides, unavailable guides; 409 outstanding org sessions |
| `moveMember(memberId,targetGroupId)` | PATCH `/api/organization/groups/membership`       | `{ memberId: string, targetGroupId: string }` | Updated `Organization`                                                             | 404 member or target group                                                             |
| `scheduleGroup(groupId)`             | POST `/api/organization/groups/:groupId/sessions` | None                                          | Accepted `Session`; returns existing open group session if present                 | 404 group/guide; 422 empty group                                                       |
| `recordAttendance(id,memberIds)`     | PUT `/api/sessions/:id/attendance`                | `{ memberIds: string[] }`                     | Updated `Session`                                                                  | 403 session ownership; 409 completed/wrong org; 422 member outside group               |
| `completeGroupDemo(id)`              | POST `/api/demo/group-sessions/:id/complete`      | None                                          | Completed `Session` with simulated summary/outcomes; attendee certificates created | 403 session ownership; 409 wrong org/already complete                                  |
| `organizationCertificates()`         | GET `/api/organization/certificates`              | None                                          | `Certificate[]` for org sessions                                                   | None                                                                                   |
| `exportOrganization()`               | GET `/api/organization/outcomes.csv`              | None                                          | CSV string (`text/csv` in HTTP adapter)                                            | None                                                                                   |

Groups use deterministic balanced buckets: sort by level and stable member ID; choose a smallest group and favor level diversity, shared availability and overlapping interests. Sizes differ by at most one. Each member appears exactly once. A group’s guide is selected by matching the goal and the group’s most shared time. Distinct selected guides are used first, then reused for additional circles. The explanation names size, mixed levels, strongest shared time, guide and score. Manual moves remove the member from every group before adding them to the target, and replace explanations with a manual-adjustment notice. Manual moves may make groups uneven.

Recreating groups is blocked while organization sessions remain accepted/active. Group sessions are explicitly simulated: scheduled one day ahead; the admin records attendance then can press Complete demo session, which creates a practice summary, next steps, and attendee certificates. They can also open the room and hand off to its guide demo account. Completing through the guide summary path also issues certificates to recorded attendees. Completed sessions retain their attendance IDs.

CSV columns: Group, Member, Email, Level, Guide, Progress, Attendance, Certificates. Each current member has one row per current group membership; progress is the group’s highest recorded session progress, attendance is the number of sessions attended, certificates is that member’s issued count. Values are quoted, inner quotes doubled, rows use CRLF. The UI downloads this string as `sevasetu-learning-outcomes.csv`.

## Polling and replacement notes

- Guide dashboard: bootstrap every 5 s, mock incoming request every 45 s while a published guide is on that screen; immediate simulation button also available.
- Learner waiting: bootstrap every 2.5 s. Results awaiting summary: session fetch every 4 s. Guide review: bootstrap every 1.2 s.
- Storage and window focus events refresh the account snapshot. Browser tabs share the selected local account. There is no multi-device sync, real media, payment or email service. The agent endpoint makes real server-side model calls when configured; other domain operations remain local.
- Replace polling with server events if desired when building a real service; the existing request and response shapes remain the UI contract.

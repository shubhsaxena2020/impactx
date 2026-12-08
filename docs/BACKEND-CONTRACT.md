# Round 3 backend contract

The browser database is `sevasetu-community-v3`, version 3. It holds projects, volunteers, organisations, assignments, service certificates, safe help tasks and simulated notices. Old browser records are left intact under their old keys and are not read by round 3.

## Agent endpoint

`POST /api/agent` is the same handler in Vite on port 5180 and the serverless Node function `api/agent.ts`.

```json
{
  "agent": "project",
  "messages": [
    {
      "role": "user",
      "content": "A 2-day digital literacy camp in Barabanki, Hindi, need 3 volunteers and a first-aider"
    }
  ],
  "context": { "projects": [], "volunteers": [], "assignments": [] }
}
```

Agent kinds: `project`, `team`, `match`, `onboarding`, `impact`, `help`. Messages include the conversation, capped at 20; each message is at most 4,000 characters. Context includes public projects (max 50), volunteers (max 80), assignments (max 500), current project, current volunteer profile, editable draft, organiser notes or the current help draft. The transport replaces every identity-document value with the literal `masked`; no phone or full ID fields exist in the catalogue schema. Context is untrusted local demo data. Production must load authoritative records server-side after authentication.

```json
{
  "reply": "Your draft is ready for review.",
  "steps": [
    {
      "kind": "thought",
      "name": "Plan",
      "input": null,
      "summary": "Read the current draft and run tools.",
      "ms": 0
    },
    {
      "kind": "tool",
      "name": "draft_project",
      "input": null,
      "summary": "Drafted 2 roles and 2 shifts; review open decisions.",
      "ms": 1
    },
    {
      "kind": "thought",
      "name": "Check",
      "input": null,
      "summary": "Checked tool evidence and constraints.",
      "ms": 0
    }
  ],
  "data": {},
  "model": "cc/claude-sonnet-5-5"
}
```

`data` contains the relevant `projectDraft`, `team`, `profile`, `matches`, `impact`, `helpTask`, `issues`, `question` and/or `confidence`. Public activity summaries are generated from executed tools; model private reasoning is never returned. AI output never saves records. The user confirms drafts and the browser applies tested lifecycle actions.

Tools by path:

| Agent      | Tools and output                                                                                                                                                                                                                                        |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Project    | `draft_project`, `check_safety`: editable roles, counts, languages, skills, dates, shifts, youth-safe flag, confidence and decisions. Unknown fields use visibly labelled defaults.                                                                     |
| Team       | `build_balanced_team`, `check_safety`: real volunteer IDs per role and shift, language/skill/distance/date evidence, experienced/new balancing, first-aid and uncovered-place gaps. Follow-ups can exclude a named volunteer or prefer Awadhi/Bhojpuri. |
| Match      | `update_volunteer_profile`, `search_and_score_projects`, `check_safety`: top 3 eligible projects, titles, role IDs, overlapping shifts and deterministic score components.                                                                              |
| Onboarding | `update_volunteer_profile`, `check_formalities`, `check_safety`: editable profile draft and human verification requirements. No ID verification by AI.                                                                                                  |
| Impact     | `summarise_attendance`, `check_safety`: accepted, checked-in attendance only, deduplicated by volunteer/shift and capped at scheduled hours; organiser-reported reach is separate.                                                                      |
| Help       | `draft_safe_help`, `check_safety`: small public-place/online task, verified adult suggestion, safety note and pending availability/acceptance.                                                                                                          |

The model uses `generateText`, non-streaming compatible-provider requests, `isStepCount(8)`, at least 2,200 output tokens and a 24-second abort deadline (25-second server limit). Provider exceptions are never logged or serialized because they may include credentials. Raw bodies are capped at 256KB. Per-IP limit: 20 requests/minute. Statuses: 400 invalid JSON/request, 405 other methods, 413 oversized body, 429 rate limit, 503 no configured provider, 502 provider failure. Browser failure handling runs identical deterministic tools with a prominent offline label.

## Deterministic eligibility and scoring

A recommendation requires: verified volunteer aged 16–29 and above the role minimum, every required skill, at least one role language, an available shift and distance within travel radius. Under-18s additionally require guardian consent and a youth-safe project; organiser-marked women-only roles require a woman volunteer. Distance uses approximate district coordinates and 5km within a district, with online projects at 0km. It is not geolocation.

Match scores: skills 30, language 15, distance 20, overlapping availability 25, preferred cause 10, total at most 100. Team selection prioritises constrained first-aid roles and balances experience, distance and requested language. The engine never fabricates volunteers to fill gaps.

## Record lifecycle

- Projects: draft → recruiting → staffed (every role/shift accepted) → in progress (check-in) → completed (hours confirmed).
- Assignments: applied → organisation-confirmed accepted; or invited → volunteer accepted/declined. Confirmation rechecks eligibility, capacity and conflicts. Duplicate active applications are blocked.
- Invitations create simulated recipient notices. No email, SMS or other external message is sent.
- Check-in requires an accepted assignment and rechecks safety. The organiser marks presence or the volunteer uses the demo QR link. It records full scheduled hours; it is not a real camera scan or location proof.
- Impact confirmation uses recorded attendance, creates one `SS-` certificate per project/volunteer and increments confirmed hours once. Repeated confirmation cannot duplicate hours or certificates.
- CSV: `sevasetu-service-impact.csv`, containing certificate, volunteer, project, organisation, hours, issue date and the confirmed organiser impact summary; values are quoted and spreadsheet formula prefixes neutralised.
- Public `/verify/:id` exposes service facts only. This demo reads the local browser register. Unknown IDs show a clear not-found state. Production requires a shared signed verification endpoint.
- Help requests: draft → member-confirmed requested → suggested volunteer accepts. No service hours are minted for a help request.

## Production handoff

Replace local persistence with authenticated organisation tenancy, database transactions/unique constraints, real ID and guardian-consent verification, safer server-side rate limiting, attendance evidence, audit logs and signed certificates. These are documented demo boundaries, not claims of implemented production infrastructure.

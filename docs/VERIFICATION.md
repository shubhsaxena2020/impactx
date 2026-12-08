# Round 3 verification · 9 December 2026

## Automated checks

- `npm run build`: TypeScript and production Vite build passed.
- `npm test`: **27 tests passed in 7 files**. Coverage includes seed integrity, deterministic scores, safe eligibility, first-aid role separation, language gaps, draft memory, phone/ID redaction, online-only filters, non-AI guardian consent, applications, invitation ownership, conflicts, attendance caps, idempotent hours/certificates and impact-summary CSV persistence.
- `npm run test:e2e`: **6 Chromium tests passed** covering the whole organisation-to-certificate lifecycle, marketplace filters/application/confirmation, new volunteer onboarding, safe help, offline fallback, role guards, mobile routes, accessibility and desktop evidence. The endpoint is mocked with deterministic fixtures; the browser suite does not depend on model availability.
- Mobile route sweep at **375 × 812**: all public and role-specific routes render without overflow, page errors or external HTTP requests. No course-marketplace copy is visible.
- Axe WCAG 2 A/AA and WCAG 2.1 AA: public routes and all role pages checked without rule exclusions. Reduced motion is exercised in the route and lifecycle tests.
- `npm run format:check`: passed. `git diff --check`: checked before the final commit.

The tests were rerun after final engine and impact changes. Early selector failures were corrected to use the marketplace combobox's accessible role/name. Final results below are the completion boundary, not partial earlier runs.

## Live model checks

`scripts/live-check.mjs` made a real non-streaming request to the local `/api/agent` handler for each of the six agents. Provider: local 9Router, model `cc/claude-sonnet-5-5`. Requests included actual synthetic catalogue records and current state. Credentials stayed in server memory and are not present in the evidence artifact.

Evidence: [live-round3.json](live-round3.json), containing public replies, executed-tool summaries and tool data. Each case returned HTTP 200 and live model output; these were not offline responses.

| Agent      | Tool evidence reviewed                                                  | Result                                                                                                                                                        |
| ---------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Project    | `draft_project`, `check_safety`                                         | Roles and two shifts, confidence and unresolved venue/supervision decisions. One first-aid lead is separated from the general role by the deterministic tool. |
| Team       | `build_balanced_team`, `check_safety`                                   | Actual volunteers per role and shift, distance/language/experience evidence; an additional Awadhi-speaker gap stays visible. No invented team member.         |
| Match      | `update_volunteer_profile`, `search_and_score_projects`, `check_safety` | Actual project titles and shift dates, engine scores and breakdowns, distance and shared skills/languages.                                                    |
| Onboarding | `update_volunteer_profile`, `check_formalities`, `check_safety`         | Editable profile draft, human identity/college-ID confirmation still required.                                                                                |
| Impact     | `summarise_attendance`, `check_safety`                                  | Exactly 3 attendance-derived hours from the supplied accepted checked-in record; 40 reached remains separately organiser-reported.                            |
| Help       | `draft_safe_help`, `check_safety`                                       | Hinglish input and reply, public-place task, verified adult suggestion and pending availability/acceptance; no home visit, cash or credential handling.       |

The live project check exposed a model extraction that assigned First aid to the general role as well as the lead. A failing regression test reproduced it. The tool now separates the roles before answering; the final live case was reviewed after the fix. A separate deterministic response-language instruction prevents a Hindi language preference from changing an otherwise English conversation into Hinglish.

## Visual evidence

- [Desktop landing](screenshots/round3-landing-desktop.png): AI Kaushal gradient palette, logo, 3D community network with a reduced-motion fallback, three product entries and UP project cards.
- [375px landing](screenshots/round3-landing-375.png): stacked entries/cards and usable navigation.
- [Service certificate](screenshots/round3-certificate.png): organisation, project, confirmed hours, certificate ID and QR verification link.

Screenshots were generated from the round-3 routes. Landing and certificate screenshots were visually inspected. Historical round-1/2 screenshots remain as historical artifacts and are not round-3 evidence.

## Boundaries and unfinished work

All six brief priorities are implemented for the local demo. Accounts, ID/college checks, guardian-consent recording, invitations, notifications and QR scanning are explicitly simulated. Check-in represents the full scheduled shift; dates are simulated for recording. Distances are approximate district-centre estimates. The help suggestion's time is not confirmed until the volunteer responds.

Certificate verification reads this browser's local service register. Production authentication, organisation tenancy, authoritative database tools, verified attendance evidence and a signed shared certificate register remain production integration work. No remote change, deployment or push was performed. Port 5180 only; the sibling round-2 testing folder was not accessed.

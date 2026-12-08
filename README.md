# SevaSetu · Community volunteering

SevaSetu (team **Strangers**, AI Kaushal UC16) connects youth volunteers aged 16–29 to small community projects. Round 3 pivots the app to UP-first volunteering, safe staffing, shift attendance and verified service hours.

The local demo contains **30 projects, 60 volunteers and 10 fictional organisations**. Twenty-seven projects are in Uttar Pradesh; three are in Delhi, Patna and Bengaluru. All people, organisations, verification and seeded service history are synthetic.

## Run locally

```powershell
npm install
npm run dev -- --port 5180 --strictPort
```

Open http://127.0.0.1:5180. Port 5180 is enforced. No deployment or remote changes are needed.

Use **Demo accounts** to switch between verified volunteer Aarav Sharma, a new volunteer, organisation admin Ritika Sharma and community member Meena Devi. **Reset demo data** clears only the round-3 browser database. Role switching preserves projects, applications, invites, attendance and certificates.

## Main journeys

- Organisation: `/org/post` → editable project-agent draft → confirm publication → team agent → confirm simulated invitations → `/org/project/:id` attendance → impact agent → confirm hours → CSV and certificates.
- Volunteer: onboarding and simulated ID checks → `/volunteer/match` → evidence-backed recommendations or a form → apply to a specific role and shift → organisation confirms. Invitations can be accepted or declined from the dashboard.
- Community member: `/help` → safe micro-task draft → verified adult suggested → member confirms → volunteer accepts the task.
- Public: `/projects` filters by district, cause, mode, skill and date; `/projects/:id` shows shifts and safety; `/verify/:id` displays a certificate without private documents.

## Agents and safety

All six agents use `/api/agent`: project, team, match, onboarding, impact and help. The AI SDK calls deterministic tools shared with the offline engine. Each conversation sends its history and current draft/profile, with a public Plan → tools → Check activity panel. Tool results supply people, scores, shift evidence and hours. Hindi and Hinglish are supported. On a failed or unavailable provider the UI explicitly labels the deterministic **Offline demo agent (AI unavailable)**.

The engine excludes unsafe under-18 placements and requires guardian consent and youth-safe projects. It enforces organiser-marked women-only roles, required skills, shared languages, approximate travel distance, availability and scheduling conflicts. First-aid and staffing gaps stay visible. Help is online or at a staffed public place; no cash, home visits, OTPs or passwords. Identity information is masked and is omitted from agent context. The AI cannot verify IDs or increase service hours.

## Provider configuration

The Vite middleware reads the existing `NINEROUTER_API_KEY` environment variable into server memory only and defaults to the local OpenAI-compatible gateway at `http://127.0.0.1:20128/v1`, model `cc/claude-sonnet-5-5`. It never exposes the key to the browser or writes it to disk. Alternatively set `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`, or use AI Gateway credentials. Without a provider the endpoint returns 503 and the browser uses the labelled offline engine.

## Verify

```powershell
npm run build
npm test
npm run test:e2e
npm run format:check
node scripts/live-check.mjs
```

Browser tests mock the agent endpoint. They cover the end-to-end organisation/volunteer service lifecycle, onboarding, community help, offline fallback, role guards, filters, applications, 375px layouts, no external runtime requests and axe WCAG AA checks. The live script makes one real call per agent and writes only public response evidence to `docs/live-round3.json`.

See [verification](docs/VERIFICATION.md), [backend contract](docs/BACKEND-CONTRACT.md) and the [2.5-minute demo script](docs/DEMO-SCRIPT.md).

## Demo boundaries

Browser storage (`sevasetu-community-v3`) is the local database. Accounts, ID checks, invitations, QR scanning and notifications are simulated. District-centre distances are approximate, not GPS or travel routes. A check-in represents the full scheduled shift in the demo. Certificate verification works in this browser's local register; it is not a shared production registry. Production needs authenticated tenancy, authoritative database tools, actual verification/consent, check-in evidence and a signed certificate register. No deployment or push was performed.

## Agent evaluation

`eval/` holds a 186-case benchmark for the six agents (English, Hindi, Hinglish, vague, adversarial and multi-turn inputs) and a harness that runs it against the live `/api/agent`. Run it with a dev server that has `NINEROUTER_API_KEY` in its environment:

```
LLM_MODEL=cx/gpt-5.6-luna npx vite --host 127.0.0.1 --port 5183 --strictPort
node eval/run.mjs --base http://127.0.0.1:5183 --label my-run --concurrency 2
node eval/run.mjs --offline true --label offline     # deterministic engine only, no server, seconds
node eval/compare.mjs eval/results/<before>.json eval/results/<after>.json
```

The pipeline lives in `src/api/agent-core.ts` and `src/api/agent-safety.ts` and is shared by `api/agent.ts` and the offline browser agent. See `docs/AGENT-EVAL-REPORT.md` for results and `eval/DATASETS.md` for data sources.

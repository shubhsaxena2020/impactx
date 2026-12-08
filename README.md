# SevaSetu · Team Strangers

**Bridge of service.** A learning marketplace with three tool-calling AI agents: find a guide, form balanced learning groups, and turn a guide’s introduction into an editable profile. Built for AI Kaushal 2026 at IIIT Lucknow.

The interface follows the supplied AI Kaushal references: black, navy, self-hosted Poppins, pink/purple/blue gradients, flowing Motion curves, Magic UI components and a lazy Three.js constellation. Dark theme only, responsive to 375 px, with reduced-motion support.

## Run

Node 22.12+ and npm:

```sh
npm install
npm run dev -- --port 5180 --strictPort
```

Open **http://127.0.0.1:5180**. Port 5173 belongs to another app and is never used here. `npm run dev` runs both the frontend and `/api/agent`; do not use `vercel dev`.

```sh
npm run build
npm test
npx playwright install chromium
npm run test:e2e
```

Playwright uses port 5180 and mocks `/api/agent` for every browser test, including incoming-call briefs. Screenshots are under `docs/screenshots/`. See [verification evidence](docs/VERIFICATION.md) and the [demo walkthrough](docs/DEMO-SCRIPT.md).

## Model configuration

Credentials stay on the server. Do not use a `VITE_` prefix for secrets or put credentials in files, logs, commits or chat.

Provider priority:

1. `LLM_BASE_URL` → OpenAI-compatible provider, `LLM_API_KEY`, `LLM_MODEL` (default `cc/claude-sonnet-5-5`).
2. Otherwise `AI_GATEWAY_API_KEY` or `VERCEL_OIDC_TOKEN` → AI Gateway, `AI_MODEL` (default `openai/gpt-5.4-mini`).
3. Without a provider, `/api/agent` returns `503 { error: 'llm_unavailable' }` and the browser displays **Offline demo agent (AI unavailable)**.

During Vite development, an existing `NINEROUTER_API_KEY` environment variable enables the team’s 9Router at `http://127.0.0.1:20128/v1`. Vite supplies the compatible-provider defaults in memory without overwriting explicit configuration. The value is never written or logged. Requests use `generateText`, explicit `stream: false`, 2,200 maximum output tokens, up to eight steps and a 24-second generation deadline inside a 25-second server budget.

`npm run preview` serves the static bundle only. To exercise the live agent locally, use `npm run dev`. Vercel configuration includes a Node function and SPA rewrites; nothing has been deployed or pushed.

## Three visible agents

- **Learner:** `/learn/start` opens with chat. Describe a goal, level, language, availability and budget. Missing information gets one clarifying question. Tools update the profile, search verified guides, score with the existing engine and explain the top three. Review preferences, compare guides and choose whom to request. **Prefer a form?** preserves the original intake.
- **Organisation:** `/org/groups` accepts a cohort description or member rows. Tools parse actual records, match guides, make balanced groups and flag consent/schedule issues and skipped rows. Drafts stay unsaved; move members, fill missing times, acknowledge decisions and **Confirm and create groups**. Imported drafts replace the current member list only on explicit confirmation. Existing manual controls remain available.
- **Guide:** `/guide/onboarding` accepts an intro or CV. Tools draft editable fields with confidence labels and check missing formalities. **Apply draft to my profile** prefills the existing steps; identity review and publication remain explicit. Incoming requests on `/guide/dashboard` include a tool-backed learner brief with known goal, level and language.

Every agent uses the same chat and **Agent at work** panel with named tools, short results, durations, the model name and “AI suggests, you decide.” Non-streaming results reveal sequentially using Magic UI Animated List; reduced-motion users see the full list immediately. The activity shows public action summaries, never private reasoning. Network failures use the same pure deterministic tools in the browser and are labelled offline.

## Connected demo journeys

Choose an account on `/login`; no password is needed:

| Account            | Person        | Journey                                                            |
| ------------------ | ------------- | ------------------------------------------------------------------ |
| Verified guide     | Aarav Sharma  | Dashboard → incoming request → accept/decline → session            |
| New guide          | Shubh Kumar   | AI draft or manual formalities → review → verified → publish       |
| Learner            | Sneha Kapoor  | Chat or form → matches → request → session → results → certificate |
| Organisation admin | Ritika Sharma | PSIT Learning Collective → 30 members → groups → outcomes → CSV    |

From a waiting learner request, **Open guide’s demo workspace** switches to that exact guide. Accept, start the room, save notes, end the session and write a summary. Switch back to the learner to rate the guide and verify the certificate. Requests are never silently accepted.

Guide verification accepts sample image/PDF files up to 5 MB. Only filenames and masked ID digits stay in browser storage; document contents are not uploaded or sent to AI. Review completes after approximately 3.5 seconds; publish explicitly. **Simulate a call** creates an incoming request, and published guides also receive one about every 45 seconds while on the dashboard.

Organisation sessions support attendance, completion, outcomes and certificates for attendees. Export downloads `sevasetu-learning-outcomes.csv`. Two additional seeded organisations are Udaan Skills Foundation and Northstar Technologies; new organisation accounts have empty workspaces.

Activity is stored through `src/api/` under `sevasetu.v1`; round-one browser data has a separate namespace. Settings includes **Reset demo data**. Certificate IDs use `SS-`; the seeded public verification example is `/verify/SS-DEMO-2026`.

## Routes

- Public: `/`, `/login`, `/guides`, `/guides/:id`, `/verify/:id`.
- Guide: `/guide/onboarding`, `/guide/listing`, `/guide/dashboard`.
- Learner: `/learn/start`, `/learn/match`, `/learn/results`.
- Organisation: `/org/start`, `/org/people`, `/org/match`, `/org/groups`, `/org/dashboard`.
- Shared: `/session/:id`, `/results/:sessionId`, `/settings`. Unknown routes show a recovery page; protected routes guide signed-out visitors to the account picker.

## Logo slot

The designer’s full SevaSetu wordmark is included at `public/logo.png`, with a separate `logo-icon.png` and `favicon.png`. The UI preserves the logo’s aspect ratio and falls back to a text wordmark if the image cannot load. All branding assets are local; no government logo or external image request is used.

## Source and boundaries

- `api/agent.ts`: real Node HTTP endpoint; validation, provider selection, bounded tool loop, safe error responses and per-IP throttling.
- `src/api/agent-*.ts`: schemas, pure tools, deterministic offline fallback and HTTP adapter.
- `src/api/index.ts`: typed local API, storage, draft confirmation and session access rules.
- `src/api/engine.ts`, `seed.ts`, `import.ts`: reproducible scores, grouping, real demo catalogue and CSV import.
- `src/components/agent-pane.tsx`: shared chat/activity interface; `src/pages/` connects existing journeys.
- [Backend contract](docs/BACKEND-CONTRACT.md): implemented agent HTTP API and the future HTTP mapping of local operations.
- [Round-two plan](docs/ROUND2-PLAN.md): scope and architecture. `BRIEF.md` preserves the original round-one brief; `SEVASETU_BRIEF.md` is round two.

AI SDK tool calling follows the [official tool documentation](https://ai-sdk.dev/docs/ai-sdk-core/tools-and-tool-calling) and [OpenAI-compatible provider documentation](https://ai-sdk.dev/providers/openai-compatible-providers). Motion, Magic UI and drei provide animations; the only CSS keyframes are registry-supplied Marquee/Tailwind library motion.

Demo boundaries: accounts, calls, payments, verification, certificates and organisation outcomes remain simulated on one device. The agent endpoint has validation, a per-instance in-memory rate limit and no production authentication; it is not a production backend. A browser-provided public catalogue supports locally published demo guides, not trusted verification in a real service. A production backend must authenticate users and supply authoritative records. The lazy 3D chunk remains about 1 MB before compression; every journey works without WebGL.

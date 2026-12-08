# SevaSetu rebuild brief (round 2)

You built ImpactX in this repo (read BRIEF.md, README.md, docs/BACKEND-CONTRACT.md for what exists). The team reviewed it and rejected two things. This round fixes both. Deadline is hard: the team must record the demo video from this app in about 2.5 hours, so ship in working increments and commit after each one.

## What the team said
1. "It is not AI-agent based. There is no AI-agent-like workflow." The matching is a hidden scoring function. They want real AI agents that visibly work: understand plain-language input, call tools, reason over results, ask when unsure, and explain.
2. "The UI is the worst." Restyle the whole app to the **AI Kaushal hackathon site's look** (the event this is for). Drop the lime/dark-green theme entirely.
3. The product name is **SevaSetu** ("bridge of service"), by team **Strangers**. Replace every "ImpactX"/"impactx" in UI text, titles, meta, README, certificate IDs prefix (use `SS-`), CSV filename (`sevasetu-learning-outcomes.csv`), localStorage keys (rename prefix to `sevasetu`), and package name. Logo: for now a text wordmark "SevaSetu" plus a small mark placeholder at `public/logo.png` slot (render an `<img>` if the file exists in `public/`, else the wordmark). A designer is producing the real logo in parallel.

## Part A: the look (AI Kaushal)
Reference screenshots and extracted tokens are in `docs/aikaushal-style/` (`home_top.png`, `sec0.png`, `sec1.png`, `home_full.png`, `submit_top.png`, `*_tokens.json`). Open and study them before writing CSS. Key traits:
- Background pure black `#000` with deep navy panels `#0D1526`; text white, secondary text `rgba(255,255,255,.75)`, muted `#8B8A8A`.
- Font: **Poppins** (self-host via `@fontsource/poppins` 400/500/600/700/800; no external font requests, a test forbids them).
- Signature gradient: `linear-gradient(45deg, #FC034D 0%, #B426FF 33%, #4C86F6 66%, #1576FC 100%)`. Used on: section headings (UPPERCASE, 700–800 weight, gradient text via background-clip), the active pill tab, primary buttons, numbered step circles, thin card borders, focus rings. Tinted versions at 5–15% alpha for card backgrounds.
- Cards: dark navy, 12–16 px radius, 1 px border with a faint pink-to-purple gradient, soft outer glow on hover.
- Step progress: big gradient circles with numbers, joined by a thin gradient line (like "How to participate").
- Pill tab bars (rounded 100 px, active pill = gradient).
- Hero: wavy thin multi-line curves in pink/purple/blue behind the hero (SVG; animate with Motion or Magic UI, not hand-written keyframes), centred logo + title, date/location style subline, a glowing outlined pill CTA.
- Small uppercase letter-spaced labels; dotted-grid decoration in corners.
- Keep the 3D hero but recolour it to the gradient palette (pink/purple/blue nodes on black), or replace it with a library 3D/particle scene that fits better. Keep Magic UI + Motion components; recolour them.
- Dark theme only. Remove the light-theme toggle and its tests.
- Must stay WCAG AA (contrast of gradient text: use the gradient only on large headings; body and buttons must pass). Keep reduced-motion support.

## Part B: real AI agents (the core of this round)
### Server
- Add a serverless function `api/agent.ts` (Vercel picks up `/api/*.ts` in a Vite project automatically; Node runtime). For local dev, mount the same handler in Vite via a small dev-server middleware plugin in `vite.config.ts` (so `npm run dev` serves `/api/agent` too). Do not use `vercel dev`.
- Use the AI SDK already installed (`ai` 7.1.1; add `@ai-sdk/openai-compatible` and `zod`). Provider selection:
  - if `LLM_BASE_URL` is set: `createOpenAICompatible({ name: 'llm', baseURL: process.env.LLM_BASE_URL, apiKey: process.env.LLM_API_KEY })(process.env.LLM_MODEL ?? 'cc/claude-sonnet-5-5')`;
  - else if `AI_GATEWAY_API_KEY` or `VERCEL_OIDC_TOKEN` is set: gateway model string from `AI_MODEL` (default `openai/gpt-5.4-mini`);
  - else: respond 503 `{ error: 'llm_unavailable' }`.
- **Local LLM for development: the team's 9Router**, an OpenAI-compatible gateway at `http://127.0.0.1:20128/v1`. Its key is in the environment variable `NINEROUTER_API_KEY`. In dev, the Vite middleware should set `LLM_BASE_URL=http://127.0.0.1:20128/v1`, `LLM_API_KEY=process.env.NINEROUTER_API_KEY`, `LLM_MODEL=cc/claude-sonnet-5-5` when those are not already set. **Never print, log, commit or write the key to any file.** Verified: native OpenAI tool calling works there with `cc/claude-sonnet-5-5` and `cx/gpt-5.6-luna` (~1.5 s per call). 9Router only works with non-streaming requests (`generateText`, not `streamText`), and use `maxOutputTokens` >= 1500.
- Use `generateText` with `tools` and `stopWhen: isStepCount(8)`. Return JSON: `{ reply, steps: [{ kind: 'thought'|'tool', name, input, summary, ms }], data, model }`, where `steps` is built from `result.steps` (tool calls + results, summarised to one short line each) so the UI can show the agent's work. 25 s server timeout. Validate request body with zod, cap input sizes (messages <= 20, text <= 4000 chars), simple in-memory per-IP rate limit.
- Tools must be deterministic and reuse `src/api/engine.ts` (scoring, grouping) and `src/api/seed.ts` (guides). The LLM must never invent guides, scores or members: it only reasons over tool outputs, and the system prompt says so. Scores always come from the engine.

### Three agents (one endpoint, `agent` field selects the system prompt + tool set)
1. **Match agent (learner)**. Replace the learner intake form with a chat-first intake (keep the form as "Prefer a form?" fallback). The learner writes in plain words, e.g. "I'm in class 11 in Lucknow, want to learn Python from scratch, Hindi or English is fine, free on weekend mornings, can't pay much". Tools: `update_learner_profile` (structured fields it extracted), `ask_learner` (one clarifying question when a needed field is missing: subject, level, language, free time, budget), `search_guides` (filters), `score_guides` (engine score + breakdown), `explain_match` (reason line from breakdown). Output: top 3 guides with score /100, breakdown and a plain-language "why", rendered as the existing match cards. The learner still chooses; the agent only suggests.
2. **Group agent (organisation)**. The admin can paste a messy list or describe the cohort in words. Tools: `parse_members` (rows to structured members; flag rows it could not parse), `match_guides_for_cohort`, `make_groups` (engine's balanced grouping, one guide per group), `flag_for_review` (issues a human must decide, e.g. "2 members share no free time with any group", "member under 18 needs guardian consent"). Output: draft groups with one reason line each + a "Needs your decision" box; admin confirms, moves people, then creates groups (existing UI).
3. **Onboarding agent (guide)**. The guide pastes a short intro or CV text; tools `draft_guide_profile` (subjects, levels, languages, free slots, headline, bio, each with confidence high/medium/low) and `check_formalities` (which verification items are still missing). Show as "AI draft, you confirm" editable fields, pre-filling the existing onboarding steps. When a call arrives on the guide dashboard, a `brief_for_guide` tool-backed summary of the learner (goal, level, language) is shown in the incoming-call panel.

### Agent UI (same component for all three)
- A chat pane plus an **"Agent at work" activity panel**: each step as a row with an icon, tool name in plain words ("Searching 40 verified guides", "Scoring 12 matches", "Making 7 balanced groups"), a one-line result, and duration; steps reveal one by one (Motion / Magic UI AnimatedList). Show the model name small ("model: cc/claude-sonnet-5-5") and an "AI suggests, you decide" note.
- Loading state with a library shimmer/typing indicator.
- **Fallback:** if `/api/agent` fails or returns 503, run a deterministic offline version of the same steps in the browser and label it clearly: "Offline demo agent (AI unavailable)". Never present offline output as AI.

### Tests
- Unit tests for the tools (pure functions) and request validation.
- Playwright: mock `/api/agent` with `page.route` (fixtures of realistic responses) so e2e does not depend on the LLM; cover all three agent flows + the offline fallback; keep route/axe/375 px checks (update the allowed-origin check to the new port).
- One manual live check against 9Router per agent (run it, read the output, note result in docs/VERIFICATION.md). Do not put the key in the note.

## Rules
- **Ports:** do not use or touch port 5173 (another app runs there). Use `5180` for dev (`npm run dev -- --port 5180 --strictPort`) and point `playwright.config.ts` at `http://127.0.0.1:5180`.
- Libraries for motion/animation (Motion, Magic UI, shadcn); no hand-rolled keyframe animations.
- No deploy, no push, no git remote changes. Commit in small, working steps with clear messages.
- Keep all existing journeys working (guide onboarding → verified → listed → call; learner match → request → accept → session → results → certificate → verify; org people → match → groups → dashboard → CSV).
- Update README and docs/BACKEND-CONTRACT.md for `/api/agent`.
- Priority order if time runs short: (1) rename + AI Kaushal restyle of landing, login, learner match, org groups, guide onboarding; (2) match agent end to end with real LLM; (3) group agent; (4) onboarding agent + call brief; (5) tests/docs polish.
- When done: `npm run build`, unit tests and Playwright all green; final message lists what is done, how it was verified, and anything unfinished.

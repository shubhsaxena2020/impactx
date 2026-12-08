# SevaSetu round-two verification

Verified locally on 8 December 2026 (IST). No deployment, push or remote changes were performed. The development server uses **http://127.0.0.1:5180**; port 5173 was not used.

## Build and unit checks

- `npm run build`: production build succeeded with strict TypeScript and no compiler errors. The 3D scene is a separate lazy chunk (approximately 961 kB before compression). Poppins 400/500/600/700/800 is self-hosted; no external font requests.
- `npm test`: **28 tests passed across 5 files**. Coverage includes engine scoring/grouping, imports, existing session/certificate and organisation journeys, reviewed draft persistence, request limits, real HTTP error responses, provider selection and per-IP throttling.
- `npm run format:check`: passed.
- Scanned tracked files and production assets for the actual environment credential in memory, reporting booleans only: no matches. Browser assets also contain no server provider key names or the 9Router endpoint. No credential value was logged, written to a file or committed.

## Live 9Router checks

These checks used the actual Vite `/api/agent` handler and team 9Router at `http://127.0.0.1:20128/v1`, with `cc/claude-sonnet-5-5`. The key was consumed from the existing server environment only. Non-streaming requests explicitly set `stream: false`; this is required because an omitted field produced SSE that the SDK could not parse as JSON.

The final UI check is reproducible with an already-running dev server:

```sh
node scripts/check-live-agents.mjs
```

Optional last argument: `match`, `group` or `onboarding`. The script creates isolated browser contexts, sends real chat messages, asserts HTTP 200 and the actual model/tool names, checks structured invariants and saves screenshots. It does not read a provider credential.

| Flow                  | Observed result                                                                                                                                                                                                                                                                     | Final measured time |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| Learner matching      | Extracted Python, Beginner, Hindi, weekend mornings, budget 0 and Lucknow; called profile update, search, score and explanations. Three tool-backed matches with scores **100, 100, 90**; every score equals its breakdown sum. Paid third-place tradeoff was explicitly explained. | 8.5 s               |
| Organisation grouping | Loaded the real **30-member** cohort, ranked guides, made **6 groups of 5**, and flagged guardian-consent review. Every member ID occurred exactly once; no fabricated members or guides.                                                                                           | 12.4 s              |
| Guide onboarding      | Extracted name, city, Python expertise, Beginner level, Hindi/English, online weekend mornings, free pricing, headline and bio. Every extracted field had a confidence label. Missing ID number, identity document and credential remained separate formalities.                    | 6.7 s               |

Additional manual endpoint checks:

- Input “I want Python” called `update_learner_profile` then `ask_learner`, asked one level question, returned no invented matches, and completed in 4.0 s.
- A messy list with Asha, Dev (age 17), Tara and an unreadable `???` row produced 3 named members and 2 balanced groups. The skipped row, Dev’s guardian consent and his schedule conflict appeared in review issues. An inline instruction initially contaminated Asha’s name; a regression test was added and the final live check returned exactly **Asha, Dev, Tara**, with the bad row flagged. Completed in 7.3 s.
- Incoming-call `brief_for_guide` returned Sneha Kapoor’s actual Python goal, Beginner level and Hindi language, and completed in 3.6 s. Unknown preferences are explicitly marked for confirmation.
- All recorded calls finished inside the 24-second generation deadline and 25-second server budget. Provider failures return a safe error and trigger the labelled browser fallback.

Live screenshots: `live-match-desktop.png`, `live-group-desktop.png`, `live-onboarding-desktop.png` under `docs/screenshots/`.

## Browser acceptance coverage

Final uninterrupted command, repeated after integrating the supplied designer assets: **`npm run test:e2e` — 14 passed (4.4 minutes)**. Application code and Vite configuration were unchanged during this run. Formatting checks also passed.

The browser suite uses a shared automatic `/api/agent` mock so neither agent tests nor simulated incoming calls depend on a live provider. Realistic fixtures use actual seeded records and engine outputs.

- Learner chat → one clarification → visible tool activity → 3 scored cards → explicit preference confirmation → request → guide handoff and learner brief.
- Organisation chat → unsaved draft groups → move a member → consent/schedule acknowledgement → explicit creation → reload preserves the move → schedule.
- Guide CV chat → confidence labels → edit draft headline → apply → existing formalities are prefilled.
- HTTP 503 → **Offline demo agent (AI unavailable)** → deterministic matching and accurate model label.
- All three agent drafts at **375 px**, automated WCAG A/AA checks, keyboard-focusable chat history and onboarding steps.
- Existing manual onboarding/review/publish/pause, marketplace, learner comparison/call/notes/summary/rating/certificate verification, member import/edit/remove, balanced groups/moves, attendance/outcomes/CSV, account signup/switch/reset, reduced motion, route recovery and 404/error states.
- Every route checks for horizontal overflow, JavaScript page errors and external runtime requests. The allowed origin is port 5180.

The first visual pass found a pill-tab overflow at 375 px and two keyboard-focus issues in scrollable regions. Those were fixed and the relevant checks passed. A development run interrupted by a Vite configuration restart was discarded; the final suite is run with application edits paused.

## Review boundaries

The designer’s logo assets arrived during the final handoff. The full wordmark at `public/logo.png` is displayed at its correct aspect ratio, the supplied favicon is connected, and `logo-icon.png` is retained as the separate mark. Text branding remains the image-error fallback. All images loaded successfully at 375 px and 1440 px without horizontal overflow, and the production build includes the logo and favicon.

Accounts, identity review, calls, payments and certificates remain simulated and stored on one device. Only agent model calls are real. The agent endpoint is a demo service: production deployment would require authenticated server-owned records and distributed rate limiting. The pre-existing `.gitignore` edit was preserved outside the implementation commits.

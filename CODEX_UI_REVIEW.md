# Codex UI/UX review and refinement: SevaSetu app (round 1)

You are reviewing and refining the new SevaSetu app UI. SevaSetu is a volunteering marketplace: organisations post community projects, and youth volunteers in Uttar Pradesh find and join them, with AI agents ("Saathi") helping. It will be presented live to hackathon judges at AI Kaushal (UC16) today, so polish and robustness both matter.

Direction from the product owner: use Upwork's UX flow and layout (role picker, sign-up, a 10-step profile wizard, a find-work-style home with a left icon rail, a client-style dashboard), skinned as SevaSetu. That means:
- Light, neutral surfaces.
- The AI Kaushal neon gradient (tokens in `src/styles/light.css`) only where Upwork uses solid green or black.
- Our own copy and logo (`/logo-dark.png`).
- No money anywhere.

Read `docs/upwork-ui/BRIEF.md` for the full spec. Upwork reference screenshots for layout comparison are in `C:\Users\shubh\Projects\upwork-ref\ref_10.png` to `ref_33.png`. They contain personal data, so never copy them into the repo or reproduce any personal detail from them.

Code:
- `src/onboarding/*`: public pages `/signup`, `/signup/volunteer`, `/signup/organisation`, `/login`, the `/create-profile/:step` wizard, review and done pages, and `/org/setup/:step`.
- `src/app-shell/*`: the signed-in shell (icon rail, mobile bottom bar, side sheets, volunteer home `/volunteer/dashboard`, org home `/org/dashboard`, `/volunteer/commitments`, `/volunteer/certificates`, `/org/projects`, `/org/team`, `/community`), and `legacy-skin.css`, which re-skins the older pages in `src/community/*` (Marketplace `/projects`, ProjectDetail, VolunteerMatch, OrgPost `/org/post`, OrgTeam, ProjectDashboard, ShiftCheckIn, VerifyCertificate, CommunityHelp) plus the agent pane `src/components/agent-pane.tsx`.
- `/` is a separate dark 3D intro (`src/intro/`). Do not touch it.

## Do
1. Run the app: `npx vite --host 127.0.0.1 --port 5186 --strictPort`. Use port 5186 only.
   - Log in through `/login`, "Try a demo account" (verified volunteer, new volunteer, organisation admin, community member).
   - Also sign up fresh as a volunteer and as an organisation.
   - Screenshot every route at 1440x900 and 375x812 with Playwright into `docs/upwork-ui/shots/codex-before/`, and look at them.
2. Write `docs/upwork-ui/CODEX_REVIEW.md`: a ranked list of UI/UX problems with screen, issue, why it matters and fix. Cover:
   - visual hierarchy, spacing rhythm, type scale, alignment and the grid
   - consistency between the onboarding pages, the shell pages and the re-skinned legacy pages: any leftover dark-theme styling, mismatched buttons, inputs, cards or radii
   - gradient overuse or underuse; contrast (WCAG AA)
   - empty states, loading and error states
   - mobile layout; tap targets
   - copy clarity and tone (plain English, warm, not salesy)
   - how faithfully the Upwork flow is followed, and where it is followed too literally for a volunteering product
   - whether a judge can understand the product in 30 seconds; demo-path friction
3. Fix the issues yourself, highest impact first.
   - Prefer CSS and markup polish.
   - Keep behaviour, routes, the store shape, agent integrations and test-visible accessible names stable unless a change is clearly better (then update the tests).
   - Don't redesign from scratch.
4. Keep `npx tsc -b`, `npm test` and `PW_PORT=5186 npx playwright test` green. Run axe with no serious or critical violations.
5. Re-take the screenshots into `docs/upwork-ui/shots/codex-after/`, look at them, and iterate until the app looks like a production product, not a template.
6. Commit in small increments on this branch (`ui-codex`).

## Rules
- No push and no deploy. Do not touch `api/`, the llm-gate, `.env*`, secrets or `src/intro/`.
- Never kill processes you did not start. Kill only by PID, never `taskkill /IM`.
- Other dev servers on ports 5180-5185, 5173 and 8010 belong to other work.
- Keep CPU reasonable: one dev server, one Playwright run at a time.

Final message: the top issues found, what you changed (with commits), the test results, and anything left that you recommend.

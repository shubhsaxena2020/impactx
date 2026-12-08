# SevaSetu app UI: Upwork-style flow, SevaSetu skin

Shubh's direction (9 Dec 2026): SevaSetu is a two-sided marketplace like Upwork, but for **organisations** and **volunteers**, not for clients and freelancers. Use Upwork's UX flow and layout as the starting point for the whole app after the 3D intro, and skin it as SevaSetu:
- Our name, our logo (`/logo-dark.png` on light backgrounds), our own copy.
- White, off-white and grey surfaces stay neutral.
- Every place where Upwork uses **solid green** (buttons, checks, selected states, links) or **solid black** (banners, promo panels) uses the AI Kaushal neon gradient instead, via the tokens in `src/styles/light.css`. Use it sparingly: buttons, selected states, one banner. It is not a background for everything.
- Add a little motion: card hover lift, step transitions with a short slide or fade, and a progress bar that animates. Respect `prefers-reduced-motion`.

Do **not** copy Upwork's logo, wordmark, illustrations, photos, testimonials or text word for word. Copy the **layout and flow**, and write our own words. Use no stock photos of real people: use initials avatars and simple SVG illustrations.

There is **no money in SevaSetu**. Replace anything about rates, fees, "Connects", subscriptions or payments with volunteer concepts (availability, hours, verified service hours, certificates). No upsell screens.

## Reference screenshots (Upwork, for layout only)
These are in `C:\Users\shubh\Projects\upwork-ref\` and are **not in git**, because they contain the user's personal details. Never copy them into the repo, and never reproduce any name, phone number, address, date of birth or photo from them.

| File | Upwork screen | SevaSetu screen |
|---|---|---|
| ref_10 | Role picker: "I'm hiring" / "I'm a freelancer" | `/signup`: "I'm an organisation" / "I'm a volunteer" |
| ref_11 | Freelancer sign-up form | `/signup/volunteer` |
| ref_12 | Client sign-up form | `/signup/organisation` |
| ref_13 | Log-in card | `/login` |
| ref_14 | Profile 1/10: import or fill manually | `/create-profile/start` |
| ref_15 | 2/10: category plus up to 3 specialties | `/create-profile/causes`: 1 cause plus up to 3 activities |
| ref_16 | 3/10: skills chips | `/create-profile/skills` |
| ref_17 | 4/10: professional title | `/create-profile/headline` |
| ref_18–20 | 5/10: work experience, add modal, card | `/create-profile/experience`: past volunteering (skippable) |
| ref_21–23 | 6/10: education, add modal, card | `/create-profile/education` (skippable) |
| ref_24 | 7/10: languages | `/create-profile/languages` (Hindi and English first) |
| ref_25 | 8/10: bio, 100+ characters, with an example profile card | `/create-profile/bio` |
| ref_26–27 | 9/10: hourly rate, fee, take-home | `/create-profile/availability`: days, time slots, hours per week, travel km, online or on-site. **No money.** |
| ref_28–29 | 10/10: photo, date of birth, address, phone | `/create-profile/location`: optional photo (local only, initials by default), age (guardian consent under 18), district (UP list), locality, optional phone. Never ask for an Aadhaar number. |
| ref_30–31 | Preview profile with edit pencils, then Submit | `/create-profile/review` |
| ref_32 | Finish: paid Connects upsell | **Replace** with "Your profile is live": top 3 matches and a "Go to your home" button. No upsell. |
| ref_33 | Find-work home: icon rail, banners, carousel, search, tabs, profile card with completion % | Volunteer home |

## Two build tracks (parallel, separate worktrees)
**Track A, onboarding** (branch `ui-onboard`): public header and footer for the auth pages; `/signup`, `/signup/volunteer`, `/signup/organisation`, `/login` (any email and password works in the demo, and a "Try a demo account" section keeps the four seeded accounts and the `?next=` behaviour); the volunteer profile wizard above; and a short organisation setup wizard (`/org/setup`: organisation details, causes, district, contact person, review). Owns `src/onboarding/*`, and **additive optional fields** in `src/community/types.ts` (Volunteer: headline, bio, experience[], education[], photo; Organisation: about, website, contactName). Do not bump the store version.

**Track B, signed-in app** (branch `ui-shell`): an app shell with a left icon rail, like ref_33: logo mark, avatar, Search, Home, Messages (notices), Opportunities, My commitments (shifts), Certificates, Saathi (opens the existing agent pane), and at the bottom notifications and help. Volunteer home like ref_33: notice banners (for example "Add your college ID to get the Verified badge"), a 3-slide carousel on `--sv-ink-panel`, search, tabs (Best matches / Most recent / Saved / Invites), project cards with the match score, and a right column with the profile card, completion %, verification, hours and certificates. Organisation home styled like Upwork's client dashboard: a "Post a project" CTA, your postings with applicant counts, applicants with match scores, invite and accept, and the team. **Re-skin** the existing pages (Marketplace, ProjectDetail, OrgPost, OrgTeam, ProjectDashboard, ShiftCheckIn, VerifyCertificate, CommunityHelp, VolunteerMatch) inside the light shell, keeping their logic, the agents and the tests. Owns `src/app-shell/*`, the `Shell` in `App.tsx`, and the community page markup and CSS.

`/` stays the 3D intro (a separate branch is improving it). Its CTAs go to `/signup`. `/start` redirects to `/signup`.

## Rules for both tracks
- Light theme only inside `.sv-light` (see `src/styles/light.css`; import it once in `main.tsx`). Do not break the dark 3D intro.
- Keep `npm test` (vitest) and `npx tsc -b` green. Update Playwright specs whose text or paths changed, and add specs for the new flow. Run axe on the new pages: no serious or critical violations.
- 1440x900 and 375x812 must both look finished. Body text 16 px or more; tap targets 44 px or more.
- Commit in small increments with clear messages. **No push, no deploy.**
- Do not touch `api/`, `llm-gate`, `.env*`, or any secrets.
- Use your assigned dev port only (`npx vite --host 127.0.0.1 --port <port> --strictPort`). Ports 8010, 5173, 5180, 5182 and 5183 are in use by others.
- Take screenshots of every new screen at both sizes into `docs/upwork-ui/shots/<track>/` and look at them before you report.

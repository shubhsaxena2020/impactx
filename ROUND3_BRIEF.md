# SevaSetu round 3: volunteering for community projects (Uttar Pradesh first)

Round 2 (SEVASETU_BRIEF.md) is done and deployed. The team's verdict: the flow still feels like a **courses / tutoring marketplace** (book a guide, video session, learning journal). Our use case is UC16 **"AI Youth Volunteer and Community Project Matcher"** for the AI Kaushal hackathon (an Uttar Pradesh programme). Pivot the product to **youth volunteering for community projects**, with most projects drawn from real kinds of Uttar Pradesh problems (small, local, doable projects), plus a few from elsewhere in India. Keep the AI Kaushal look, the logo, the agent infrastructure (`api/agent.ts`, tools, activity panel, offline fallback) and quality bar from round 2.

Hard deadline: the demo video is recorded from this build in about 75 minutes. Work in priority order (bottom of this file), commit after each working increment, keep the build green at every commit.

## The product
Three kinds of people:
1. **Organisations** (NGOs, school/college NSS units, resident welfare associations, village youth clubs, community health groups) **post community projects**.
2. **Youth volunteers** (16 to 29) sign up, get verified, and are matched to projects; they build a **verified record of service hours**.
3. **Community members** can **"Ask for help"** with a small personal need (e.g. "help my mother apply for her pension online", "my son needs help with class 10 maths before boards"). This becomes a micro-project matched to a nearby verified volunteer. Secondary path; keep it small.

A project has: title, cause (education, digital literacy, health, environment, disaster relief, women and children, elderly care, animal welfare, civic), organisation, district + locality, on-site / online, dates and shifts, **roles** (name, count, skills, languages, minimum age, notes), expected hours, safety needs (first-aider, women volunteers for a women-only session, guardian consent for under-18s), and status (draft, recruiting, staffed, in progress, completed).

A volunteer has: name, age (under-18 flag), district + how far they can travel, languages (Hindi, English, Awadhi, Bhojpuri, Urdu, Braj...), skills, causes, availability, verification (ID shown masked, college ID), service record (hours confirmed by organisations, certificates, projects).

Remove the course feel: no "learning journal", no "book a session", no video-call room. Replace the session room with **shift check-in** (organiser marks attendance, or volunteer scans the project's QR at the site in the demo), then **hours confirmed** and a **certificate of service** (hours, project, organisation, QR verify page; keep the existing verify route idea).

## Seed data (synthetic, realistic, ~30 projects, ~60 volunteers, ~10 organisations)
Mostly Uttar Pradesh districts, small and concrete. Use ideas like these (rephrase, vary dates and sizes; organisations are fictional):
- Foundational reading camp for class 1 to 3 children, Bahraich (Hindi/Awadhi).
- Digital literacy for a women's self-help group: UPI, online safety, Barabanki.
- Cyber-fraud awareness for senior citizens, Lucknow.
- Weekend ghat clean-up, Varanasi.
- Help desk and lost-and-found volunteers at the Magh Mela, Prayagraj.
- Flood-relief kit packing and distribution, Gorakhpur and Bahraich.
- Heatwave water and ORS stall, Kanpur.
- Nutrition and anaemia awareness camp with local health workers, Shravasti.
- Tree plantation drive with sapling care tracking, Agra.
- Clean-air and stubble-burning awareness in schools, Meerut / Ghaziabad.
- Board-exam doubt-solving for class 10 maths and science (online), Sitapur.
- Spoken English club for girls in a government school, Ayodhya.
- Blood donation camp coordination, Lucknow.
- First-time voter registration help desk, Jhansi.
- Village school library setup, Hardoi.
- Scratch / Python coding club for children, Noida.
- Menstrual hygiene awareness session (women volunteers), Bareilly.
- Helping elderly people apply for pension and health cards online, Aligarh.
- Drinking-water testing awareness with simple kits, Banda (Bundelkhand).
- Sign-language basics day at a school for deaf children, Lucknow.
- Animal shelter care day, Mathura.
- A few outside UP: Yamuna clean-up (Delhi), online tutoring (Patna), coding mentors (Bengaluru, online).
Volunteers: mostly UP students (Lucknow, Kanpur, Prayagraj, Varanasi, Gorakhpur, Agra, Meerut, Noida, Bareilly, Jhansi...), mixed skills (teaching, first aid, design, video, coding, counselling, logistics, Hindi/English/Awadhi/Bhojpuri), a few under 18. Keep the existing demo accounts idea: Volunteer (verified), New volunteer, Organisation admin, Community member.

## Agents (make them more capable than round 2)
All through `/api/agent` with deterministic tools; the LLM never invents projects, people, scores or hours. Improvements over round 2 that apply to every agent:
- **Multi-turn memory**: send the conversation and the current draft/state with each request, so follow-ups work ("anything closer to Aminabad this Sunday?", "swap Ravi for someone who speaks Bhojpuri").
- **Plan, act, check**: the agent states a one-line plan, calls tools, checks the result against the request (e.g. dates, distance, age rules) and fixes it before answering. Show this in the activity panel.
- **One clarifying question at a time**, only when a required field is truly missing; otherwise act with sensible defaults and say which defaults it used.
- Understands Hindi and Hinglish input; replies in the language the user wrote in (UI stays English).
- **Safety rules as tools/checks**, not prompts only: under-18 volunteers only on projects marked youth-safe and with guardian consent; women-only roles only when the organiser marked them; never reveal phone numbers or full IDs; help requests that involve money handling or home visits get a safety note and are kept to public places or online.
- Every recommendation cites the tool data it came from (score breakdown, distance, matching skills, overlapping shifts).

The agents:
1. **Match agent (volunteer)** "Find my project": the volunteer describes themselves and their time in plain words; the agent builds/updates the profile, searches projects (district + travel distance, cause, skills, languages, dates, age rules), scores them with the engine (show the score /100 and breakdown), returns the top 3 with reasons, and handles follow-ups. The volunteer applies; the organisation confirms.
2. **Project agent (organisation)**: the organiser pastes a rough description in plain words (e.g. "We want to run a 2-day digital literacy camp for 40 women of an SHG in Barabanki next month, Hindi, need some people who know UPI and one first-aider"). The agent drafts the project: roles, counts, skills, languages, shifts, safety needs, each with confidence high/medium/low, plus a **"Needs your decision"** box for anything unclear ("AI draft, you confirm").
3. **Team agent (organisation)**: for a published project, finds volunteers, builds a **balanced team per role and shift** (experienced with new volunteers, shared languages, travel distance, availability), explains each pick in one line, flags gaps (uncovered shift, no first-aider, under-18 consent missing), and supports re-planning on instructions ("we need one more Awadhi speaker"). Organiser confirms; invites go out (simulated notifications); volunteers accept or decline.
4. **Help agent (community member)**: turns a free-text need into a small safe task (what, where, when, online or in person, safety note), and suggests a verified volunteer nearby. Member confirms.
5. **Impact agent (organisation)**: after the project, turns attendance and the organiser's short notes into an impact summary (people reached, volunteer hours, what went well, next time), confirms hours, and issues certificates of service. Exportable CSV.
Onboarding (volunteer pastes an intro, the agent drafts the profile) stays from round 2, reworded for volunteering.

## Screens
- Landing (AI Kaushal look): three big entries: **Find a project** (volunteer), **Post a project** (organisation), **Ask for help** (community member). A "Projects near you" strip of UP projects; impact counters (from seed data).
- Projects marketplace: filters (district, cause, date, online/on-site, skills), project cards with roles still open; project detail page with roles, shifts, organisation, safety notes, Apply.
- Volunteer: onboarding (agent), "Find my project" (agent), dashboard: invites, upcoming shifts, confirmed hours, certificates, badges.
- Organisation: post a project (project agent), team building (team agent), project dashboard (staffing status per role/shift, attendance check-in, impact agent, CSV), all projects.
- Community member: ask for help (help agent), request status.
- Certificate of service + public verify page.
Use the existing UI components and the activity panel; keep motion via Motion/Magic UI; keep the 3D hero (it can become a UP-wide network of projects).

## Rules (same as round 2)
- Dev port 5180 only; never touch port 5173. No deploy, no push, no remote changes. Never print or write `NINEROUTER_API_KEY`.
- Update unit tests and Playwright (mock `/api/agent` with fixtures); keep axe, 375 px and no-external-request checks; do one live 9Router check per agent and record it in docs/VERIFICATION.md.
- Update README, docs/BACKEND-CONTRACT.md and docs/DEMO-SCRIPT.md (a 2.5-minute demo path: organisation posts a project with the project agent, team agent staffs it, a volunteer finds a project with the match agent, check-in, impact agent, certificate verify).

## Priority order
1. Data model + UP seed data + navigation, landing and copy pivot (no course wording left anywhere).
2. Project agent + team agent (organisation path) end to end.
3. Match agent for volunteers + projects marketplace + apply/accept.
4. Check-in, hours, impact agent, certificate of service and verify.
5. Help agent (community member).
6. Tests and docs polish.
Final message: what is done, how it was verified, anything unfinished.

# ImpactX: build brief (UI/UX only, mock backend)

You are building the complete, working frontend of **ImpactX**, a web app that matches people who want to
learn with people who want to guide them. Work in this folder (`C:\Users\shubh\Projects\impactx`, an empty
git repo). Build everything; do not stop at a skeleton. Commit as you go (small commits, clear messages).

## 1. The idea, in plain words

Two kinds of users.

**Guides** (mentors, teachers, seniors, professionals) want to help others learn.
1. A guide signs up and **fills in the formalities**: who they are, what they know, languages, when they are
   free, free or paid (and the rate), plus proof (ID and a credential/certificate upload).
2. They are reviewed (mock: auto-verified after a few seconds) and **listed in the marketplace**.
3. They wait. When a learner wants them, they **get notified of the call** (a ringing incoming-request
   panel + notification), accept or decline, and run the session.

**Learners** come in two kinds.
- **An individual**: says what they want to learn (goal, level, language, budget, time). The **AI engine
  matches them to the best guide**, showing a score, a one-line reason and a breakdown. They request /
  call the guide, have the session, and **get results** (session summary, progress, a certificate with a QR,
  a rating to give).
- **An organization** (a college, NGO, company): brings **many people at once** (add members or paste a
  list). The **AI engine matches suitable guides**, then **creates balanced groups** of their people, each
  group with a guide. The organization **gets results** per group (sessions, progress, outcomes,
  certificates).

The AI engine has two jobs: **matchmaker** (learner to guide) and **group maker** (crowd to balanced groups).

## 2. Hard rules

- **No real backend, no external services, no API keys.** Everything runs in the browser. Build a mock
  backend in `src/api/` that is shaped like a real REST API: async functions with simulated latency
  (200-900 ms), typed request/response objects, state persisted to `localStorage`, seeded with realistic
  demo data (about 40 guides across many subjects, Indian names and cities, mixed free/paid in Rs, several
  languages including Hindi and English; 3 demo organizations; 30 members in one demo org). Add a
  "Reset demo data" action in settings.
- The UI must only talk to `src/api/` (never read localStorage directly from components), so the real
  backend can replace it later.
- Write `docs/BACKEND-CONTRACT.md`: every endpoint the real backend will need (method, path, request,
  response, errors), derived from what `src/api/` implements. This is a key deliverable: it tells us what to
  build around the UI.
- **Do not hand-write animations or motion.** No custom CSS keyframes, no hand-rolled animation logic.
  Take components from libraries (search their docs/registries and pick the right component):
  - **Magic UI** (https://magicui.design) via the shadcn CLI, e.g. `npx shadcn@latest add @magicui/globe`,
    `@magicui/bento-grid`, `@magicui/number-ticker`, `@magicui/marquee`, `@magicui/animated-beam`,
    `@magicui/orbiting-circles`, `@magicui/shimmer-button`, `@magicui/border-beam`, `@magicui/magic-card`,
    `@magicui/blur-fade`, `@magicui/text-animate`, `@magicui/animated-list`, `@magicui/confetti`,
    `@magicui/dock`, `@magicui/particles` and others that fit. Animated Beam is ideal for "learner to AI
    engine to guide"; Animated List for incoming notifications; Confetti for a finished session.
  - **Motion** (`motion`, import from `motion/react`) for page transitions, layout animations (e.g. people
    moving into groups with `layout` / `AnimatePresence`), using its built-in APIs only.
  - **3D**: `three` + `@react-three/fiber` + `@react-three/drei` for a real 3D hero scene (for example
    learner nodes and guide nodes connected through a central AI core, gently rotating, reacting to the
    pointer) and at least one more 3D moment (e.g. the matching screen). Use drei helpers (Float,
    MeshDistortMaterial, Sparkles, Stars, Environment, etc.) rather than custom shaders. Lazy-load the 3D
    so the first paint stays fast.
  - Other component libraries are allowed if they install from a registry (e.g. Aceternity UI, shadcn/ui
    base components, sonner for toasts, lucide-react icons).
  - Respect `prefers-reduced-motion` (reduce or skip heavy motion and 3D).
- shadcn CLI must run **non-interactively** (use `-y` / `--defaults` / pre-written `components.json`); this
  is Windows + Git Bash, so never wait on a prompt.
- English only. No government logos or branding.

## 3. Stack

Vite + React + TypeScript (strict) + Tailwind CSS v4 + shadcn/ui + Magic UI + Motion + React Three Fiber/drei
+ react-router + a small state store (zustand or React context). `npm` as the package manager. It must
build with `npm run build` with zero TypeScript errors, and deploy to Vercel as a static SPA: add
`vercel.json` with a rewrite of all routes to `/index.html`.

## 4. Screens (all must work end to end with the mock API)

Public
- `/` Landing: 3D hero, headline + two CTAs ("I want to learn", "I want to guide"); how it works for the
  three paths (guide / individual / organization) with Animated Beam; live-looking stats (Number Ticker);
  subjects marquee; Bento grid of features (AI match, AI groups, verified guides, results and certificates,
  calls and notifications); testimonials; FAQ; footer.
- `/login`: no real auth. Choose a demo account: Guide (verified), New guide (not yet onboarded), Learner,
  Organization admin. Also "Sign up" that creates a new local account and routes into the right onboarding.
- `/guides` marketplace: search, filters (subject, language, free/paid, price range, rating, availability,
  online/in-person, city), sort; guide cards. `/guides/:id` guide profile: bio, subjects, verified badge,
  ratings and reviews, availability slots, "Request a session" / "Call now".

Guide
- `/guide/onboarding`: multi-step "formalities" form with progress: profile, expertise (subjects + level
  taught), languages, availability (weekly slots picker), pricing (free / paid with rate), verification
  (ID + credential upload, mock; show only a masked ID number), review & submit. Then "Under review" ->
  verified (mock timer) with confetti.
- `/guide/listing`: "Register in the market": preview of how the card looks in the marketplace, publish /
  pause toggle, edit.
- `/guide/dashboard`: incoming requests (Animated List), a ringing incoming-call panel the guide can
  accept or decline (simulate a new incoming request every ~30-60 s while on the dashboard, plus a
  "Simulate a call" button), upcoming sessions, past sessions, earnings, rating, notifications.
- `/session/:id`: mock call room (video tiles with placeholder avatars, mute/camera/end controls, shared
  notes, timer). Ending the session leads the guide to write a short summary and the learner to results.

Individual learner
- `/learn/start`: goal intake (what to learn, current level, why, language, budget, preferred times,
  online/in-person, city).
- `/learn/match`: the AI engine "thinking" moment (3D or Magic UI motion), then ranked guide matches, each
  with a score out of 100, a one-line reason, and a breakdown (subject fit, level fit, availability,
  language, budget). Compare up to 3. Request / call a guide -> waiting -> accepted -> session.
- `/learn/results` and `/results/:sessionId`: session summary, what was covered, next steps, progress over
  sessions, a certificate card with a QR code (QR can encode a mock verify URL `/verify/:id`), rate the guide.
- `/verify/:id`: public page that shows the certificate is valid (mock check).

Organization
- `/org/start`: organization details (name, type: college / NGO / company / other, city), learning goal.
- `/org/people`: add members one by one or paste a list (name, email, level, interests, availability);
  table with edit/remove; the demo org comes pre-filled with 30 people.
- `/org/match`: AI guide matching for the org's goal (same match UI, pick several guides).
- `/org/groups`: AI group maker: choose group size or number of groups, press "Create groups", and watch
  people animate from the pool into balanced groups (Motion layout animations), each group assigned a
  guide, with a "why this split" explanation (mixed levels, shared availability, interests). Allow moving a
  person between groups by drag or a menu, and re-run.
- `/org/dashboard` (results): per-group progress, upcoming and completed sessions, attendance, outcomes,
  certificates issued; export button (mock CSV download is fine).

Shared
- App shell for signed-in users: sidebar or Magic UI Dock navigation by role, notification bell with a
  notification center, profile/settings (reset demo data, switch demo account, theme light/dark).
- Empty states, loading skeletons, error states, a 404 page. Fully responsive (mobile first, works at 375 px).

## 5. The mock AI engine (TypeScript, deterministic)

- **Match**: score 0-100 = subject fit 40 + level fit 20 + availability overlap 20 + language and budget 20.
  Return the breakdown and a reason line built from the strongest parts ("Teaches Python to beginners, free
  on weekends, speaks Hindi"). Same input -> same output.
- **Groups**: split N people into K groups balancing level (mix of levels), shared availability, and
  interests; assign each group the best-matched available guide; return a short explanation per group.
- Show these explanations in the UI; the AI should always say why.

## 6. Design direction

Modern, premium, motion-rich but readable. Pick one strong visual identity (not a generic purple gradient
template): a dark default theme with one confident accent color, a clean light theme too, generous spacing, a
good variable font (e.g. via `@fontsource-variable/*`). Accessible contrast (WCAG AA), visible focus states,
keyboard usable, semantic HTML, alt text.

## 7. Done means

1. `npm install` and `npm run build` succeed with no errors; `npm run dev` serves the app.
2. Every route above renders and every flow works with the mock API, including: new guide onboarding ->
   verified -> listed; learner intake -> match -> request -> guide accepts -> session -> results ->
   certificate -> verify page; org people -> match -> groups -> dashboard.
3. `docs/BACKEND-CONTRACT.md` and a short `README.md` (what it is, how to run, demo accounts, route list).
4. All work committed to git on `main`. Do not deploy; do not push; do not create any remote.

At the end, print a short report: what was built, the libraries/components used, anything not finished, and
known issues.

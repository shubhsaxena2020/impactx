# Round 3 implementation plan

Goal: a local, reviewable UP-first volunteering demo, with deterministic safety and hours.

Architecture: reuse the React shell, visual components and `/api/agent` transport. Replace the old domain with projects, volunteers, assignments and service certificates. Browser storage is a demo database; all notifications and identity checks are explicitly simulated. Server tools and offline tools share the same engine.

1. Data, seed, navigation, landing: 30 projects, 60 volunteers, 10 fictional organisations; verify counts, build and mobile routes; commit.
2. Project and team agents: editable draft, confidence and decisions, role/shift staffing, invite confirmation; verify tool tests and build; commit.
3. Volunteer matching: engine evidence, marketplace filters, applications and accept/decline; verify safety and matching tests and build; commit.
4. Check-in and impact: attendance-derived hours, idempotent certificates, public verification and CSV; verify lifecycle tests and build; commit.
5. Community help: safe task draft, nearby verified volunteer, confirmation and status; verify safety tests and build; commit.
6. Verification and docs: mocked agent Playwright journeys, axe, 375px, no external requests, one live call per agent, README, backend contract and timed demo; commit.

No deployment, push, remote changes, sibling-folder access, or secret output. Port 5180 only.

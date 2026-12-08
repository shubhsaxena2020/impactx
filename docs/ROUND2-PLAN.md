# SevaSetu round 2

The supplied SEVASETU_BRIEF.md is the approved scope. Execute inline, autonomously, without deployment or push. Preserve the pre-existing .gitignore change. Use only port 5180. Never persist or log provider credentials.

## Design

Use the supplied AI Kaushal screenshots: black #000, navy #0D1526, white #FFF, secondary #C4C6CF, pink #FC034D, purple #B426FF, blue #1576FC. Self-host Poppins 400–800 for display, body and utility text. Large uppercase gradient headings, white readable body text, navy gradient-bordered cards, pill tabs, connected numbered steps. A centred hero with flowing SVG curves and a pink/purple/blue 3D constellation is the signature. Motion and existing Magic UI components provide animation; respect reduced motion. Dark theme only.

## Architecture

Keep the local REST-shaped API and existing journeys. Add shared pure agent tools using the existing engine and seed, a validated server-only /api/agent handler, and a Vite middleware importing that same handler. The model extracts intent and selects tools; structured scores, guide identities and group membership are only returned from tool execution. Display concise public action summaries, never private chain of thought. One reusable chat and activity panel handles all three agents. Browser fallback uses the same deterministic tools and is clearly labelled offline. Drafts require explicit user confirmation before persistence.

## Working increments and verification

1. Rename UI, storage, certificates, package, metadata and CSV; replace theme/fonts/hero; remove light mode. Verify build and existing unit tests, commit.
2. Add request validation, pure tools, provider selection, bounded generation, rate limit, Vite integration, and offline adapter. Write failing tests first for limits and tool invariants; run tests and build, commit.
3. Connect learner chat to ranked cards and saved intake, cohort chat to editable draft groups and explicit confirmation, guide CV to editable formalities and incoming-call brief. Verify all legacy journeys, commit.
4. Add mocked agent Playwright flows, offline and clarification cases, mobile/axe checks; run one real 9Router call per agent. Record evidence in VERIFICATION.md, update README and backend contract, run full build/unit/e2e suites and review diff, commit.

## Assumptions

- Local accounts, identity review, sessions and certificates remain simulated; only the agent endpoint calls an external model.
- Cohort text may describe existing members or provide rows. Unparseable rows are retained for human review; no fabricated names/emails. Unknown age requests consent review rather than an invented age.
- AI drafts never supply identity document numbers or verification status. Optional designer logo is loaded from /logo.png when present; wordmark always works.
- Use existing seeded guides on the server and include a bounded public catalogue snapshot for newly published local demo guides. No secret or verification document data crosses this boundary.

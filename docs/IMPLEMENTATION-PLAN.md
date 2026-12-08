# SevaSetu implementation and verification plan

The supplied BRIEF.md is the approved product specification. Execution is autonomous, in this repository, on main; no deployment, remote, or push.

Design: graphite #101410, raised forest #1b231b, lime #d4f77d, paper #f5f7ef, muted sage #a9b4a7. Space Grotesk display and Manrope body, locally bundled variable fonts. The signature is a constellation of people connected through an AI core, repeated as an explained matching diagram. Light mode uses paper surfaces and dark green text. All motion uses installed library components or built-in Motion/drei APIs.

1. Establish Vite, strict TypeScript, Tailwind v4, registry components, local assets. Verify npm installation and registry provenance.
2. Build typed src/api models, seed data, persistence, deterministic scoring and balanced grouping. Test invariants, request state transitions, certificate issuance and role ownership.
3. Build shared shell, marketplace, public landing and account switching. Verify navigation, filters, theme, keyboard focus and mobile layout.
4. Build guide onboarding, verification, publish and dashboard; learner intake, comparisons, request, call room, summary, results, rating and certificate verification. Test connected journeys in a real browser, including switching roles to accept a request.
5. Build organization details, member CRUD/import, matching, group creation/moves, sessions, attendance and CSV export. Verify all members occur exactly once and data survives reload.
6. Document each API method/path/body/response/error and route; run production build, unit tests and browser journeys. Inspect desktop/mobile screenshots and console errors; commit fixes and final documentation.

Implementation boundaries: API alone owns localStorage; UI holds transient state in context. Mock delays are 200–900 ms; review and incoming-call simulations are domain timers, not hand-written animations. Uploads retain only filenames and masked identifiers. No runtime external services. Public certificates explicitly describe demo verification.

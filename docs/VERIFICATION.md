# ImpactX completion checks

Verified locally on Windows with Chromium on 8 December 2026.

## Brief completion criteria

| Criterion                      | Evidence                                                                                                                                                                                                                |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Install, build, serve          | `npm install` succeeds (249 packages audited, zero reported vulnerabilities); `npm run build` passes strict TypeScript and Vite; `npm run dev -- --port 5173 --strictPort` serves HTTP 200 at `http://127.0.0.1:5173/`. |
| All routes and connected flows | Nine Playwright tests pass in a single sequential run. The route sweep covers every specified path, including seeded session/result/certificate URLs and 404 recovery.                                                  |
| Backend handoff and README     | `docs/BACKEND-CONTRACT.md` maps every API operation to its HTTP method/path, request, response, errors and state rules. `README.md` covers startup, demo roles, journeys and the route list.                            |
| Local git only                 | Work committed on `main`. No remote configured, no push, and no deployment.                                                                                                                                             |

## Automated checks

- `npm run format:check`: passes.
- `npm test`: 13 passing tests across matching, grouping, API lifecycle, persistence, authorization, masked identifiers, CSV parsing, atomic duplicate rejection and disabled-storage errors.
- `npm run test:e2e`: 9 passing Chromium tests (single worker, approximately 3.8 minutes).
- The organization test was additionally rerun after adding a group-animation completion and reload check: passes; all 31 test members remain present across seven groups after reload.
- `npm run build`: passes with no TypeScript errors. Three.js scene is a separate lazy-loaded chunk (approximately 961 kB, 255 kB gzip).
- `git diff --check`: passes.

The browser suite verifies:

1. Signup for each role, persistence on reload, reset restoring the four original accounts and 40 published guides.
2. Guide incoming-request simulation, decline, a second request, and notification center.
3. Marketplace search/profile navigation, theme persistence, mobile navigation, 404 recovery and page errors.
4. All seven new-guide form steps, sample uploads, masked ID review, automatic verification, publish, pause, and reload.
5. Learner intake, deterministic ranked matches, comparison, request, exact guide-account handoff, acceptance, room controls, saved notes, summary, progress, QR certificate, learner rating and public verification.
6. Organization details, 30 seed members, CSV import, edit/remove, selection of three guides, balanced groups, membership moves, scheduled session, attendance, completion, attendee certificates, CSV download and reload.
7. Reduced motion disables 3D; an invalid certificate has a useful public error state.
8. Every public, role-specific and shared route at 375 px: no document-level horizontal overflow, page exceptions or external HTTP(S) runtime requests.
9. Automated WCAG A/AA checks on public pages and learner pages, including matching and results, with learner checks in both themes. These automated checks supplement visible focus states and semantic controls; they are not a manual accessibility certification.

## Visual inspection

Inspected the saved full-page previews:

- `screenshots/landing-desktop.png`
- `screenshots/landing-mobile.png`
- `screenshots/session-results.png`
- `screenshots/organization-groups.png`
- `screenshots/organization-mobile.png`

The group preview waits for the pool-to-group motion to finish and reloads persisted groups before capture. All animations are provided by registry components or built-in Motion/drei APIs. Marquee CSS keyframes came from its registry installation.

## Remaining scope and limitations

No requested feature is unfinished. The intentionally simulated operations are account login, identity/credential review, incoming requests, media tiles, paid-session earnings and organization completion. No device media, actual payment, email, external AI, external font service or real verification provider is used. File contents are not retained; only filenames and the ID suffix are saved.

Data and certificate verification are local to the current browser. Scheduling validates a weekly slot but uses relative mock dates, not real calendar reservations. The 3D scene has a relatively large lazy bundle; reduced-motion and unsupported-WebGL fallbacks keep the working application available. Real production authentication, multi-device persistence, conferencing and document uploads belong to the future backend described in the contract.

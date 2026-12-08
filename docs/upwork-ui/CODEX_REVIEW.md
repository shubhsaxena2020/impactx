# SevaSetu UI review

Reviewed 9 December 2026 on `ui-codex`, after merging `upwork-ui`. Scope: onboarding, the signed-in shell, and community pages. The 3D intro and agent pipeline are excluded. No push or deployment.

## Evidence and approach

Inspected all 63 existing PNGs in `shots/codex-before/`, including desktop and mobile onboarding, modal states, and the available desktop shell captures. The interrupted run did **not** finish the shell/mobile/state sweep; those missing states need live inspection. JSON audits accompany 62 of the original captures. Eleven contain serious text-contrast violations and one contains serious hidden-focus violations. None of these original audits reports document overflow.

Retain the Upwork-derived role picker, forms, numbered wizard, icon rail, project feed and organisation dashboard. Keep Poppins, white surfaces, purple links, and the existing gradient tokens. Improve hierarchy and consistency without adding product features or changing the store or agent contracts.

## Ranked findings

| Rank | Screen / evidence | Issue and consequence | Fix / verification |
| --- | --- | --- | --- |
| 1 — High | Account-created/profile-submitted toasts, e.g. `10-wizard-1-start-375`, `23-finish-1440` | Green success text measures 4.25:1 against its pale background, below AA for small text. Toasts also cover form content during the mobile demo. | Scope a darker success colour and readable toast type to the light app. Place mobile notifications above the bottom navigation. Audit active toast states, not just settled pages. |
| 2 — High | `volunteer-menu-or-saathi-desktop` | Account menu opens with focusable background content under `aria-hidden`. This fails axe and makes modal semantics unreliable. Sheets need the same keyboard/background check. | Use nonmodal semantics for the ordinary account dropdown; make the shell background inert while a modal sheet is open. Check Escape, focus restoration and axe with overlays open. |
| 3 — High | `14-wizard-5-experience-modal-375` | Save/Cancel fall below the visible dialog viewport. A new volunteer must discover that the whole dialog scrolls. | Keep a fixed-height dialog layout with a scrolling form body and persistent header/actions. Verify at 375×812, including validation and keyboard use. |
| 4 — High | Marketplace search, confirmed during implementation inspection | Query splitting uses `/s+/` instead of whitespace. A query combining a place and skill produces an empty result even when both occur in a project. This makes discovery feel broken. | Split on whitespace, as the home feed already does. Add a cross-field search regression and a helpful empty state. |
| 5 — Medium | Marketplace, matching, onboarding, project detail | Legacy cards/forms retain cramped text, inconsistent gaps and small metadata. Marketplace rows are harder to scan than the new home feed. | Harmonise legacy card rhythm, body copy and controls with the shell; use neutral secondary buttons so gradients identify the main action. Verify both viewport widths and agent result/error states. |
| 6 — Medium | Mobile cause step, bio step, role picker | Nine cause cards plus a large generic tip create a long page; the bio example pushes Next far down. The role-card subtitle floats below the illustration instead of aligning cleanly with its title. | Use compact mobile tips and a proper two-column role-card grid; retain cause descriptions and the useful bio example. Keep 44px controls and 16px body copy. |
| 7 — Medium | Login / first 30 seconds | The demo accounts sit after the credentials card, below the first phone viewport. A judge can mistake the page for an ordinary login gate. Role picker copy does not immediately explain the volunteering marketplace. | Add a direct demo-account jump link and a short volunteering explanation. Preserve seeded account names and the existing `next` behaviour. |
| 8 — Medium | Onboarding footer | “Nothing you enter leaves this browser” is no longer a defensible description after the agent pipeline merge. It can mislead someone using Saathi. | Say the demo saves profiles locally and that messages sent to Saathi are processed by the AI service. Change copy only; do not modify the pipeline. |
| 9 — Medium | `23-finish-375`, `33-org-4-review-375` and other transition captures | Several screenshots show faded or missing content mid-animation. Motion's inline opacity transitions still run with reduced motion. Evidence can conceal layout issues. | Keep the existing app-level `MotionConfig reducedMotion="user"`, use reduced motion consistently for capture and wait beyond the staggered fade duration. Preserve short transitions for other users. |
| 10 — Lower | Certificates, commitments, no postings, search/invites | Existing empty states mostly explain the next step well. Verify missing-record, offline-agent, loading and populated certificate states; the original run stopped before covering them. | Extend the evidence sweep to these states, assert no overflow and no serious/critical axe findings. Keep actual service errors and form fallbacks visible. |

## Flow assessment

The two roles, profile preview, organisation postings and applicant actions follow the requested reference structure. Availability replacing hourly rates, optional experience/education, initials instead of stock portraits, and service certificates are appropriate volunteering adaptations. There is no reason to add Upwork's upsell, billing or professional-rate concepts. Ten steps are long for a live demo; preserve the requested flow and its skip actions, and make the existing seeded accounts easier to discover.

Use plain action labels and specific empty states. Reserve the full gradient for primary actions, selected/progress accents and the single dark home banner; secondary actions should have quiet neutral borders. Desktop content should align to the existing grid, with a consistent heading/body/metadata hierarchy. AA automated checks are a floor; screenshots, focus checks and real form completion are required alongside them.

## Verification record

Resumed from `a6db464`; each finding is verified and committed separately. Port 5186 only.

- **1 — Toasts:** corrected the WIP selector to Sonner's actual `data-sonner-theme` attribute and increased selector specificity for 16px text. Active onboarding and shell success toasts pass axe at 1440×900 and 375×812; mobile shell toasts clear the bottom navigation. Four `success-toast-*` after captures opened and checked. Targeted Playwright: 2 passed. Initial regressions reproduced the ineffective WIP colour override before correction.
- **2 — Overlay focus:** retained the WIP nonmodal account menu and inert sheet background. Reproduced and fixed lost focus after Escape: sheets now remember and restore their actual opener instead of relying on a missing Radix trigger. Desktop/mobile regressions check menu Escape, sheet Tab containment, background inertness, focus restoration and axe. Four `account-menu-*` / `modal-focus-*` captures opened and checked; 2 targeted tests passed; `npx tsc -b` passed.
- **3 — Wizard dialogs:** verified the WIP scrolling body/persistent header and actions, including validation growth and focusing the last textarea. Fixed native-dialog focus restoration across StrictMode effect replay and unmount. Mobile experience and education Save/Cancel remain within 812px; Escape/Cancel return focus to their openers. Three dialog after captures opened and checked; 1 targeted Playwright test passed with axe checks.

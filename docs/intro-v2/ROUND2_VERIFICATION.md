# Intro v2 round 2 — verification

Scope: `INTRO_V2_ROUND2.md`, based on `b78a4eb` and the supplied `ocean-span-v2.reference.html`. Local work only, on port **5182**. No push, deployment or remote change.

## Changes by section

| Section           | Result                                                                                                                                                                                                                                                                                                                                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Hero              | Updated red suspension bridge, the team's water and dusk sky; camera keeps the sun beside the headline. The real `/logo.png` remains in the header. The 3D logo no longer competes with mobile CTAs.                                                                                                                                                                                                         |
| Local problem     | Original three local situations, with larger reading text and glass cards over a continuous bridge view.                                                                                                                                                                                                                                                                                                     |
| Bridge dissection | Replaces the service-kit appliance. One pinned, GSAP-scrubbed section separates the reference's named assemblies and reassembles them. All eight bridge-to-SevaSetu mappings are present. Labels follow projected part-local coordinates; phone captions have separate lanes and leaders. The opening beat holds long enough to see the pylon. Camera blending is zero at both pin boundaries to avoid cuts. |
| Across UP         | Cached real outline and all 75 district boundaries, district names on hover/focus, seed-project pins, keyboard selection, a selected-district project card, real project links and an empty-district state. The seed counters remain truthful and labelled as demo data.                                                                                                                                     |
| Agents            | Preserved all five actual offline-engine demonstrations, plans, deterministic tool outputs, safety checks and human confirmation. Larger text and translucent workbench surfaces.                                                                                                                                                                                                                            |
| How it works      | Three role tracks retained. Each step now contains a small screen excerpt: draft chat, role requirements, a real tool score, check-in QR, consent/safety summary or seeded certificate. Header balanced by the AI-prepares / you-confirm handover.                                                                                                                                                           |
| Trust             | Six rules retained; a safety decision preview fills the heading's other column. The scene frames the pylon and pier.                                                                                                                                                                                                                                                                                         |
| Verified service  | Seeded certificate and real verification route retained, with readable mobile layout and correctly sized QR and link icon.                                                                                                                                                                                                                                                                                   |
| Organisations     | The larger project desk balances the organisation copy and shows the four human decisions.                                                                                                                                                                                                                                                                                                                   |
| Architecture      | React → agent → deterministic tools → local data retained; mobile line breaks remain readable.                                                                                                                                                                                                                                                                                                               |
| FAQ and footer    | All questions, links and team attribution retained. FAQ reading size increased. Footer stays opaque.                                                                                                                                                                                                                                                                                                         |
| Walk the bridge   | Articulated volunteers have a separate, coloured pedestrian lane beside traffic. Desktop and phone cameras show a visible group, with mobile character scale increased. Books, boxes, flags, joint movement and continuous paths remain.                                                                                                                                                                     |

## Scene and performance choices

- Desktop reading copy is 17 px, small labels are at least 12 px, and main section headings are approximately 56–68 px. Mobile reading copy is 16 px; compact screen excerpts retain their own utility type scale.
- Typed `oceanSpan.ts`, bundled Three.js, one WebGL context. The reference's 9000 m ocean and **720 segments** remain on desktop; low-power screens use 180 segments, lower reflection resolution, no shadows and capped DPR.
- Retained red tower livery, bridge proportions, traffic, procedural normals, sky, fog, reflections and material environment. Foam uses warped, softer thresholds and a small local colour lift; repeated turquoise crest bands are also quieter.
- Each section has a camera framing. Opaque editorial slabs are replaced by scrims and glass surfaces. Later views blend into blue hour.
- Visibility changes stop and restart the animation loop. Reduced motion stops continuous animation and exposes a complete, unpinned list of all eight mappings. Context loss leaves that complete story and a locally captured v2 fallback still.
- No new libraries. GSAP/ScrollTrigger and Three.js were already installed. No CDN, external fonts or downloaded models. The only new runtime binary is the 243 KB local fallback JPEG; district geometry is reused from the repository.

## Checks

- `npm run build` — passed.
- `npx vitest run` — **38 tests passed**, 12 files.
- Full Playwright suite — **11 tests passed**, including app journeys, route guards, all public/role pages under axe WCAG AA, phone overflow, no external requests and runtime errors.
- Intro browser checks cover all 75 districts, keyboard pins and real project navigation; phone sections and visible walkers; exact forward/reverse assembly poses in one context; camera continuity across the pin exit; five truthful console tabs, all role tracks, real certificate verification, reduced-motion switching and context loss.
- Changed source and capture script checked with Prettier; `git diff --check` passed.
- Playwright ran through a temporary local configuration using port 5182 and hardware-accelerated Chrome/D3D11. The tracked Playwright configuration is unchanged; the temporary file was removed after verification.

## Visual evidence

The [gallery](shots/round2/index.html) links to every original PNG. The [manifest](shots/round2/manifest.json) records the viewport, section, capture and raw timing data. Labelled contact sheets include every frame; critical hero, dissection, map, trust, role-track, certificate and walking states were also opened at full size. Screenshot review corrected the oversized map icon, hidden-line-break word joins, phone walking scale, caption collisions, certificate arrow sizing and the camera handoff.

Reproduce captures with the owned server:

```powershell
npx vite --host 127.0.0.1 --port 5182 --strictPort
node scripts/intro-v2-round2-check.mjs
python scripts/intro-v2-round2-review.py
```

The Python gallery/contact-sheet helper requires Pillow. The capture script never starts another server or port.

Final set: **122 PNGs** (50 desktop at **1440 x 900**, 72 mobile at **375 x 812**). All dimensions were checked. Every frame was opened in the 15 labelled review sheets, with key states also opened at original size. The capture manifest has **zero runtime errors and zero external requests**.

Hardware: Intel Arc 130T, Chrome through ANGLE / Direct3D11. Desktop DPR capped at 1.25; mobile at 1.

| Viewport | Scene  |  FPS | Mean ms | p95 ms |
| -------- | ------ | ---: | ------: | -----: |
| desktop  | hero   | 60.1 |   16.64 |   16.8 |
| desktop  | bridge | 60.1 |   16.64 |   16.8 |
| desktop  | walk   | 60.1 |   16.64 |   16.8 |
| mobile   | hero   | 60.1 |   16.63 |   16.8 |
| mobile   | bridge | 60.1 |   16.65 |   16.8 |
| mobile   | walk   | 60.2 |   16.61 |   16.8 |

The mobile measurements are a 375 × 812 viewport on this laptop, not physical-phone measurements. FPS is a five-second foreground requestAnimationFrame sample after shader warm-up, not isolated GPU-pass timing. The renderer's own measurements and GPU identifier are also retained in the manifest.

All requested round-2 sections are implemented. Remaining demo boundaries are the app's existing synthetic/local register and explicitly labelled offline examples.

# Home page v2, round 2: the team's updated bridge scene + review fixes

## 1. New base scene (top priority)
The team updated their 3D scene: `src/intro/vendor/ocean-span-v2.reference.html` (served live at http://127.0.0.1:8123/index.html while the team's server runs). It is a 1915 Çanakkale-scale suspension bridge with:
- red twin pylons and traffic;
- 9000 m water at 720 segments, a dusk sky and its own fog;
- **a built-in scroll dissection.** `makePart(name, explode)`, `explodeAt(t)` and the "scroll director" take the bridge apart into labelled assemblies (main cable, suspenders, lamp column, road surface, road rail, twin box, pier, pylon) and reassemble it. It also has 4 camera views and a drift mode.

**Replace the old Ocean Span port with this scene** as the page's 3D background and main exploded-view moment. Port it into a typed module like `oceanSpan.ts` (bundled `three`, no CDN, one WebGL context, pause when hidden, reduced-motion support, the same low-power settings). Keep its look: the water, the sky and the red pylons. Remove its HUD, loader and keyboard controls; the page's scroll drives it.

**The exploded bridge is the story of how SevaSetu is built.** In one pinned section, scrolling takes the bridge apart. Each labelled part becomes a part of SevaSetu, in calm, small labels with a one-line explanation:

| Bridge part | SevaSetu part |
|---|---|
| Pylons | **Organisations**: NGOs, NSS units and youth clubs that anchor projects. |
| Main cables | **The AI agents**: they carry the load and connect everything. |
| Suspenders (many thin strands) | **Volunteers**: many people, each carrying a small part. |
| Road surface (deck) | **Projects**: where the work happens. |
| Twin box girder | **Fixed tools and scores**: search, score /100, hours. The AI explains, it never changes them. |
| Piers | **Trust and safety**: guardian consent, masked IDs, people decide. |
| Lamp columns | **Verified certificates**: a visible record of service. |
| Road rail | **Safety rules in code**. |

Then it reassembles: "Together, a bridge of service." Scroll back reverses it exactly. Use GSAP ScrollTrigger scrubbing on the scene's explode value and camera, with labels anchored to the parts by projecting 3D to 2D each frame. If your round-1 "service kit" exploded object still adds value (one module per role), keep it in its own section. If it competes with the bridge, cut it: the bridge dissection is the hero.

Other notes on the new scene:
- The water shows **blocky white foam patches** in a visible repeating pattern. Soften them, break up the tiling and reduce their contrast, so the sea reads as natural.
- The sun is large and bright. Keep it away from text, using camera framing per section, and keep the scrims.
- Traffic on the deck is nice. Keep it, but make sure the walking volunteers in "Walk the bridge" still read clearly. Give them a walkway lane, or scale them up in that section's camera.

## 2. Review fixes from round 1 (coordinator reviewed docs/intro-v2/shots/)
Good: the story, copy, agent workbench, role tracks, trust, certificate, FAQ and footer. Keep them. Fix these:
1. **The 3D world disappears after the hero.** Most sections are flat #0d1526 slabs, which reads as a generic dark SaaS template. The new bridge-and-sea scene should be the continuous world of the page. Keep it rendered behind every section, use translucent glass panels or a soft gradient scrim only where text needs contrast, and move the camera to a new framing per section (deck level, under the deck, a pylon close-up, a high aerial, dusk to night). Solid backgrounds are fine only for the FAQ and footer.
2. **The "service kit" box looks like a plain grey appliance.** Replace it with the bridge dissection (section 1). If you keep a per-role module, make it a small glass card anchored to the matching bridge part, not a box.
3. **The UP map in "Across UP" is a crude blob.** Use the real outline and the 75 districts. District data already exists in `scripts/models/data/` from an earlier round (see `scripts/models/prep-map.mjs`). Render a proper SVG, or a 3D extruded map with district borders, real district names on hover, project pins from the seed data, and a selected-district card. It must look like Uttar Pradesh.
4. **Walk the bridge: the walkers are almost invisible** (one tiny figure). The sea in that section is blurry and washed out. Frame the camera so 6–10 walkers are clearly visible at deck level, mid-ground, with a walk cycle that reads, under a golden-hour or blue-hour light. Check the screenshots actually show them.
5. **Type is too small for a projector.** At 1440 wide, body copy looks about 11–12 px. Raise body to 17–18 px, small labels to at least 12 px, and section heads to 56–72 px. Judges will see it on a projector.
6. **Big empty halves.** Trust, Organisations and the How-it-works header leave the right side empty. Balance them with a visual: an illustration, a 3D detail of the bridge part, a UI preview or a stat.
7. **How it works step cards are empty boxes with a tiny icon.** Give each step a small real UI snippet (an excerpt of the actual screen: a chat bubble, a score bar, a QR, a certificate line) instead of an empty frame.
8. **Mobile:** the hero 3D logo overlaps the CTA area. Keep the CTAs clear.
Re-check every section at 1440x900 and 375x812 after the changes and fix what still looks unfinished.

## Rules
The same rules as INTRO_V2_BRIEF.md apply: port 5182 only, no push or deploy, keep the tests green, take screenshots at 1440 and 375 into `docs/intro-v2/shots/round2/` and open them before finishing, commit increments. Keep the header logo `/logo.png` (the team's real logo). Final message: what changed, how it was verified, and fps.

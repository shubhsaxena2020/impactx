# SevaSetu home page v2: a production-grade 3D scroll story

You are working in the git worktree `C:\Users\shubh\Projects\impactx-intro-v2` (branch `intro-v2`, created from `main`). The app is SevaSetu (team Strangers, AI Kaushal hackathon UC16): youth volunteers matched to small community projects in Uttar Pradesh by AI agents. Read `README.md`, `ROUND3_BRIEF.md` and `src/intro/*` first. The home page `/` is `src/intro/IntroPage.tsx`; every other route is the working app and must keep working.

The team will present this home page at the hackathon finale. Their verdict on the current one (screenshots in `docs/intro-v2/reference/feedback_*.png`): **"looks like AI slop, too short, not explained, not presentable."** Rebuild it into a long, well-explained, production-grade 3D scroll site. Time box: about 75 minutes of work, then stop and report; commit after every working increment so a partial result is still shippable.

## The base: the team's own Ocean Span scene
`src/intro/vendor/ocean-span.reference.html` (also `../impactx-submission/ocean-span/index.html`; reference render `docs/intro-v2/reference/ocean_span_original.png`) is the scene the team made and likes. Rebuild the page around it, at its original fidelity:
- Match the original's look: water resolution, materials, sky, fog, light. The current port (`src/intro/oceanSpan.ts`) dropped water segments and pushed the sun and bloom so hard that the agent section is a glare wash. Keep the original look on desktop; reduce only on low-power or narrow screens.
- Text never sits on the sun or on raw bloom. Use camera framing, a calmer sun position per section and soft dark scrims so every paragraph passes WCAG AA.

## What the team asked for (all required)
1. **Exploded-view scroll animation** (the main new feature). Reference: frames from another site in `docs/intro-v2/reference/explode_*.jpg`. A 3D object stays pinned while you scroll; between sections it **comes apart** (panels lift off along their normals, small parts float out with a slight rotation and stagger), then **reassembles into the next variant** with a new face/module, and the section text changes beside it. Scrolling back reverses it exactly (scroll-scrubbed, not time-triggered).
   - For SevaSetu: build a crafted, modular 3D object for this, for example a "SevaSetu kit" device or the bridge logo split into parts (deck, arches, hands, spark already exist as named nodes in `public/models/setu.glb`). Each section reassembles it with a module that means something: the project post (organisation), the match card with a score (volunteer), the check-in QR, the certificate of service, the help request. Real bevels, PBR materials, an environment map for reflections, contact shadows. No neon tubes.
   - Use GSAP + ScrollTrigger (free; add it) for scroll-scrubbed timelines, and Lenis for smooth scroll if it helps. Keep one WebGL context if you can (render the exploded object in the same Ocean Span renderer, or a second scene composited by the same renderer).
2. **Agents section: remove the "galaxy orb"** (the glowing sphere with rings and icons). Build a separate, well-designed component instead: a real product-style **"Agent at work" console** that plays an actual agent run, for example the project agent turning "2-day digital literacy camp for 40 SHG women in Barabanki, Hindi, UPI, one first-aider" into a draft. Show the user message, the plan line, each deterministic tool step with its real output (roles, shifts, safety check, decisions), and the final "AI draft, you confirm". Generate the steps from the real offline engine/tools in `src/community` / `src/api` at build or run time, so it is truthful, not invented text. Tabs or a stepper switch between the five agents (project, team, match, help, impact). Calm UI: dark navy glass, monospace only for tool lines, small coloured status dots, no glow soup.
3. **Restraint with the AI Kaushal neon gradient** (#FC034D → #B426FF → #4C86F6 → #1576FC). It is the event's brand, so use it on a few accents only: one word in the hero headline, the primary CTA, thin progress lines, a few highlights. Everything else: white and soft grey type, deep navy and ink surfaces, the natural colours of the sea and sky. No neon outlines on every card, no gradient text everywhere, no glowing orbs.
4. **"How it works"** is empty and unformatted. Make it a real explained section: three role tracks (Organisation, Volunteer, Community member), each with 3–4 numbered steps, what the AI does vs what the human decides at each step, and a small visual per step (it can tie into the exploded object).
5. **"Walk the bridge"**: the volunteer figures are crude, barely animated, and some pop out of view in the middle of the page (check frustum culling / bounding spheres / instancing / LOD). Make proper characters with a real walk cycle: either procedurally animated low-poly people (legs, arms, bob, varied clothes and colours, carrying a book, a box or a flag), or CC0 rigged and animated models (e.g. Quaternius or KayKit, CC0; download into `public/models/`, compress, list in `CREDITS.md`). They must walk continuously along the deck, never vanish, and stay small enough on the GPU.
6. **The counters are fake** ("128 projects, 2,450 volunteers, 18,640 hours"). Use the real seed-data counts from the app (projects, volunteers, organisations, districts) and label them as demo data. Never invent real-world statistics. Any real fact (for example a government figure) must have a source link, or leave it out.
7. **More content, well explained.** The page should tell the full story a judge needs:
   - **Hero:** what SevaSetu is in one line, with three CTAs.
   - **The problem in UP:** the three people and their pain, concrete and local.
   - **The exploded object walk-through:** one module per role.
   - **Projects across UP:** the map with real seed projects, and cards that open the real project pages.
   - **Agents at work:** the console.
   - **How it works:** the three tracks.
   - **Trust and safety:** under-18 guardian consent, women-only roles only when marked, masked IDs, no phone numbers, AI suggests and people decide, an offline labelled fallback.
   - **Verified service:** a certificate of service preview with a QR to the real `/verify/...` route.
   - **For organisations:** an NGO, NSS unit or youth club.
   - **Architecture in one picture:** React, `/api/agent`, tools, data.
   - **FAQ:** 4–6 short questions.
   - **Final CTA "Walk the bridge" and a footer:** team Strangers, AI Kaushal 2026, IIIT Lucknow.
   Write plain, specific English, no buzzwords.

## Quality bar (check each before you call it done)
- It looks like a premium studio site: considered typography scale (Poppins is self-hosted already; you may add one more self-hosted font, e.g. a serif for a few pull quotes, through fontsource), generous spacing, a clear grid, and consistent radii and shadows. No section that is just a heading over empty space.
- Motion is purposeful and scroll-scrubbed; nothing jitters or pops. `prefers-reduced-motion` gives a static but complete page.
- Performance: aim for 60 fps at 1440x900 on this laptop (Intel Arc iGPU), DPR capped, pause when hidden, models compressed (meshopt or Draco), total new assets under about 8 MB. Lazy-load the heavy parts after the hero.
- Responsive: at 375 px wide the page is fully usable, with no horizontal overflow; the 3D can simplify.
- Accessibility: the existing axe tests pass, keyboard focus is visible and the heading order is logical.
- No external network requests at runtime (fonts, models and libraries are all bundled or local). A test enforces this.
- Every link goes to a real route of the app.

## Rules
- Dev server: `npx vite --host 127.0.0.1 --port 5182 --strictPort` (port 5182 only; never use or touch ports 5173, 5180 or 8010). Stop your dev server by PID when done.
- Do not push, deploy or change git remotes. Never print or write any API key (`NINEROUTER_API_KEY` etc.).
- Keep `npm run build`, `npx vitest run` and the Playwright suite green (`playwright.config.ts` may need its port pointed at 5182 for your runs; do not commit that change).
- Take screenshots of every section at 1440x900 and 375x812 into `docs/intro-v2/shots/`, open them, and fix what looks wrong before finishing. Compare against `ocean_span_original.png` and the feedback screenshots.
- Final message: what changed per section, the libraries added and why, how you verified it (with screenshot paths), fps measured, and anything unfinished.

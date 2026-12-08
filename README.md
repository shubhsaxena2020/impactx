# SevaSetu

A complete browser-only learning marketplace for individuals, guides and organizations. Includes explained matching, balanced learning circles, session requests, a mock call room, progress, QR certificates and organization exports. No backend, API keys, external runtime services or real device calls.

## Run

Node.js 22.12+ (or current Node 24+) and npm:

```sh
npm install
npm run dev
```

Open the local Vite URL. Build with `npm run build`; inspect the production build with `npm run preview`. `vercel.json` provides static SPA rewrites. Nothing has been deployed or pushed.

```sh
npm test
npx playwright install chromium
npm run test:e2e
```

The Playwright tests launch/reuse Vite on port 5180. Screenshots are saved under `docs/screenshots/`. Playwright artifacts/reports are ignored by git.

## Demo accounts and connected journeys

Choose an account on `/login` (no passwords):

| Account            | Person        | Start                                                    |
| ------------------ | ------------- | -------------------------------------------------------- |
| Verified guide     | Aarav Sharma  | Dashboard; Python guide, free sessions                   |
| New guide          | Shubh Kumar   | Seven-step formalities → review → verified → publish     |
| Learner            | Sneha Kapoor  | Intake → explained matches → request → session → results |
| Organization admin | Ritika Sharma | PSIT Learning Collective, 30 prefilled members           |

Sign up creates additional local accounts. Switch account from the sidebar or settings. From a learner’s waiting request, **Open guide’s demo workspace** signs in as that exact guide: accept the request, start the room, save notes, end the session and write the summary. Switch back to the learner and open the journal to rate the guide and verify the certificate. Requests are never silently auto-accepted.

Guide onboarding accepts sample image/PDF files; only filenames and the masked ID’s last four digits are saved. Review completes after about 3.5 seconds. Publish explicitly, then try Simulate a call; another incoming request is simulated about every 45 seconds while on the published guide dashboard.

Organization: save details → add/edit/import people → pick several guides → create circles by size or count → move members using their menu → schedule a session → dashboard → record attendance → Complete demo session. Only attendees receive certificates. The dashboard shows results and exports CSV. The seed also contains Udaan Skills Foundation and Northstar Technologies; PSIT is the populated demo admin’s organization. New organization signups receive their own empty workspace.

All activity persists in localStorage through `src/api/` only. Settings includes light/dark themes and **Reset demo data**, which restores the seed and logs out. QR verification works against this device’s saved data; demo certificates are not qualifications.

## Routes

- Public: `/`, `/login`, `/guides`, `/guides/:id`, `/verify/:id`.
- Guide: `/guide/onboarding`, `/guide/listing`, `/guide/dashboard`.
- Learner: `/learn/start`, `/learn/match`, `/learn/results`.
- Organization: `/org/start`, `/org/people`, `/org/match`, `/org/groups`, `/org/dashboard`.
- Shared signed-in: `/session/:id`, `/results/:sessionId`, `/settings`.
- Unknown routes show a 404 with recovery links. Signed-out visitors go to the account picker with the intended destination. A different role sees a link to choose a matching account.

## Stack and source map

Vite, React, strict TypeScript, Tailwind CSS v4, React Router, React context, Motion, Three.js / React Three Fiber / drei, shadcn/ui and Radix dialogs/buttons, Magic UI (Animated Beam, Animated List, Number Ticker, Marquee, Bento Grid, Confetti), Sonner, Lucide, qrcode.react, local Manrope and Space Grotesk variable fonts. Motion is library-driven; 3D is lazy-loaded and skipped for reduced-motion preferences, with a fallback for unsupported WebGL. No custom animation loops or authored CSS keyframes.

- `src/api/`: typed mock REST API, versioned storage, seed, matching, grouping and member import.
- `src/pages/`: connected role journeys and public pages.
- `src/components/`: shared shell, UI and 3D scene.
- `src/store.tsx`: UI context, query lifecycle, mutation/error feedback.
- [`docs/BACKEND-CONTRACT.md`](docs/BACKEND-CONTRACT.md): every implemented operation, payload, response, error and lifecycle rule.
- [`docs/IMPLEMENTATION-PLAN.md`](docs/IMPLEMENTATION-PLAN.md): scope, architecture and verification plan.

Registry components were installed non-interactively with `npx shadcn@latest add -y`. Official references: [Magic UI](https://magicui.design/docs/installation), [Animated Beam](https://magicui.design/docs/components/animated-beam), [Motion accessibility](https://motion.dev/docs/react-accessibility), [drei MeshDistortMaterial](https://drei.docs.pmnd.rs/shaders/mesh-distort-material). The CSS keyframes for Marquee were supplied by the registry, not hand-written. Registry imports were normalized to the local `cn` utility.

Known demo boundaries: no real authentication, video/audio, money transfer, identity verification or external AI; scheduling uses relative mock dates rather than a calendar reservation service; data and certificates do not sync across devices. The lazy 3D chunk is about 1 MB before compression. Functional operation remains available without 3D.

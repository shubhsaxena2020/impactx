import { clamp01, smooth } from './timeline'

/**
 * The bridge never comes apart. Scrolling through the story only moves the camera,
 * one framing per chapter, while the structure stays fixed at the same angle.
 */
export const CHAPTER_KEYS = [0.18, 0.38, 0.56, 0.74, 0.92] as const

/** Which two chapter framings the camera sits between, and how far along (eased). */
export function storyCameraAt(progress: number) {
  const t = clamp01(progress)
  const k = CHAPTER_KEYS
  if (t <= k[0]) return { from: 0, to: 0, blend: 0 }
  if (t >= k[k.length - 1]) return { from: k.length - 1, to: k.length - 1, blend: 0 }
  let i = 0
  while (t > k[i + 1]) i++
  return { from: i, to: i + 1, blend: smooth(k[i], k[i + 1], t) }
}

export const bridgeParts = [
  {
    id: 'pylons',
    part: 'Pylons',
    role: 'Organisations',
    text: 'NGOs, NSS units and youth clubs that anchor projects.',
  },
  {
    id: 'cables',
    part: 'Main cables',
    role: 'The AI agents',
    text: 'They carry the load and connect everything.',
  },
  {
    id: 'hangers',
    part: 'Suspenders',
    role: 'Volunteers',
    text: 'Many people, each carrying a small part.',
  },
  { id: 'road', part: 'Road surface', role: 'Projects', text: 'Where the work happens.' },
  {
    id: 'girders',
    part: 'Twin box girder',
    role: 'Fixed tools and scores',
    text: 'Search, score /100, hours. The AI explains; it never changes them.',
  },
  {
    id: 'piers',
    part: 'Piers',
    role: 'Trust and safety',
    text: 'Guardian consent, masked IDs. People decide.',
  },
  {
    id: 'lamps',
    part: 'Lamp columns',
    role: 'Verified certificates',
    text: 'A visible record of service.',
  },
  {
    id: 'rail',
    part: 'Road rail',
    role: 'Safety rules in code',
    text: 'Eligibility checks hold the boundary at every step.',
  },
] as const

/** The chapter whose framing is nearest; the narrative and labels follow it. */
export function bridgeChapter(t: number) {
  return t < 0.28 ? 0 : t < 0.47 ? 1 : t < 0.65 ? 2 : t < 0.83 ? 3 : 4
}

/** Hand the camera back to the page at both pin boundaries without a cut. */
export function bridgeCameraAt(t: number) {
  return Math.min(smooth(0.0, 0.14, t), 1 - smooth(0.94, 1, t))
}

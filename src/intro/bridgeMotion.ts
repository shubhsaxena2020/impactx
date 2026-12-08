import { clamp01, smooth } from './timeline'

/** The reference director's assembly → dissection → assembly curve, without time easing. */
export function explodeAt(progress: number) {
  const t = clamp01(progress)
  return Math.min(smooth(0.04, 0.4, t), 1 - smooth(0.8, 0.97, t))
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

export function bridgeChapter(t: number) {
  return t < 0.32 ? 0 : t < 0.48 ? 1 : t < 0.64 ? 2 : t < 0.8 ? 3 : 4
}

/** Hand the camera back to the page at both pin boundaries without a cut. */
export function bridgeCameraAt(t: number) {
  return Math.min(smooth(0.02, 0.3, t), 1 - smooth(0.8, 1, t))
}

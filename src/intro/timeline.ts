/** Shared scroll timeline for the intro page (progress runs 0..1 over the whole page). */
export const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/** Progress value at which each section is centred (also the camera keyframes). */
export const KEY = { hero: 0, up: 0.27, agents: 0.51, how: 0.74, final: 1 } as const

/** Pins that light up in the UP section, in order, with their example project. */
export const PIN_STORIES = [
  { pin: 'Varanasi', title: 'Ghat clean-up', meta: 'Varanasi · Sat 7 am · 24 volunteers' },
  {
    pin: 'Barabanki',
    title: 'Digital literacy for a women’s group',
    meta: 'Barabanki · UPI + online safety',
  },
  { pin: 'Bahraich', title: 'Reading camp, class 1 to 3', meta: 'Bahraich · Hindi / Awadhi' },
  { pin: 'Gorakhpur', title: 'Flood-relief kit packing', meta: 'Gorakhpur · 40 kits a shift' },
  { pin: 'Kanpur', title: 'Heatwave water + ORS stall', meta: 'Kanpur · afternoon shifts' },
] as const

/** 0..1 reveal of pin number `i` (0-based over the ordered stories) at scroll progress `p`. */
export function pinReveal(p: number, i: number) {
  const start = 0.165 + i * 0.026
  return smooth(start, start + 0.03, p)
}

/** Agents shown around the orb. */
export const AGENTS = [
  {
    id: 'match',
    name: 'Match agent',
    line: 'Scores every open project against a volunteer’s skills, languages, distance and time.',
  },
  {
    id: 'project',
    name: 'Project agent',
    line: 'Turns a rough idea into roles, shifts, safety needs and a checklist.',
  },
  {
    id: 'team',
    name: 'Team agent',
    line: 'Builds balanced teams and flags gaps a human must decide.',
  },
  {
    id: 'help',
    name: 'Help agent',
    line: 'Turns a neighbour’s request into a micro-project for a nearby volunteer.',
  },
  {
    id: 'impact',
    name: 'Impact agent',
    line: 'Confirms hours, issues certificates and keeps the record verifiable.',
  },
] as const

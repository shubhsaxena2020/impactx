import { clamp01, smooth } from './timeline'

/** Pure scroll sampling: no clock, accumulated deltas or direction-dependent state. */
export function kitPose(progress: number, part: number) {
  const p = Math.max(0, Math.min(4, progress))
  const chapter = Math.min(3, Math.floor(p))
  const phase = p - chapter
  const stagger = part * 0.025
  const open = smooth(0.12 + stagger, 0.43 + stagger, phase)
  const close = smooth(0.52 + stagger, 0.82 + stagger, phase)
  return {
    module: Math.min(4, Math.floor(p + 0.5)),
    spread: clamp01(open - close),
    turn: Math.sin(phase * Math.PI * 2) * 0.06,
  }
}

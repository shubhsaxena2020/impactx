import { describe, expect, it } from 'vitest'
import { PIN_STORIES, clamp01, pinReveal, smooth } from './timeline'

describe('intro timeline', () => {
  it('clamps and smooths', () => {
    expect(clamp01(-1)).toBe(0)
    expect(clamp01(2)).toBe(1)
    expect(smooth(0, 1, 0.5)).toBeCloseTo(0.5)
  })
  it('lights pins one by one in order', () => {
    const p = 0.2
    const r = PIN_STORIES.map((_, i) => pinReveal(p, i))
    for (let i = 1; i < r.length; i++) expect(r[i]).toBeLessThanOrEqual(r[i - 1])
    expect(pinReveal(0, 0)).toBe(0)
    expect(pinReveal(0.36, PIN_STORIES.length - 1)).toBe(1)
  })
})

import { describe, expect, it } from 'vitest'
import { kitPose } from './kitMotion'

describe('reversible kit disassembly', () => {
  it('assembles all five modules and keeps all parts home at chapter stops', () => {
    for (let chapter = 0; chapter < 5; chapter++)
      for (let part = 0; part < 7; part++) {
        expect(kitPose(chapter, part).spread).toBe(0)
        expect(kitPose(chapter, part).module).toBe(chapter)
      }
  })
  it('separates the panels before swapping modules, then reassembles', () => {
    expect(kitPose(0.49, 0).module).toBe(0)
    expect(kitPose(0.51, 0).module).toBe(1)
    expect(kitPose(0.5, 0).spread).toBe(1)
    expect(kitPose(0.25, 0).spread).toBeGreaterThan(kitPose(0.25, 6).spread)
    expect(kitPose(0.99, 0).spread).toBe(0)
  })
  it('returns exactly the same transforms after forward and reverse scrubbing', () => {
    const stops = [0, 0.23, 0.5, 0.81, 1, 1.5, 2, 2.5, 3, 3.5, 4]
    const forward = stops.map((p) => kitPose(p, 3))
    expect(
      [...stops]
        .reverse()
        .map((p) => kitPose(p, 3))
        .reverse(),
    ).toEqual(forward)
  })
})

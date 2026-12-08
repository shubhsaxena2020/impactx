import { describe, expect, it } from 'vitest'
import { bridgeCameraAt, bridgeChapter, bridgeParts, explodeAt } from './bridgeMotion'

describe('reference bridge dissection', () => {
  it('has a complete rest pose at both ends and holds all eight mappings apart', () => {
    expect(explodeAt(0)).toBe(0)
    expect(explodeAt(1)).toBe(0)
    expect(explodeAt(0.4)).toBe(1)
    expect(explodeAt(0.8)).toBe(1)
    expect(bridgeParts).toHaveLength(8)
    expect(bridgeChapter(1)).toBe(4)
    expect([0.28, 0.35, 0.55, 0.75, 0.98].map(bridgeChapter)).toEqual([0, 1, 2, 3, 4])
    expect([0, 0.3, 0.8, 1].map(bridgeCameraAt)).toEqual([0, 1, 1, 0])
  })
  it('reverses exactly with no history or time dependency', () => {
    const stops = [0, 0.1, 0.25, 0.4, 0.65, 0.85, 1]
    const forward = stops.map(explodeAt)
    expect([...stops].reverse().map(explodeAt).reverse()).toEqual(forward)
  })
})

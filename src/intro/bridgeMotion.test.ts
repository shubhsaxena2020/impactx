import { describe, expect, it } from 'vitest'
import { bridgeChapter, bridgeParts, explodeAt } from './bridgeMotion'

describe('reference bridge dissection', () => {
  it('has a complete rest pose at both ends and holds all eight mappings apart', () => {
    expect(explodeAt(0)).toBe(0)
    expect(explodeAt(1)).toBe(0)
    expect(explodeAt(0.4)).toBe(1)
    expect(explodeAt(0.8)).toBe(1)
    expect(bridgeParts).toHaveLength(8)
    expect(bridgeChapter(1)).toBe(4)
  })
  it('reverses exactly with no history or time dependency', () => {
    const stops = [0, 0.1, 0.25, 0.4, 0.65, 0.85, 1]
    const forward = stops.map(explodeAt)
    expect([...stops].reverse().map(explodeAt).reverse()).toEqual(forward)
  })
})

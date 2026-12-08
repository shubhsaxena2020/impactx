import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { createVolunteers } from './volunteers'

describe('continuous articulated volunteers', () => {
  it('keeps all fourteen characters on the deck through long walks and path turns', () => {
    const walkers = createVolunteers()
    for (const time of [0, 10, 100, 285, 1000, 10000]) {
      walkers.update(time)
      const before = walkers.positions()
      walkers.update(time + 0.1)
      const after = walkers.positions()
      expect(before).toHaveLength(14)
      after.forEach(([x, y, z], i) => {
        expect(x).toBeGreaterThanOrEqual(-242)
        expect(x).toBeLessThanOrEqual(-58)
        expect(y).toBeGreaterThan(0)
        expect(Math.abs(z)).toBeLessThanOrEqual(6.3)
        expect(Math.hypot(x - before[i][0], z - before[i][2])).toBeLessThan(0.21)
      })
    }
    walkers.group.traverse((object) => {
      expect(object.visible).toBe(true)
      if (object instanceof THREE.Mesh) expect(object.frustumCulled).toBe(false)
    })
  })
})

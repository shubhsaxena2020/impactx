import { describe, expect, it } from 'vitest'
import { CHAPTER_KEYS, bridgeCameraAt, bridgeChapter, bridgeParts, storyCameraAt } from './bridgeMotion'

describe('bridge story camera', () => {
  it('holds each chapter framing at its key and maps progress to five chapters', () => {
    expect(bridgeParts).toHaveLength(8)
    CHAPTER_KEYS.forEach((k, i) => {
      const at = storyCameraAt(k)
      expect(at.blend === 0 || at.blend === 1).toBe(true)
      expect(bridgeChapter(k)).toBe(i)
    })
    expect(storyCameraAt(0)).toEqual({ from: 0, to: 0, blend: 0 })
    expect(storyCameraAt(1)).toEqual({ from: 4, to: 4, blend: 0 })
    expect(bridgeChapter(1)).toBe(4)
  })
  it('eases the camera in and out of the pinned story without a cut', () => {
    expect(bridgeCameraAt(0)).toBe(0)
    expect(bridgeCameraAt(1)).toBe(0)
    expect(bridgeCameraAt(0.5)).toBe(1)
  })
  it('is a pure function of progress, so scrolling back retraces the same path', () => {
    const stops = [0, 0.1, 0.25, 0.4, 0.65, 0.85, 1]
    const forward = stops.map((t) => storyCameraAt(t))
    expect([...stops].reverse().map((t) => storyCameraAt(t)).reverse()).toEqual(forward)
  })
})

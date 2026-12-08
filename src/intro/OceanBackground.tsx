import { useEffect, useRef, useState } from 'react'
import type { OceanSpanHandle } from './oceanSpan'

/** Full-screen fixed 3D background (single WebGL context). Falls back to a still image. */
export default function OceanBackground({
  onHandle,
  reducedMotion,
  lowPower,
  onFailure,
}: {
  onHandle: (h: OceanSpanHandle | null) => void
  reducedMotion: boolean
  lowPower: boolean
  onFailure: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<OceanSpanHandle | null>(null)
  const motionRef = useRef(reducedMotion)
  motionRef.current = reducedMotion
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let handle: OceanSpanHandle | null = null
    let cancelled = false
    const canvas = canvasRef.current
    if (!canvas) return
    import('./oceanSpan')
      .then(({ createOceanSpan }) => {
        if (cancelled) return
        try {
          handle = createOceanSpan(canvas, {
            lowPower,
            reducedMotion: motionRef.current,
            onError: (error) => {
              if (import.meta.env.DEV) console.warn('Intro renderer fallback:', error)
              setFailed(true)
              onFailure()
            },
          })
          sceneRef.current = handle
          if (import.meta.env.DEV)
            (window as unknown as { __ocean?: OceanSpanHandle }).__ocean = handle
          onHandle(handle)
        } catch {
          setFailed(true)
          onFailure()
        }
      })
      .catch(() => {
        setFailed(true)
        onFailure()
      })
    return () => {
      cancelled = true
      onHandle(null)
      handle?.dispose()
      sceneRef.current = null
    }
  }, [lowPower, onHandle, onFailure])
  useEffect(() => {
    sceneRef.current?.setReducedMotion(reducedMotion)
  }, [reducedMotion])
  return (
    <>
      <div className="ix-fallback" aria-hidden="true" />
      {!failed && (
        <canvas key={String(lowPower)} ref={canvasRef} className="ix-canvas" aria-hidden="true" />
      )}
    </>
  )
}

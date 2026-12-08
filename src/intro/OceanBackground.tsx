import { useEffect, useRef, useState } from 'react'
import type { OceanSpanHandle } from './oceanSpan'

/** Full-screen fixed 3D background (single WebGL context). Falls back to a still image. */
export default function OceanBackground({
  onHandle,
  reducedMotion,
  lowPower,
}: {
  onHandle: (h: OceanSpanHandle | null) => void
  reducedMotion: boolean
  lowPower: boolean
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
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
            reducedMotion,
            onError: () => setFailed(true),
          })
          if (import.meta.env.DEV)
            (window as unknown as { __ocean?: OceanSpanHandle }).__ocean = handle
          onHandle(handle)
        } catch {
          setFailed(true)
        }
      })
      .catch(() => setFailed(true))
    return () => {
      cancelled = true
      onHandle(null)
      handle?.dispose()
    }
  }, [lowPower, reducedMotion, onHandle])
  return (
    <>
      <div className="ix-fallback" aria-hidden="true" />
      {!failed && <canvas ref={canvasRef} className="ix-canvas" aria-hidden="true" />}
    </>
  )
}

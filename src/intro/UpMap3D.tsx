import { useEffect, useRef, useState } from 'react'
import DistrictMap from './DistrictMap'
import type { UpMapScene } from './upMapScene'
import './map3d.css'

function webglAvailable() {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

export interface UpMapInspect {
  selected: string
  hovered: string
  pins: number
  districts: number
  ready: boolean
  selectedLift: number
}

declare global {
  interface Window {
    __upMap?: {
      inspect: () => UpMapInspect
      /** Screen position (client px) of a district's centre, for tests. */
      screenOf: (seedName: string) => { x: number; y: number } | null
    }
  }
}

/**
 * The 3D Uttar Pradesh map: extruded district slabs built from the same district data as the old
 * `up-map.glb` model, rendered on the section background with no surrounding card. Falls back to
 * the 2D SVG map when WebGL is unavailable.
 */
export default function UpMap3D({
  selected,
  onSelect,
}: {
  selected: string
  onSelect: (name: string) => void
}) {
  const [supported] = useState(webglAvailable)
  const [failed, setFailed] = useState(false)
  if (!supported || failed) return <DistrictMap selected={selected} onSelect={onSelect} />
  return <Stage selected={selected} onSelect={onSelect} onFail={() => setFailed(true)} />
}

function Stage({
  selected,
  onSelect,
  onFail,
}: {
  selected: string
  onSelect: (name: string) => void
  onFail: () => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const hoverLabel = useRef<HTMLDivElement>(null)
  const selLabel = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<UpMapScene | null>(null)
  const selectRef = useRef(onSelect)
  const selectedRef = useRef(selected)
  const failRef = useRef(onFail)
  selectRef.current = onSelect
  selectedRef.current = selected
  failRef.current = onFail
  const [hovered, setHovered] = useState('')

  useEffect(() => {
    const el = host.current
    if (!el) return
    let disposed = false
    let io: IntersectionObserver | null = null
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const init = async () => {
      try {
        const { buildUpMapScene } = await import('./upMapScene')
        const built = await buildUpMapScene({
          host: el,
          reduced,
          hoverLabel: hoverLabel.current!,
          selLabel: selLabel.current!,
          onHover: (name) => setHovered(name),
          onPick: (name) => selectRef.current(name),
        })
        if (disposed) {
          built.dispose()
          return
        }
        sceneRef.current = built
        built.setSelected(selectedRef.current)
        // Test hook: only in dev or automated browsers.
        if (import.meta.env.DEV || navigator.webdriver)
          window.__upMap = {
            inspect: () => built.inspect(),
            screenOf: (name) => built.screenOf(name),
          }
      } catch {
        if (!disposed) failRef.current()
      }
    }

    // Lazy-init the WebGL scene once the section is near the viewport.
    io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io?.disconnect()
          io = null
          void init()
        }
      },
      { rootMargin: '300px 0px' },
    )
    io.observe(el)
    return () => {
      disposed = true
      io?.disconnect()
      sceneRef.current?.dispose()
      sceneRef.current = null
      delete window.__upMap
    }
  }, [])

  useEffect(() => {
    sceneRef.current?.setSelected(selected)
  }, [selected])

  return (
    <div className="ix-map3d" ref={host}>
      <div
        className="ix-map3d-canvas"
        role="img"
        aria-label="Interactive 3D map of Uttar Pradesh with 75 districts. Districts with demo projects carry a pin. Use the district selector below the map to choose one."
      />
      <div className="ix-map3d-label ix-map3d-hover" ref={hoverLabel} aria-hidden="true" />
      <div className="ix-map3d-label ix-map3d-sel" ref={selLabel} aria-hidden="true" />
      <p className="ix-map3d-hint" aria-live="polite">
        {hovered || 'Explore 75 districts'}
        <span>Hover or tap a district. Pins mark demo projects.</span>
      </p>
    </div>
  )
}

import { useEffect, useRef } from 'react'
import { AnimatePresence, motion, useMotionValueEvent } from 'motion/react'
import type { MotionValue } from 'motion/react'
import { useState } from 'react'
import type { OceanSpanHandle } from './oceanSpan'
import { AGENTS, PIN_STORIES, pinReveal, smooth } from './timeline'

const AGENT_COL: Record<string, string> = {
  match: '#c79cea',
  project: '#47a9f1',
  team: '#983dca',
  help: '#8cc9f6',
  impact: '#d4eafc',
}

/** Cards and chips anchored to 3D objects: positions are projected from the scene every frame. */
export function Anchored({
  handleRef,
  progress,
}: {
  handleRef: React.RefObject<OceanSpanHandle | null>
  progress: MotionValue<number>
}) {
  const cardRefs = useRef<(HTMLDivElement | null)[]>([])
  const chipRefs = useRef<(HTMLDivElement | null)[]>([])
  useEffect(() => {
    let raf = 0
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const h = handleRef.current
      if (!h) return
      const p = progress.get()
      const vw = window.innerWidth
      const vh = window.innerHeight
      PIN_STORIES.forEach((s, i) => {
        const el = cardRefs.current[i]
        if (!el) return
        const pt = h.project('pin_' + s.pin)
        const r = pinReveal(p, i) * (1 - smooth(0.33, 0.38, p))
        if (!pt || !pt.visible || r < 0.01) {
          el.style.opacity = '0'
          return
        }
        const right = i % 2 === 0
        const w = el.offsetWidth
        const x = Math.min(vw - w - 12, Math.max(12, right ? pt.x + 40 : pt.x - w - 40))
        const y = Math.min(vh - 90, Math.max(86, pt.y + (i < 2 ? -92 : i === 2 ? -30 : 34)))
        el.style.opacity = String(r)
        el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${0.9 + r * 0.1})`
      })
      AGENTS.forEach((a, i) => {
        const el = chipRefs.current[i]
        if (!el) return
        const pt = h.project('agent_' + a.id)
        const r = smooth(0.43, 0.48, p) * (1 - smooth(0.6, 0.66, p))
        if (!pt || !pt.visible || r < 0.01) {
          el.style.opacity = '0'
          return
        }
        el.style.opacity = String(r)
        el.style.transform = `translate3d(${Math.min(vw - 130, pt.x + 22)}px, ${pt.y - 14}px, 0)`
      })
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [handleRef, progress])
  return (
    <div aria-hidden="true">
      {PIN_STORIES.map((s, i) => (
        <div
          key={s.pin}
          ref={(el) => {
            cardRefs.current[i] = el
          }}
          className="ix-pincard ix-glass ix-desktop-only"
          style={{ opacity: 0 }}
        >
          <b>{s.title}</b>
          <span>{s.meta}</span>
        </div>
      ))}
      {AGENTS.map((a, i) => (
        <div
          key={a.id}
          ref={(el) => {
            chipRefs.current[i] = el
          }}
          className="ix-chip"
          style={{ opacity: 0, color: AGENT_COL[a.id], borderColor: AGENT_COL[a.id] }}
        >
          {a.id}
        </div>
      ))}
    </div>
  )
}

/** Mobile replacement for projected cards: one compact card for the latest lit pin. */
export function MobilePinCard({ progress }: { progress: MotionValue<number> }) {
  const [idx, setIdx] = useState(-1)
  useMotionValueEvent(progress, 'change', (p) => {
    let n = -1
    PIN_STORIES.forEach((_, i) => {
      if (pinReveal(p, i) > 0.6) n = i
    })
    if (p > 0.4) n = -1
    setIdx((cur) => (cur === n ? cur : n))
  })
  const s = idx >= 0 ? PIN_STORIES[idx] : null
  return (
    <AnimatePresence mode="wait">
      {s && (
        <motion.div
          key={s.pin}
          className="ix-mobile-card ix-glass"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ duration: 0.25 }}
        >
          <div style={{ fontSize: 13, fontWeight: 700 }}>{s.title}</div>
          <div style={{ fontSize: 11, color: 'rgba(214,222,255,.85)' }}>{s.meta}</div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

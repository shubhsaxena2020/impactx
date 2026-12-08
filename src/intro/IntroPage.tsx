import { useCallback, useEffect, useMemo, useRef } from 'react'
import { motion, useMotionValue, useScroll } from 'motion/react'
import OceanBackground from './OceanBackground'
import Nav from './Nav'
import { Anchored, MobilePinCard } from './Overlays'
import { AgentsSection, FinalSection, Hero, HowSection, UpSection } from './sections'
import type { OceanSpanHandle } from './oceanSpan'
import './intro.css'

export default function IntroPage() {
  const handleRef = useRef<OceanSpanHandle | null>(null)
  const progress = useMotionValue(0)
  const { scrollYProgress } = useScroll()
  const reducedMotion = useMemo(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  )
  const mobile = useMemo(() => window.innerWidth < 768, [])
  const lowPower = mobile || (navigator.hardwareConcurrency ?? 8) <= 4

  const onHandle = useCallback(
    (h: OceanSpanHandle | null) => {
      handleRef.current = h
      h?.setProgress(progress.get())
    },
    [progress],
  )

  useEffect(() => {
    const update = (p: number) => {
      progress.set(p)
      handleRef.current?.setProgress(p)
    }
    update(scrollYProgress.get())
    return scrollYProgress.on('change', update)
  }, [scrollYProgress, progress])

  useEffect(() => {
    const prev = document.title
    document.title = 'SevaSetu: Bridge of service'
    document.documentElement.style.background = '#05061a'
    return () => {
      document.title = prev
      document.documentElement.style.background = ''
    }
  }, [])

  return (
    <div className="ix-root">
      <OceanBackground onHandle={onHandle} reducedMotion={reducedMotion} lowPower={lowPower} />
      <motion.div className="ix-progress" style={{ scaleX: scrollYProgress }} aria-hidden="true" />
      <Nav />
      {mobile ? <MobilePinCard progress={progress} /> : null}
      <Anchored handleRef={handleRef} progress={progress} />
      <main className="ix-main">
        <Hero progress={progress} />
        <UpSection progress={progress} />
        <AgentsSection progress={progress} />
        <HowSection progress={progress} />
        <FinalSection progress={progress} />
      </main>
    </div>
  )
}

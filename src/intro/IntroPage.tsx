import { useCallback, useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import OceanBackground from './OceanBackground'
import Nav from './Nav'
import {
  AgentsSection,
  ArchitectureSection,
  FaqSection,
  FinalSection,
  Footer,
  Hero,
  HowSection,
  KitStory,
  OrganisationSection,
  ProblemSection,
  ProjectsSection,
  ServiceSection,
  TrustSection,
} from './sections'
import type { OceanSpanHandle } from './oceanSpan'
import './intro.css'

gsap.registerPlugin(ScrollTrigger)

export default function IntroPage() {
  const root = useRef<HTMLDivElement>(null)
  const handle = useRef<OceanSpanHandle | null>(null)
  const [active, setActive] = useState(0)
  const [failed, setFailed] = useState(false)
  const [ready, setReady] = useState(false)
  const [reduced, setReduced] = useState(
    () => matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const lowPower = innerWidth < 768 || (navigator.hardwareConcurrency ?? 8) <= 4
  const onHandle = useCallback((h: OceanSpanHandle | null) => {
    handle.current = h
    setReady(!!h)
    ScrollTrigger.refresh()
  }, [])
  const onFailure = useCallback(() => setFailed(true), [])
  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduced(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  useEffect(() => {
    const prev = document.title
    document.title = 'SevaSetu — Your time. Your community. Connected.'
    const context = gsap.context(() => {
      const chapters = gsap.utils.toArray<HTMLElement>('.ix-chapter')
      const clipMobileChapters = () => {
        if (!lowPower || innerWidth >= 768) return
        const stage = root.current?.querySelector('.ix-kit-stage')?.getBoundingClientRect()
        if (!stage) return
        chapters.forEach((chapter) => {
          const rect = chapter.getBoundingClientRect()
          const top = Math.max(0, Math.min(rect.height, stage.bottom - rect.top))
          chapter.style.clipPath = `inset(${top}px 0 0)`
        })
      }
      const kit = { progress: 0 }
      gsap.to(kit, {
        progress: 4,
        ease: 'none',
        onUpdate: () => {
          handle.current?.setKitProgress(kit.progress)
          setActive(Math.min(4, Math.round(kit.progress)))
        },
        scrollTrigger: {
          trigger: chapters[0],
          endTrigger: chapters[4],
          start: lowPower ? 'top top+=76' : 'center center',
          end: lowPower ? 'top top+=76' : 'center center',
          scrub: true,
          invalidateOnRefresh: true,
        },
      })
      ScrollTrigger.create({
        trigger: root.current,
        start: 'top top',
        endTrigger: '#walk-the-bridge',
        end: 'center center',
        onUpdate: (self) => {
          handle.current?.setProgress(self.progress)
          clipMobileChapters()
        },
        onRefresh: clipMobileChapters,
      })
      gsap.to('.ix-progress', {
        scaleX: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: root.current,
          start: 'top top',
          end: 'bottom bottom',
          scrub: reduced ? true : 0.2,
        },
      })
    }, root)
    let refreshFrame = 0
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(refreshFrame)
      refreshFrame = requestAnimationFrame(() => ScrollTrigger.refresh())
    })
    if (root.current) observer.observe(root.current)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(refreshFrame)
      document.title = prev
      context.revert()
      root.current?.querySelectorAll<HTMLElement>('.ix-chapter').forEach((chapter) => {
        chapter.style.removeProperty('clip-path')
      })
    }
  }, [reduced, lowPower, ready])
  return (
    <div ref={root} className="ix-root">
      <a className="ix-skip" href="#main">
        Skip to content
      </a>
      <OceanBackground
        onHandle={onHandle}
        onFailure={onFailure}
        reducedMotion={reduced}
        lowPower={lowPower}
      />
      <div className="ix-progress" aria-hidden="true" />
      <Nav />
      <main id="main" className="ix-main">
        <Hero />
        <ProblemSection />
        <KitStory active={active} fallback={failed || reduced || !ready} />
        <ProjectsSection />
        <AgentsSection />
        <HowSection />
        <TrustSection />
        <ServiceSection />
        <OrganisationSection />
        <ArchitectureSection />
        <FaqSection />
        <FinalSection />
      </main>
      <Footer />
    </div>
  )
}

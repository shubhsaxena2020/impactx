import { useCallback, useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import OceanBackground from './OceanBackground'
import Nav from './Nav'
import BridgeStory from './BridgeStory'
import { bridgeChapter } from './bridgeMotion'
import {
  AgentsSection,
  ArchitectureSection,
  FaqSection,
  FinalSection,
  Footer,
  Hero,
  HowSection,
  OrganisationSection,
  ProblemSection,
  ProjectsSection,
  ServiceSection,
  TrustSection,
} from './sections'
import type { OceanSpanHandle } from './oceanSpan'
import { installIntroMotion } from './motion'
import { installSmoothScroll } from './smoothScroll'
import 'lenis/dist/lenis.css'
import './palette.css'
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
    if (!root.current) return
    return installIntroMotion(root.current, reduced)
  }, [reduced])
  useEffect(() => {
    if (!root.current || reduced) return
    return installSmoothScroll(root.current)
  }, [reduced])
  useEffect(() => {
    const prev = document.title
    document.title = 'SevaSetu — Your time. Your community. Connected.'
    const context = gsap.context(() => {
      const story = { progress: 0 }
      if (!reduced && !failed && ready) {
        gsap.to(story, {
          progress: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: '#bridge-story',
            pin: '.ix-bridge-stage',
            start: 'top top+=76',
            end: () => `+=${innerHeight * 5}`,
            scrub: true,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              handle.current?.setBridgeProgress(self.progress, self.isActive)
              setActive(bridgeChapter(self.progress))
            },
            onToggle: (self) => handle.current?.setBridgeProgress(self.progress, self.isActive),
          },
        })
      } else {
        setActive(0)
        handle.current?.setBridgeProgress(0, false)
      }
      const sections = gsap.utils.toArray<HTMLElement>('.ix-main > section')
      let centres: number[] = []
      const measure = () => {
        centres = sections.map((section, i) =>
          i === 0
            ? 0
            : scrollY +
              section.getBoundingClientRect().top +
              Math.min(section.clientHeight, innerHeight) / 2 -
              innerHeight / 2,
        )
      }
      const updateView = () => {
        let i = 0
        while (i < centres.length - 2 && scrollY > centres[i + 1]) i++
        const fraction = Math.max(
          0,
          Math.min(1, (scrollY - centres[i]) / Math.max(1, centres[i + 1] - centres[i])),
        )
        handle.current?.setProgress((i + fraction) / (sections.length - 1))
      }
      // Reduced-motion scrolling can arrive before ScrollTrigger's first refresh.
      measure()
      ScrollTrigger.create({
        trigger: root.current,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: updateView,
        onRefresh: () => {
          measure()
          updateView()
        },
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
    }
  }, [reduced, lowPower, ready, failed])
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
        <BridgeStory active={active} fallback={failed || reduced || !ready} />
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
import './bridge.css'
import './round2.css'
import './round3.css'

import Lenis from 'lenis'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

/**
 * Lenis smooth scrolling for the intro page only, driven by GSAP's ticker so the
 * pinned bridge story and every ScrollTrigger stay in step. Returns a cleanup.
 * In-page `#anchor` links go through lenis.scrollTo with the sticky-header offset.
 */
export function installSmoothScroll(root: HTMLElement) {
  const lenis = new Lenis({ autoRaf: false, anchors: false })
  lenis.on('scroll', ScrollTrigger.update)
  const tick = (time: number) => lenis.raf(time * 1000)
  gsap.ticker.add(tick)
  gsap.ticker.lagSmoothing(0)

  const onClick = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey) return
    const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href^="#"]')
    const hash = link?.getAttribute('href')
    if (!link || !hash || hash === '#') return
    const target = document.getElementById(decodeURIComponent(hash.slice(1)))
    if (!target) return
    event.preventDefault()
    // Lenis subtracts both scroll-margin-top (76px, the sticky header) and the root
    // scroll-padding-top; cancel the latter so sections land just under the header.
    const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
    const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0
    // Lazy content can change the page height mid-flight; re-aim once if we landed off.
    const go = (duration: number, retries: number) =>
      lenis.scrollTo(target, {
        offset: padding,
        duration,
        onComplete: () => {
          if (retries > 0 && Math.abs(target.getBoundingClientRect().top - margin) > 4)
            go(0.6, retries - 1)
        },
      })
    go(1.3, 2)
    history.replaceState(null, '', hash)
  }
  root.addEventListener('click', onClick)

  return () => {
    root.removeEventListener('click', onClick)
    gsap.ticker.remove(tick)
    gsap.ticker.lagSmoothing(500, 33)
    lenis.destroy()
  }
}

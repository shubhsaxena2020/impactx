import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

/** Cards that lean toward the pointer and catch a spotlight. */
export const TILT =
  '.ix-person, .ix-project-card, .ix-track-step, .ix-trust-grid article, .ix-arch-node, .ix-safety-preview, .ix-how-promise, .ix-agent-principle'
/** Everything that glides in as it scrolls into view. */
const REVEAL = `${TILT}, .ix-section-head, .ix-map-panel, .ix-console, .ix-org-board, .ix-certificate, .ix-faq-list details, .ix-role-tabs, .ix-org-layout h2`
const MAGNETIC = '.ix-btn, .ix-arrow-link, .ix-text-button'

/**
 * Pointer- and scroll-driven motion for the intro. Returns a cleanup function.
 * Nothing runs for reduced motion or on coarse (touch-only) pointers, except the
 * scroll reveals, which stay on for touch because they are triggered by scrolling.
 */
export function installIntroMotion(root: HTMLElement, reduced: boolean) {
  if (reduced) return () => {}
  const fine = matchMedia('(pointer: fine)').matches
  const cleanups: (() => void)[] = []

  // ---- scroll reveals, staggered per batch
  const ctx = gsap.context(() => {
    const targets = gsap.utils.toArray<HTMLElement>(REVEAL, root)
    gsap.set(targets, { opacity: 0, y: 46, filter: 'blur(6px)' })
    ScrollTrigger.batch(targets, {
      start: 'top 90%',
      once: true,
      onEnter: (batch) =>
        gsap.to(batch, {
          opacity: 1,
          y: 0,
          filter: 'blur(0px)',
          duration: 0.9,
          stagger: 0.09,
          ease: 'power3.out',
          clearProps: 'filter,transform',
        }),
    })
  }, root)
  cleanups.push(() => ctx.revert())

  if (fine) {
    // ---- neon glow that follows the cursor
    const glow = document.createElement('div')
    glow.className = 'ix-cursor-glow'
    glow.setAttribute('aria-hidden', 'true')
    root.appendChild(glow)
    const glowX = gsap.quickTo(glow, 'x', { duration: 0.6, ease: 'power3' })
    const glowY = gsap.quickTo(glow, 'y', { duration: 0.6, ease: 'power3' })

    let tilted: HTMLElement | null = null
    let pulled: HTMLElement | null = null
    const release = (el: HTMLElement | null, props: string[]) => {
      if (!el) return
      for (const p of props) el.style.removeProperty(p)
      el.classList.remove('is-hot')
    }
    const move = (e: PointerEvent) => {
      glowX(e.clientX)
      glowY(e.clientY)
      glow.style.opacity = '1'
      const target = e.target as Element | null
      // Tilt + spotlight
      const card = target?.closest<HTMLElement>(TILT) ?? null
      if (card !== tilted) {
        release(tilted, ['--rx', '--ry', '--mx', '--my'])
        tilted = card
      }
      if (card) {
        const r = card.getBoundingClientRect()
        const px = (e.clientX - r.left) / r.width
        const py = (e.clientY - r.top) / r.height
        card.classList.add('is-hot')
        card.style.setProperty('--ry', `${((px - 0.5) * 9).toFixed(2)}deg`)
        card.style.setProperty('--rx', `${((0.5 - py) * 7).toFixed(2)}deg`)
        card.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`)
        card.style.setProperty('--my', `${(py * 100).toFixed(1)}%`)
      }
      // Magnetic buttons
      const button = target?.closest<HTMLElement>(MAGNETIC) ?? null
      if (button !== pulled) {
        release(pulled, ['--bx', '--by'])
        pulled = button
      }
      if (button) {
        const r = button.getBoundingClientRect()
        button.style.setProperty('--bx', `${((e.clientX - r.left - r.width / 2) * 0.25).toFixed(1)}px`)
        button.style.setProperty('--by', `${((e.clientY - r.top - r.height / 2) * 0.3).toFixed(1)}px`)
      }
    }
    const leave = () => {
      glow.style.opacity = '0'
      release(tilted, ['--rx', '--ry', '--mx', '--my'])
      release(pulled, ['--bx', '--by'])
      tilted = pulled = null
    }
    root.addEventListener('pointermove', move, { passive: true })
    root.addEventListener('pointerleave', leave)
    cleanups.push(() => {
      root.removeEventListener('pointermove', move)
      root.removeEventListener('pointerleave', leave)
      glow.remove()
    })
  }
  return () => cleanups.forEach((c) => c())
}

import { useState } from 'react'
import type { ReactNode } from 'react'
import { Pause, Play } from 'lucide-react'
import { useReducedMotion } from 'motion/react'

export interface Slide {
  eyebrow: string
  title: string
  cta: ReactNode
  art: ReactNode
}

export function Carousel({ slides, label }: { slides: Slide[]; label: string }) {
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [hover, setHover] = useState(false)
  const reduced = useReducedMotion()
  const running = playing && !hover && !reduced
  return (
    <section
      className="sv-carousel"
      aria-roledescription="carousel"
      aria-label={label}
      data-running={running}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
    >
      <div className="sv-slides" aria-live={running ? 'off' : 'polite'}>
        {slides.map((s, i) => (
          <div
            key={s.title}
            className="sv-slide"
            data-active={i === index}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${slides.length}`}
            inert={i !== index}
          >
            <div className="sv-slide-copy">
              <p className="sv-slide-eyebrow">{s.eyebrow}</p>
              <h2>{s.title}</h2>
              {s.cta}
            </div>
            <div className="sv-slide-art" aria-hidden="true">
              {s.art}
            </div>
          </div>
        ))}
      </div>
      <div className="sv-carousel-bar">
        <button
          className="sv-carousel-pause"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? 'Pause slides' : 'Play slides'}
        >
          {playing ? <Pause size={18} /> : <Play size={18} />}
        </button>
        <div className="sv-dots">
          {slides.map((s, i) => (
            <button
              key={s.title}
              className="sv-dot"
              aria-label={`Show slide ${i + 1}: ${s.title}`}
              aria-current={i === index}
              onClick={() => setIndex(i)}
            >
              <span
                key={i === index ? `on-${index}` : `off-${i}`}
                className="sv-dot-fill"
                data-state={i < index ? 'done' : i === index ? 'run' : 'idle'}
                onAnimationEnd={() => i === index && setIndex((index + 1) % slides.length)}
              />
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}

const stroke = {
  fill: 'none',
  strokeWidth: 3,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

function Defs({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#7a35c4" />
        <stop offset=".5" stopColor="#3a4fd6" />
        <stop offset="1" stopColor="#47a6f0" />
      </linearGradient>
    </defs>
  )
}

export function CertificateArt() {
  return (
    <svg viewBox="0 0 280 190" width="100%" height="100%">
      <Defs id="g1" />
      <rect x="50" y="68" width="190" height="104" rx="14" fill="#ffffff14" stroke="#ffffff33" />
      <rect x="40" y="36" width="200" height="112" rx="14" fill="#ffffff1c" stroke="#ffffff55" />
      <rect x="30" y="8" width="210" height="116" rx="14" fill="#ffffff" />
      <path d="M52 40h96M52 58h140M52 76h110" stroke="#d9d9e6" {...stroke} />
      <circle cx="205" cy="92" r="20" fill="none" stroke="url(#g1)" strokeWidth="4" />
      <path d="M195 92l7 7 12-14" stroke="url(#g1)" {...stroke} strokeWidth={4} />
    </svg>
  )
}

export function FriendsArt() {
  return (
    <svg viewBox="0 0 280 190" width="100%" height="100%">
      <Defs id="g2" />
      <circle cx="100" cy="62" r="26" fill="#ffffff" />
      <path d="M52 156c0-30 20-52 48-52s48 22 48 52" fill="#ffffff" />
      <circle cx="184" cy="72" r="22" fill="none" stroke="url(#g2)" strokeWidth="4" />
      <path
        d="M142 160c0-26 18-46 42-46s42 20 42 46"
        fill="none"
        stroke="url(#g2)"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path d="M214 30v24M202 42h24" stroke="#ffffff" {...stroke} />
    </svg>
  )
}

export function SaathiArt() {
  return (
    <svg viewBox="0 0 280 190" width="100%" height="100%">
      <Defs id="g3" />
      <rect x="24" y="20" width="170" height="62" rx="18" fill="#ffffff" />
      <path d="M44 44h110M44 62h70" stroke="#d9d9e6" {...stroke} />
      <rect
        x="86"
        y="98"
        width="170"
        height="62"
        rx="18"
        fill="#ffffff1c"
        stroke="url(#g3)"
        strokeWidth="3"
      />
      <path d="M106 122h110M106 140h60" stroke="#ffffffaa" {...stroke} />
      <path d="M232 30l5 11 11 5-11 5-5 11-5-11-11-5 11-5z" fill="url(#g3)" />
    </svg>
  )
}

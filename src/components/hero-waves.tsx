import { motion, useReducedMotion } from 'motion/react'

export function HeroWaves() {
  const reduced = useReducedMotion()
  return (
    <svg
      className="hero-waves"
      viewBox="0 0 1440 500"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="wave-color">
          <stop stopColor="#FC034D" />
          <stop offset=".4" stopColor="#B426FF" />
          <stop offset="1" stopColor="#1576FC" />
        </linearGradient>
      </defs>
      {Array.from({ length: 7 }, (_, i) => (
        <motion.path
          key={i}
          d={`M-100 ${160 + i * 19} C180 ${-70 + i * 19}, 390 ${440 + i * 19}, 720 ${180 + i * 19} S1110 ${400 + i * 19}, 1540 ${140 + i * 19}`}
          fill="none"
          stroke="url(#wave-color)"
          strokeWidth="1"
          opacity={0.17 + i * 0.035}
          animate={reduced ? undefined : { y: [0, 16, 0] }}
          transition={{ duration: 9 + i, repeat: Infinity, ease: 'easeInOut' }}
        />
      ))}
    </svg>
  )
}

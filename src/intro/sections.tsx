import { useState } from 'react'
import { Link } from 'react-router'
import { animate, AnimatePresence, motion, useMotionValueEvent, useTransform } from 'motion/react'
import type { MotionValue } from 'motion/react'
import { AGENTS, clamp01 } from './timeline'

/** Fades a sticky panel in and out against the page progress without scroll-jacking. */
function Scene({
  progress,
  range,
  height,
  id,
  className = '',
  label,
  children,
}: {
  progress: MotionValue<number>
  range: [number, number, number, number]
  height: string
  id: string
  className?: string
  label: string
  children: React.ReactNode
}) {
  const opacity = useTransform(progress, range, [0, 1, 1, 0])
  const y = useTransform(progress, range, [28, 0, 0, -28])
  const visibility = useTransform(opacity, (v) => (v < 0.02 ? 'hidden' : 'visible'))
  return (
    <section id={id} className="ix-scene" style={{ height }} aria-label={label}>
      <motion.div className={`ix-panel ${className}`} style={{ opacity, y, visibility }}>
        {children}
      </motion.div>
    </section>
  )
}

export function Hero({ progress }: { progress: MotionValue<number> }) {
  return (
    <Scene
      progress={progress}
      range={[-0.01, 0, 0.09, 0.17]}
      height="135vh"
      id="top"
      label="Introduction"
      className="ix-scrim-l"
    >
      <div className="ix-col">
        <p className="ix-eyebrow">Youth volunteering · Uttar Pradesh first</p>
        <h1 className="ix-h1">
          Bridge of <span className="ix-grad">service.</span>
        </h1>
        <p className="ix-lede">
          SevaSetu connects young people with small, real community projects near them, matches them
          with AI agents that explain every choice, and gives them a verified record of the hours
          they serve.
        </p>
        <div className="ix-row">
          <Link className="ix-btn ix-btn-primary" to="/projects">
            Find a project
          </Link>
          <Link className="ix-btn" to="/org/post">
            Post a project
          </Link>
          <Link className="ix-btn" to="/help">
            Ask for help
          </Link>
        </div>
      </div>
    </Scene>
  )
}

export function UpSection({ progress }: { progress: MotionValue<number> }) {
  return (
    <Scene
      progress={progress}
      range={[0.15, 0.2, 0.33, 0.39]}
      height="200vh"
      id="uttar-pradesh"
      label="Uttar Pradesh needs you"
      className="ix-scrim-l"
    >
      <div className="ix-col" style={{ maxWidth: '36rem' }}>
        <p className="ix-eyebrow">75 districts · thousands of small needs</p>
        <h2 className="ix-h2">
          Uttar Pradesh <span className="ix-grad">needs you.</span>
        </h2>
        <p className="ix-lede">
          Ghat clean-ups, reading camps, flood relief, digital help desks. Every pin is a real kind
          of project that an organisation can post and a nearby volunteer can join.
        </p>
      </div>
    </Scene>
  )
}

const STEPS = [
  ['Reading the request', 'Hindi + English understood', '0.4s'],
  ['Searching 40 open projects', 'within 25 km of Lucknow', '0.2s'],
  ['Scoring 12 matches', 'skills, languages, time', '0.3s'],
  ['Checking age and safety rules', '1 needs guardian consent', '0.1s'],
  ['Top 3 ready', 'you decide, the agent suggests', '0.2s'],
]
const AGENT_COL = ['#fc034d', '#4c86f6', '#b426ff', '#ff5a8a', '#48a8f1']

export function AgentsSection({ progress }: { progress: MotionValue<number> }) {
  const [on, setOn] = useState(0)
  const [steps, setSteps] = useState(1)
  useMotionValueEvent(progress, 'change', (p) => {
    const local = clamp01((p - 0.44) / 0.16)
    setOn(Math.min(AGENTS.length - 1, Math.floor(local * AGENTS.length)))
    setSteps(1 + Math.min(STEPS.length - 1, Math.floor(local * STEPS.length)))
  })
  return (
    <Scene
      progress={progress}
      range={[0.4, 0.45, 0.59, 0.65]}
      height="200vh"
      id="agents"
      label="Agents at work"
      className="ix-scrim-l"
    >
      <div className="ix-col" style={{ maxWidth: '35rem', gap: 16 }}>
        <p className="ix-eyebrow">AI suggests · you decide</p>
        <h2 className="ix-h2">
          Agents <span className="ix-grad">at work.</span>
        </h2>
        <div style={{ display: 'grid', gap: 4 }}>
          {AGENTS.map((a, i) => (
            <div
              key={a.id}
              className="ix-agent"
              data-on={i === on}
              style={{ ['--c' as string]: AGENT_COL[i] }}
            >
              <i />
              <div>
                <b>{a.name}</b>
                <p>{a.line}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="ix-glass ix-steps" aria-live="off">
          <AnimatePresence initial={false}>
            {STEPS.slice(0, steps).map(([t, r, d], i) => (
              <motion.div
                key={t}
                className="ix-step"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.25 }}
              >
                <em>{i === steps - 1 && steps < STEPS.length ? '›' : '✓'}</em>
                <span>
                  {t} <span style={{ opacity: 0.6 }}>· {r}</span>
                </span>
                <small>{d}</small>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </Scene>
  )
}

const HOW = [
  [
    '1',
    'Post',
    'An organisation describes a project in plain words. The project agent drafts roles, shifts and safety needs.',
    '#fc034d',
  ],
  [
    '2',
    'Match & team',
    'Volunteers are ranked with a score and a reason. The team agent balances groups and flags what a human must decide.',
    '#b426ff',
  ],
  [
    '3',
    'Serve & get verified',
    'Check in on site, the organiser confirms the hours, and a certificate of service with a QR code is issued.',
    '#4c86f6',
  ],
] as const

export function HowSection({ progress }: { progress: MotionValue<number> }) {
  return (
    <Scene
      progress={progress}
      range={[0.63, 0.68, 0.8, 0.86]}
      height="170vh"
      id="how-it-works"
      label="How it works"
      className="ix-scrim-b"
    >
      <div
        style={{
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          gap: 26,
          alignSelf: 'flex-end',
        }}
      >
        <h2 className="ix-h2" style={{ fontSize: 'clamp(36px, 5.2vw, 84px)' }}>
          How it <span className="ix-grad">works.</span>
        </h2>
        <div className="ix-steps3">
          {HOW.map(([n, t, d, c], i) => (
            <motion.article
              key={n}
              className="ix-glass ix-step3"
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: false, amount: 0.3 }}
              transition={{ duration: 0.5, delay: i * 0.12 }}
            >
              <div className="ix-ring" style={{ ['--rc' as string]: c }} aria-hidden="true">
                {n}
              </div>
              <div>
                <h3>{t}</h3>
                <p>{d}</p>
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </Scene>
  )
}

const STATS = [
  ['Projects posted', 128],
  ['Youth volunteers', 2450],
  ['Verified hours', 18640],
] as const

function Counter({ value, run }: { value: number; run: boolean }) {
  const [v, setV] = useState(0)
  useMotionValueEventOnce(run, value, setV)
  return <>{v.toLocaleString('en-IN')}</>
}
function useMotionValueEventOnce(run: boolean, value: number, set: (n: number) => void) {
  const [done, setDone] = useState(false)
  if (run && !done) {
    setDone(true)
    animate(0, value, { duration: 1.6, ease: 'easeOut', onUpdate: (n) => set(Math.round(n)) })
  }
}

export function FinalSection({ progress }: { progress: MotionValue<number> }) {
  const [run, setRun] = useState(false)
  useMotionValueEvent(progress, 'change', (p) => setRun((r) => r || p > 0.9))
  return (
    <Scene
      progress={progress}
      range={[0.84, 0.9, 1.1, 1.2]}
      height="150vh"
      id="join"
      label="Join SevaSetu"
      className="ix-scrim-l"
    >
      <div className="ix-col" style={{ maxWidth: '40rem' }}>
        <p className="ix-eyebrow">Serve · get verified hours</p>
        <h2 className="ix-h2">
          Walk the <span className="ix-grad">bridge.</span>
        </h2>
        <div className="ix-stats">
          {STATS.map(([label, n]) => (
            <div key={label} className="ix-glass ix-stat">
              <strong>
                <Counter value={n} run={run} />
              </strong>
              <span>{label}</span>
            </div>
          ))}
        </div>
        <p className="ix-demo">Demo data · not real figures</p>
        <div className="ix-row">
          <Link className="ix-btn ix-btn-primary" to="/projects">
            Find a project
          </Link>
          <Link className="ix-btn" to="/org/post">
            Post a project
          </Link>
          <Link className="ix-btn" to="/help">
            Ask for help
          </Link>
        </div>
      </div>
    </Scene>
  )
}

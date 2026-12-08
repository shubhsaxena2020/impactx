import { useRef, useState } from 'react'
import { Link } from 'react-router'
import {
  ArrowUpRight,
  Sparkles,
  Users,
  BadgeCheck,
  Award,
  Phone,
  Plus,
  Minus,
  GraduationCap,
  HeartHandshake,
  Building2,
  Quote,
  Check,
} from 'lucide-react'
import { useReducedMotion } from 'motion/react'
import { NumberTicker } from '@/components/ui/number-ticker'
import { AnimatedBeam } from '@/components/ui/animated-beam'
import { BentoGrid } from '@/components/ui/bento-grid'
import { Marquee } from '@/components/ui/marquee'
import { Logo, ArrowLink, Avatar, Pill, Scene } from '@/components/shared'
import { useApp } from '@/store'
import { HeroWaves } from '@/components/hero-waves'
const paths = [
  {
    title: 'For the curious',
    label: 'I want to learn',
    text: 'Bring a goal, a question, or a big idea. Find a guide who gets where you want to go.',
    icon: GraduationCap,
    to: '/learn/start',
  },
  {
    title: 'For the generous',
    label: 'I want to guide',
    text: 'Turn what you know into someone else’s next step. Set your terms and make a difference.',
    icon: HeartHandshake,
    to: '/login?role=guide',
  },
  {
    title: 'For the collective',
    label: 'Bring your people',
    text: 'Build balanced learning circles with the right guides. See every person move forward.',
    icon: Building2,
    to: '/login?role=org',
  },
]
function Connection() {
  const container = useRef<HTMLDivElement>(null)
  const a = useRef<HTMLDivElement>(null)
  const b = useRef<HTMLDivElement>(null)
  const c = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()
  return (
    <div className="connection" ref={container}>
      <div className="connection-node" ref={a}>
        <Users />
        <span>Learners</span>
      </div>
      <div className="connection-core" ref={b}>
        <Sparkles />
        <span>SevaSetu engine</span>
      </div>
      <div className="connection-node" ref={c}>
        <HeartHandshake />
        <span>Guides</span>
      </div>
      {!reduced && (
        <>
          <AnimatedBeam
            containerRef={container}
            fromRef={a}
            toRef={b}
            gradientStartColor="#b426ff"
            gradientStopColor="#1576fc"
            pathColor="#7c3ea8"
          />
          <AnimatedBeam
            containerRef={container}
            fromRef={b}
            toRef={c}
            gradientStartColor="#b426ff"
            gradientStopColor="#1576fc"
            pathColor="#7c3ea8"
          />
        </>
      )}
    </div>
  )
}
export default function Landing() {
  const { data } = useApp()
  const reduced = useReducedMotion()
  const [faq, setFaq] = useState<number | null>(0)
  const [path, setPath] = useState(0)
  const stats = [
    {
      value: data?.guides.filter((g) => g.published).length ?? 40,
      suffix: '',
      label: 'Verified guides',
    },
    { value: 10, suffix: '', label: 'Fields to explore' },
    { value: 8, suffix: '', label: 'Languages, one purpose' },
    { value: 3, suffix: '', label: 'Ways to grow' },
  ]
  const features = [
    {
      icon: Sparkles,
      title: 'A match that makes sense.',
      text: 'Subject, level, language, time and budget. See exactly why a guide fits your goals.',
      tag: 'AI MATCHMAKING',
      to: '/learn/start',
      className: 'feature-wide',
    },
    {
      icon: Users,
      title: 'Better, together.',
      text: 'Balanced circles. Shared interests. A guide for every group.',
      tag: 'LEARNING CIRCLES',
      to: '/org/start',
      className: '',
    },
    {
      icon: BadgeCheck,
      title: 'People you can trust.',
      text: 'Every guide completes identity and expertise checks before being listed.',
      tag: 'VERIFIED GUIDES',
      to: '/guides',
      className: '',
    },
    {
      icon: Award,
      title: 'Progress you can see.',
      text: 'Clear next steps and a verifiable certificate for each completed session.',
      tag: 'MEANINGFUL RESULTS',
      to: '/learn/results',
      className: '',
    },
    {
      icon: Phone,
      title: 'One conversation away.',
      text: 'Request a time, get notified and meet in your shared learning room.',
      tag: 'SEAMLESS SESSIONS',
      to: '/guides',
      className: '',
    },
  ]
  return (
    <>
      <section className="hero container">
        <HeroWaves />
        <div className="hero-copy">
          <p className="eyebrow">
            <span className="status-dot" />
            TEAM STRANGERS · AI KAUSHAL 2026
          </p>
          <div className="hero-wordmark">
            <Logo />
          </div>
          <h1>
            You have potential.
            <br />
            Find your <span className="serif-word">people.</span>
          </h1>
          <p className="hero-description">
            A bridge between what you know and what comes next.
            <br />
            AI finds the connection. People make the difference.
          </p>
          <p className="hero-location">
            8–9 DECEMBER 2026 <span>✦</span> IIIT LUCKNOW
          </p>
          <div className="row hero-actions">
            <ArrowLink to="/learn/start">I want to learn</ArrowLink>
            <ArrowLink to="/login?role=guide" secondary>
              I want to guide
            </ArrowLink>
          </div>
          <div className="social-proof">
            <div className="avatar-stack">
              {['Aarav Sharma', 'Ananya Iyer', 'Meera Patel', 'Kabir Mehta'].map((n, i) => (
                <Avatar name={n} color={i} key={n} />
              ))}
            </div>
            <div>
              <strong>A little guidance changes everything.</strong>
              <p className="small muted">Real people. Shared knowledge. Lasting impact.</p>
            </div>
          </div>
        </div>
        <div className="hero-art">
          <div className="orbit-label orbit-top">
            <span className="status-dot" />
            POTENTIAL, CONNECTED
          </div>
          <Scene />
          <div className="floating-note note-one">
            <Avatar name="Aarav Sharma" />
            <div>
              <strong>Your next guide</strong>
              <p className="small muted">Knowledge worth sharing.</p>
            </div>
            <BadgeCheck size={18} />
          </div>
          <div className="floating-note note-two">
            <Sparkles size={22} />
            <div>
              <strong>A good fit. Explained.</strong>
              <p className="small muted">AI suggests. You decide.</p>
            </div>
          </div>
          <span className="scene-caption">A network built around you. Drag to explore ↗</span>
        </div>
      </section>
      <section className="stats-strip container" aria-label="Demo community statistics">
        {stats.map((s) => (
          <div key={s.label}>
            <strong>
              {reduced ? s.value : <NumberTicker value={s.value} className="text-inherit" />}
              {s.suffix}
            </strong>
            <span>{s.label}</span>
          </div>
        ))}
        <small className="stats-demo">Demo community</small>
      </section>
      <section className="subjects-strip">
        <div className="container row between">
          <span className="eyebrow">WHAT WILL YOU EXPLORE?</span>
          <Link to="/guides" className="text-link">
            Find your field <ArrowUpRight size={16} />
          </Link>
        </div>
        <Marquee
          pauseOnHover
          repeat={reduced ? 1 : 3}
          className="subject-track container [--gap:2.5rem]"
        >
          {[
            'Python',
            'Design thinking',
            'Career growth',
            'Communication',
            'Data science',
            'Mathematics',
          ].map((s) => (
            <Link to={`/guides?search=${encodeURIComponent(s)}`} key={s}>
              <span>✳</span>
              {s}
            </Link>
          ))}
        </Marquee>
      </section>
      <section className="landing-section container" id="how-it-works">
        <div className="section-top">
          <div>
            <p className="eyebrow">DIFFERENT STARTS. SHARED GROWTH.</p>
            <h2>
              Your journey.
              <br />
              Your kind of impact.
            </h2>
          </div>
          <p className="muted measure-sm">
            Whether you’re finding your footing, sharing your experience, or lifting a whole
            community.
          </p>
        </div>
        <div className="path-tabs" role="tablist" aria-label="How SevaSetu works">
          {paths.map((p, i) => (
            <button
              key={p.title}
              role="tab"
              aria-selected={path === i}
              aria-controls="path-panel"
              id={`path-${i}`}
              onClick={() => setPath(i)}
            >
              <p.icon size={18} />
              {p.label}
            </button>
          ))}
        </div>
        <div id="path-panel" role="tabpanel" aria-labelledby={`path-${path}`} className="how-panel">
          <div>
            <h3>{paths[path].title}</h3>
            <p className="muted">{paths[path].text}</p>
            <ol className="how-steps">
              {(path === 0
                ? [
                    'Tell us what you want to learn',
                    'See your matches and why they fit',
                    'Meet, learn, and take your next step',
                  ]
                : path === 1
                  ? [
                      'Share your expertise and get verified',
                      'Publish your listing on your terms',
                      'Accept requests and help someone grow',
                    ]
                  : [
                      'Bring your goal and your people',
                      'Match guides and create balanced circles',
                      'Track attendance, outcomes and certificates',
                    ]
              ).map((s, i) => (
                <li key={s}>
                  <span>{i + 1}</span>
                  {s}
                </li>
              ))}
            </ol>
            <ArrowLink to={paths[path].to}>{paths[path].label}</ArrowLink>
          </div>
          <Connection />
        </div>
      </section>
      <section className="landing-section container">
        <div className="section-top">
          <div>
            <p className="eyebrow">BUILT FOR THE BREAKTHROUGH</p>
            <h2>
              Less friction.
              <br />
              More forward.
            </h2>
          </div>
          <Link className="text-link" to="/guides">
            Explore what’s possible <ArrowUpRight size={17} />
          </Link>
        </div>
        <BentoGrid className="features-grid">
          {features.map((f) => (
            <article key={f.title} className={`feature panel ${f.className}`}>
              <div className="row between">
                <f.icon size={27} className="accent" />
                <Link to={f.to} aria-label={f.title} className="icon-link">
                  <ArrowUpRight size={19} />
                </Link>
              </div>
              <div>
                <p className="eyebrow">{f.tag}</p>
                <h3>{f.title}</h3>
                <p className="muted">{f.text}</p>
              </div>
              {f.className && (
                <div className="mini-match">
                  <span>YOUR GOAL</span>
                  <span className="mini-line" />
                  <Sparkles size={24} />
                  <span className="mini-line" />
                  <span>
                    YOUR GUIDE <Check size={15} />
                  </span>
                </div>
              )}
            </article>
          ))}
        </BentoGrid>
      </section>
      <section className="landing-section container">
        <div className="section-top">
          <div>
            <p className="eyebrow">THE PEOPLE BEHIND THE PROGRESS</p>
            <h2>
              Knowledge is human.
              <br />
              So are we.
            </h2>
          </div>
          <ArrowLink to="/guides" secondary>
            Meet the guides
          </ArrowLink>
        </div>
        <div className="grid three">
          {(data?.guides ?? []).slice(0, 3).map((g) => (
            <article className="testimonial panel" key={g.id}>
              <Quote className="accent" size={26} />
              <blockquote>{g.reviews[0].text}</blockquote>
              <div className="row">
                <Avatar name={g.reviews[0].name} color={g.color} />
                <div>
                  <strong>{g.reviews[0].name}</strong>
                  <p className="small muted">Demo learner · {g.subjects[0]}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="landing-section container faq-section">
        <div>
          <p className="eyebrow">A LITTLE CLARITY</p>
          <h2>
            Good questions.
            <br />
            Straight answers.
          </h2>
        </div>
        <div>
          {[
            {
              q: 'Do I need to know exactly what I want to learn?',
              a: 'A starting point is enough. Tell us your goal and experience level, and explore guides who can help you shape the next step.',
            },
            {
              q: 'Are all sessions paid?',
              a: 'No. Guides choose whether to offer free or paid sessions. Prices are shown in rupees before you request a session.',
            },
            {
              q: 'How does the matching work?',
              a: 'Every score is explained: subject fit contributes 40 points, level 20, availability 20, language 10 and budget 10. You always see the breakdown.',
            },
            {
              q: 'Can I bring my college or team?',
              a: 'Yes. Organization admins can add a list of members, select guides and create balanced learning circles with shared progress and certificates.',
            },
            {
              q: 'Is this a live service?',
              a: 'This is a complete browser-based demo. Accounts, requests, reviews and certificates are simulated and saved on this device. No real calls, payments or identity checks take place.',
            },
          ].map((item, i) => (
            <div className="faq" key={item.q}>
              <button aria-expanded={faq === i} onClick={() => setFaq(faq === i ? null : i)}>
                {item.q}
                {faq === i ? <Minus size={18} /> : <Plus size={18} />}
              </button>
              {faq === i && <p className="muted">{item.a}</p>}
            </div>
          ))}
        </div>
      </section>
      <section className="container final-cta">
        <Pill good>
          <Sparkles size={14} />
          YOUR NEXT CHAPTER
        </Pill>
        <h2>
          Great things start
          <br />
          with <span className="serif-word">a conversation.</span>
        </h2>
        <ArrowLink to="/learn/start">Find your person</ArrowLink>
        <p className="small muted">Your ambition. Someone’s experience. Endless possibility.</p>
      </section>
      <footer className="container footer">
        <div>
          <Logo />
          <p className="small muted">Potential, connected.</p>
        </div>
        <div className="row">
          <Link to="/guides">Explore guides</Link>
          <Link to="/login?role=guide">Become a guide</Link>
          <Link to="/login?role=org">For organizations</Link>
        </div>
        <p className="small muted">
          © {new Date().getFullYear()} SevaSetu · Team Strangers. Bridge of service.
        </p>
      </footer>
    </>
  )
}

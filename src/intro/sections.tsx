import { lazy, Suspense, useState } from 'react'
import { Link } from 'react-router'
import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  CheckCheck,
  Clock3,
  FileCheck2,
  Fingerprint,
  HeartHandshake,
  MapPin,
  QrCode,
  ShieldCheck,
  Users,
  WifiOff,
} from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { freshState, organisations, projects, volunteers } from '../community/seed'
import { demoCounts, kitChapters } from './demo'
const AgentConsole = lazy(() => import('./AgentConsole'))

export function Actions() {
  return (
    <div className="ix-actions">
      <Link className="ix-btn ix-primary" to="/volunteer/match">
        Find a project <ArrowRight size={17} />
      </Link>
      <Link className="ix-btn" to="/org/post">
        Post a project
      </Link>
      <Link className="ix-plain-link" to="/help">
        Ask for help <ArrowRight size={15} />
      </Link>
    </div>
  )
}
export function SectionHead({
  label,
  title,
  children,
}: {
  label: string
  title: string
  children?: React.ReactNode
}) {
  return (
    <div className="ix-section-head">
      <span className="ix-eyebrow">{label}</span>
      <h2>{title}</h2>
      {children && <p>{children}</p>}
    </div>
  )
}
export function Hero() {
  return (
    <section id="home" className="ix-hero ix-ocean-window" aria-labelledby="hero-title">
      <div className="ix-wrap">
        <div className="ix-hero-copy">
          <span className="ix-eyebrow">
            <span className="ix-live-dot" /> Uttar Pradesh first · Youth volunteering
          </span>
          <h1 id="hero-title">
            Your time.
            <br />
            Your community.
            <br />
            <span className="ix-gradient">Connected.</span>
          </h1>
          <p>
            SevaSetu matches young volunteers with small, local community projects in Uttar Pradesh.
          </p>
          <Actions />
          <div className="ix-hero-note">
            <ShieldCheck size={16} /> AI suggests. People decide.
          </div>
        </div>
        <div className="ix-hero-bottom">
          <a href="#problem">
            <ArrowDown size={17} /> A bridge from intention to action
          </a>
          <span>TEAM STRANGERS / UC16</span>
        </div>
      </div>
    </section>
  )
}
export function ProblemSection() {
  const people = [
    {
      icon: BriefcaseBusiness,
      role: 'THE ORGANISER',
      place: 'Barabanki',
      title: '“We have a plan.\nWe need the right people.”',
      text: 'An SHG digital-literacy camp needs Hindi-speaking helpers and a first-aider. A message in a group chat does not tell you who can cover each shift.',
      outcome: 'A clear project brief. A balanced team.',
    },
    {
      icon: BookOpen,
      role: 'THE VOLUNTEER',
      place: 'Lucknow',
      title: '“I have Sunday free.\nWhere can I help?”',
      text: 'A student wants to use their teaching skills nearby. They need a role that fits their languages, travel radius and availability, with a named organisation lead.',
      outcome: 'A match with reasons. A place to start.',
    },
    {
      icon: HeartHandshake,
      role: 'THE NEIGHBOUR',
      place: 'Aligarh',
      title: '“One small task.\nSomeone I can trust.”',
      text: 'A senior needs help applying for a pension online. They need a verified adult at a public help desk, without sharing an OTP, password or money.',
      outcome: 'A safe, small task. A human connection.',
    },
  ]
  return (
    <section id="problem" className="ix-section ix-solid">
      <div className="ix-wrap">
        <SectionHead
          label="THE DISTANCE WE CLOSE"
          title="The intent is there. The connection is missing."
        >
          Three different starting points. One shared need: a clear way to get useful work done,
          close to home.
        </SectionHead>
        <div className="ix-three-grid">
          {people.map((p) => (
            <article className="ix-person" key={p.role}>
              <div className="ix-card-top">
                <p.icon size={23} strokeWidth={1.5} />
                <span>{p.place}, UP</span>
              </div>
              <span className="ix-label">{p.role}</span>
              <h3>{p.title}</h3>
              <p>{p.text}</p>
              <div className="ix-person-outcome">
                <ArrowRight size={15} />
                {p.outcome}
              </div>
            </article>
          ))}
        </div>
        <p className="ix-note ix-problem-note">
          Illustrative local situations. All people and organisations in this demo are fictional.
        </p>
      </div>
    </section>
  )
}

const chapterIcons = [BriefcaseBusiness, Users, QrCode, FileCheck2, HeartHandshake]
export function KitStory({ active, fallback }: { active: number; fallback: boolean }) {
  const Icon = chapterIcons[active]
  return (
    <section
      id="service-kit"
      className={`ix-story ${fallback ? 'ix-static-story' : ''}`}
      aria-label="A service kit, from idea to verified service"
    >
      <div className="ix-wrap ix-story-inner">
        <div className="ix-kit-stage">
          <div className="ix-kit-heading">
            <span className="ix-eyebrow">THE SEVASETU SERVICE KIT</span>
            <span className="ix-label">{String(active + 1).padStart(2, '0')} / 05</span>
          </div>
          <div className="ix-kit-viewport" aria-hidden="true">
            {fallback && (
              <div className="ix-kit-static">
                <div className="ix-static-back" />
                <div className="ix-static-face">
                  <Icon size={64} strokeWidth={1} />
                  <span>{kitChapters[active].module}</span>
                  <i />
                  <i />
                  <i />
                </div>
              </div>
            )}
          </div>
          <div className="ix-kit-caption">
            <span className="ix-status">
              <i /> {kitChapters[active].module}
            </span>
            <span>
              Scroll to unfold <ArrowDown size={13} />
            </span>
          </div>
          <div className="ix-kit-progress" aria-hidden="true">
            {kitChapters.map((c, i) => (
              <span key={c.id} data-active={active === i} />
            ))}
          </div>
        </div>
        <div className="ix-chapters">
          {kitChapters.map((c, i) => {
            const StepIcon = chapterIcons[i]
            return (
              <article id={`kit-${c.id}`} data-chapter={i} key={c.id} className="ix-chapter">
                <span className="ix-eyebrow">
                  {String(i + 1).padStart(2, '0')} / {c.label}
                </span>
                <h2>{c.title}</h2>
                <p className="ix-chapter-lede">{c.text}</p>
                <div className="ix-decision">
                  <span>
                    <StepIcon size={15} />
                    AI ASSISTS
                  </span>
                  <p>{c.ai}</p>
                  <span>
                    <Fingerprint size={15} />
                    YOU DECIDE
                  </span>
                  <p>{c.human}</p>
                </div>
                <Link className="ix-arrow-link" to={c.to}>
                  {c.action} <ArrowRight size={17} />
                </Link>
                <span className="ix-module-label">{c.detail}</span>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}

const districtPoints: Record<string, [number, number]> = {
  Ghaziabad: [92, 87],
  Noida: [78, 106],
  Meerut: [108, 54],
  Agra: [128, 180],
  Mathura: [97, 153],
  Aligarh: [139, 130],
  Bareilly: [223, 97],
  Jhansi: [218, 290],
  Hardoi: [290, 166],
  Kanpur: [310, 233],
  Lucknow: [352, 199],
  Sitapur: [323, 136],
  Barabanki: [379, 184],
  Bahraich: [383, 109],
  Shravasti: [425, 101],
  Ayodhya: [447, 192],
  Prayagraj: [438, 298],
  Varanasi: [530, 302],
  Gorakhpur: [535, 203],
  Banda: [317, 299],
}
const upProjects = projects.filter((p) => districtPoints[p.district])
export function ProjectsSection() {
  const [selected, setSelected] = useState('Barabanki')
  const [showAll, setShowAll] = useState(false)
  const cards = showAll ? upProjects : upProjects.filter((p) => p.district === selected)
  return (
    <section id="projects" className="ix-section ix-solid ix-projects">
      <div className="ix-wrap">
        <div className="ix-heading-row">
          <SectionHead label="LOCAL WORK, CLEAR PURPOSE" title="Across UP. Close to you.">
            Reading camps, digital help desks, cleaner ghats. Start with a district, then find a
            role you can fill.
          </SectionHead>
          <Link className="ix-arrow-link" to="/projects">
            Explore all projects <ArrowRight size={17} />
          </Link>
        </div>
        <div className="ix-project-layout">
          <div className="ix-map-panel">
            <div className="ix-map-top">
              <span className="ix-label">UTTAR PRADESH · DEMO PROJECTS</span>
              <span className="ix-status">
                <i /> {upProjects.length} projects
              </span>
            </div>
            <svg
              viewBox="0 0 640 410"
              role="group"
              aria-label="Schematic Uttar Pradesh project map. Select a district."
            >
              <defs>
                <pattern id="map-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                  <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#243444" strokeWidth=".5" />
                </pattern>
              </defs>
              <rect width="640" height="410" fill="url(#map-grid)" />
              <path
                d="M92 30 L130 31 158 59 209 45 253 70 287 104 335 83 369 99 409 75 443 102 470 120 495 150 552 172 577 209 566 243 608 276 592 311 553 335 512 323 479 346 436 328 400 354 365 325 323 344 283 316 253 328 208 305 184 272 187 233 155 218 143 195 105 189 83 151 61 132 71 109 59 76 80 61 Z"
                fill="#142b38"
                stroke="#42606c"
                strokeWidth="1.5"
              />
              <path
                d="M96 95 C195 131 230 208 350 215 S480 261 564 305"
                fill="none"
                stroke="#568d9a"
                opacity=".5"
                strokeWidth="3"
              />
              {Object.entries(districtPoints).map(([district, [x, y]]) => (
                <g
                  key={district}
                  role="button"
                  tabIndex={0}
                  aria-label={`Show projects in ${district}`}
                  aria-pressed={selected === district}
                  className="ix-map-pin"
                  onClick={() => {
                    setSelected(district)
                    setShowAll(false)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      setSelected(district)
                      setShowAll(false)
                    }
                  }}
                >
                  <circle cx={x} cy={y} r="17" fill="transparent" />
                  <circle
                    cx={x}
                    cy={y}
                    r={selected === district ? 7 : 4}
                    fill={selected === district ? '#f5f7fa' : '#8eb4bf'}
                    stroke="#0d1b29"
                    strokeWidth="2"
                  />
                  {[
                    'Lucknow',
                    'Varanasi',
                    'Barabanki',
                    'Agra',
                    'Gorakhpur',
                    'Jhansi',
                    'Meerut',
                  ].includes(district) && (
                    <text x={x + 10} y={y - 9} fill="#d8e4ec" fontSize="11">
                      {district}
                    </text>
                  )}
                </g>
              ))}
            </svg>
            <div className="ix-map-bottom">
              <MapPin size={15} />
              <span>Schematic positions, not navigation or district boundaries.</span>
            </div>
            <label className="ix-district-select">
              Choose a district
              <select
                value={selected}
                onChange={(e) => {
                  setSelected(e.target.value)
                  setShowAll(false)
                }}
              >
                {Object.keys(districtPoints)
                  .sort()
                  .map((d) => (
                    <option key={d}>{d}</option>
                  ))}
              </select>
            </label>
          </div>
          <div className="ix-project-list">
            <div className="ix-project-list-head">
              <h3>{showAll ? 'UP seed projects' : selected}</h3>
              <span className="ix-label">
                {cards.length} {cards.length === 1 ? 'PROJECT' : 'PROJECTS'}
              </span>
            </div>
            {cards.slice(0, showAll ? 6 : 3).map((p) => (
              <Link className="ix-project-card" to={`/projects/${p.id}`} key={p.id}>
                <span className="ix-label">
                  {p.cause} · {p.mode}
                </span>
                <h3>{p.title}</h3>
                <p>{organisations.find((o) => o.id === p.organisationId)?.name}</p>
                <div>
                  <span>
                    <MapPin size={13} /> {p.district}
                  </span>
                  <span>
                    <Clock3 size={13} /> {p.expectedHours} hours
                  </span>
                </div>
                <div className="ix-project-card-foot">
                  <span>{p.roles.reduce((n, r) => n + r.count, 0)} places / shift · demo</span>
                  <ArrowRight size={18} />
                </div>
              </Link>
            ))}
            <button className="ix-text-button" onClick={() => setShowAll(!showAll)}>
              {showAll ? 'Back to selected district' : 'Browse more UP projects'}{' '}
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
        <div className="ix-seed-stats">
          {Object.entries(demoCounts).map(([key, value]) => (
            <div key={key}>
              <strong>{value}</strong>
              <span>{key}</span>
            </div>
          ))}
          <p>
            Synthetic demo data.
            <br />
            Counts come from the app’s seed catalogue; districts include the three outside UP.
          </p>
        </div>
      </div>
    </section>
  )
}
export function AgentsSection() {
  return (
    <section id="agents" className="ix-section ix-solid">
      <div className="ix-wrap">
        <div className="ix-agent-intro">
          <SectionHead label="OPEN THE BLACK BOX" title="An agent at work. With the working shown.">
            A plan, deterministic tools, a safety check, then your decision. Switch agents to
            inspect a real run from the same offline engine used by the app.
          </SectionHead>
          <div className="ix-agent-principle">
            <WifiOff size={23} strokeWidth={1.5} />
            <b>Offline, and clearly labelled.</b>
            <p>
              This preview calls local tools directly. In the app, /api/agent can use an AI
              provider; the same offline engine takes over when it is unavailable.
            </p>
          </div>
        </div>
        <Suspense
          fallback={<div className="ix-console ix-loading">Loading the local agent workbench…</div>}
        >
          <AgentConsole />
        </Suspense>
      </div>
    </section>
  )
}

const tracks = [
  {
    name: 'Organisation',
    icon: BriefcaseBusiness,
    intro: 'Turn a local need into a project people can join.',
    to: '/org/post',
    action: 'Start a project',
    steps: [
      {
        title: 'Describe the project',
        ai: 'Drafts roles, dates, shifts and safety needs.',
        human: 'You confirm the venue, numbers and assumptions.',
        icon: BriefcaseBusiness,
        visual: 'Idea → reviewed brief',
      },
      {
        title: 'Build the team',
        ai: 'Recommends a team and flags uncovered shifts.',
        human: 'You confirm invitations. Volunteers accept.',
        icon: Users,
        visual: 'Roles + shifts → team',
      },
      {
        title: 'Record attendance',
        ai: 'Keeps the assigned shift record together.',
        human: 'You mark attendance and review actual hours.',
        icon: QrCode,
        visual: 'Check-in → attendance',
      },
      {
        title: 'Confirm the service',
        ai: 'Summarises attendance and drafts the report.',
        human: 'You confirm hours and issue certificates.',
        icon: FileCheck2,
        visual: 'Hours → service record',
      },
    ],
  },
  {
    name: 'Volunteer',
    icon: Users,
    intro: 'Find a useful role that fits your life.',
    to: '/volunteer/match',
    action: 'Find my project',
    steps: [
      {
        title: 'Introduce yourself',
        ai: 'Drafts a profile from your skills and availability.',
        human: 'You check the profile and complete demo verification.',
        icon: Fingerprint,
        visual: 'Skills + time → profile',
      },
      {
        title: 'Compare real matches',
        ai: 'Scores eligible projects and explains each result.',
        human: 'You choose a role and shift, then apply.',
        icon: MapPin,
        visual: 'Profile → eligible roles',
      },
      {
        title: 'Join the shift',
        ai: 'Shows the role, time and public meeting point.',
        human: 'You accept the invite, show up and check in.',
        icon: CalendarDays,
        visual: 'Accepted place → check-in',
      },
      {
        title: 'Keep your record',
        ai: 'Builds a summary from recorded attendance.',
        human: 'The organisation confirms hours; you keep the certificate.',
        icon: FileCheck2,
        visual: 'Attendance → your service',
      },
    ],
  },
  {
    name: 'Community member',
    icon: HeartHandshake,
    intro: 'Get help with a small task, safely.',
    to: '/help',
    action: 'Ask for help',
    steps: [
      {
        title: 'Tell us what you need',
        ai: 'Turns your words into a small, specific task.',
        human: 'You review what help is needed and where.',
        icon: HeartHandshake,
        visual: 'Your words → a small task',
      },
      {
        title: 'Make a safe plan',
        ai: 'Suggests a public help desk or online setting.',
        human: 'You confirm the time. No cash, OTPs or home visits.',
        icon: ShieldCheck,
        visual: 'Task → safe setting',
      },
      {
        title: 'Connect with a volunteer',
        ai: 'Suggests a verified adult in the district, if available.',
        human: 'You confirm; the volunteer accepts and agrees a time.',
        icon: Users,
        visual: 'Confirmed need → accepted help',
      },
    ],
  },
]
export function HowSection() {
  const [tab, setTab] = useState(0)
  const current = tracks[tab]
  return (
    <section id="how-it-works" className="ix-section ix-solid ix-how">
      <div className="ix-wrap">
        <SectionHead label="A CLEAR NEXT STEP FOR EVERYONE" title="How it works.">
          Choose your starting point. At every step, the assistant does the preparation and a person
          makes the decision.
        </SectionHead>
        <div className="ix-role-tabs" role="tablist" aria-label="How it works by role">
          {tracks.map((t, i) => (
            <button
              role="tab"
              aria-selected={tab === i}
              id={`role-${i}`}
              aria-controls="role-track"
              tabIndex={tab === i ? 0 : -1}
              key={t.name}
              onClick={() => setTab(i)}
              onKeyDown={(e) => {
                if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
                  e.preventDefault()
                  const next =
                    e.key === 'Home'
                      ? 0
                      : e.key === 'End'
                        ? 2
                        : (i + (e.key === 'ArrowRight' ? 1 : 2)) % 3
                  setTab(next)
                  document.getElementById(`role-${next}`)?.focus()
                }
              }}
            >
              <t.icon size={18} />
              {t.name}
            </button>
          ))}
        </div>
        <div id="role-track" role="tabpanel" aria-labelledby={`role-${tab}`}>
          <p className="ix-track-intro">{current.intro}</p>
          <div className="ix-track-grid">
            {current.steps.map((s, i) => (
              <article className="ix-track-step" key={s.title}>
                <span className="ix-step-number">0{i + 1}</span>
                <div className="ix-step-visual">
                  <s.icon size={31} strokeWidth={1.25} />
                  <span>{s.visual}</span>
                </div>
                <h3>{s.title}</h3>
                <p>
                  <b>AI assists</b>
                  {s.ai}
                </p>
                <p>
                  <b>People decide</b>
                  {s.human}
                </p>
              </article>
            ))}
          </div>
          <Link className="ix-arrow-link" to={current.to}>
            {current.action} <ArrowRight size={17} />
          </Link>
        </div>
      </div>
    </section>
  )
}
export function TrustSection() {
  const items = [
    [
      'Under 18 means extra care',
      'Youth-safe projects and guardian consent are required. Eligibility checks exclude unsafe placements.',
    ],
    [
      'Restrictions come from organisers',
      'Women-only roles apply only when explicitly marked. The audience alone never sets the rule.',
    ],
    [
      'Private information stays private',
      'Masked identity references. No public phone numbers or full IDs. Never share OTPs or passwords.',
    ],
    [
      'People hold the decisions',
      'AI cannot verify an identity, publish a project, send an invite or invent service hours on its own.',
    ],
    [
      'Small tasks, safe settings',
      'Community help happens online or at a staffed public place. No home visits or cash handling.',
    ],
    [
      'An honest demo boundary',
      'Offline results are labelled. Accounts, ID checks, invitations and QR check-in are simulated locally.',
    ],
  ]
  return (
    <section id="trust" className="ix-section ix-solid">
      <div className="ix-wrap">
        <div className="ix-trust-heading">
          <ShieldCheck size={48} strokeWidth={1} />
          <SectionHead label="TRUST IS PART OF THE WORK" title="Care before convenience.">
            A useful match must also be a safe one. These rules live in the tools and eligibility
            checks, as well as in the interface.
          </SectionHead>
        </div>
        <div className="ix-trust-grid">
          {items.map(([title, text]) => (
            <article key={title}>
              <CheckCheck size={19} />
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
export function ServiceSection() {
  const c = freshState().certificates[0]
  const volunteer = volunteers.find((v) => v.id === c.volunteerId)!
  const project = projects.find((p) => p.id === c.projectId)!
  const organisation = organisations.find((o) => o.id === c.organisationId)!
  return (
    <section id="verified-service" className="ix-section ix-solid">
      <div className="ix-wrap ix-service-layout">
        <div>
          <SectionHead label="A RECORD, NOT JUST A THANK YOU" title="Service that can be checked.">
            Attendance becomes confirmed hours. Confirmed hours become a certificate linked to a
            public service record.
          </SectionHead>
          <p className="ix-body">
            The QR opens the real verification route in this app. It shows the volunteer, project
            and issuing organisation without exposing identity documents.
          </p>
          <Link className="ix-arrow-link" to={`/verify/${c.id}`}>
            Open this service record <ArrowRight size={17} />
          </Link>
          <p className="ix-note ix-register-note">
            Synthetic seeded certificate. Verification uses this browser’s local demo register. A
            production system needs a shared, signed register.
          </p>
        </div>
        <article className="ix-certificate">
          <div className="ix-cert-top">
            <span>SevaSetu</span>
            <span>DEMO RECORD</span>
          </div>
          <div className="ix-cert-seal">
            <FileCheck2 size={29} strokeWidth={1} />
          </div>
          <span className="ix-label">CERTIFICATE OF SERVICE</span>
          <h3>{volunteer.name}</h3>
          <p>
            contributed <strong>{c.hours} confirmed service hours</strong>
          </p>
          <h4>{project.title}</h4>
          <p>
            {organisation.name}
            <br />
            {project.district}
          </p>
          <div className="ix-cert-bottom">
            <div>
              <span className="ix-label">RECORD ID</span>
              <b>{c.id}</b>
              <small>Issued {c.issuedAt}</small>
              <Link to={`/verify/${c.id}`}>
                Verify record <ArrowRight size={13} />
              </Link>
            </div>
            <QRCodeSVG
              value={`${location.origin}/verify/${c.id}`}
              size={88}
              marginSize={2}
              title="QR to verify this demo service certificate"
            />
          </div>
        </article>
      </div>
    </section>
  )
}
export function OrganisationSection() {
  return (
    <section id="organisations" className="ix-section ix-solid">
      <div className="ix-wrap ix-org-layout">
        <div>
          <span className="ix-eyebrow">FOR THE PEOPLE MAKING IT HAPPEN</span>
          <h2>
            An NGO. An NSS unit.
            <br />A youth club.
            <br />A place to begin.
          </h2>
          <p className="ix-body">
            You know your community. SevaSetu helps turn that knowledge into roles, shifts and a
            team you can organise.
          </p>
          <Link className="ix-btn" to="/org/post">
            Bring your next project <ArrowRight size={17} />
          </Link>
        </div>
        <div className="ix-org-board">
          <div className="ix-board-heading">
            <BriefcaseBusiness size={19} />
            <b>Your project desk</b>
            <span className="ix-label">DEMO WORKFLOW</span>
          </div>
          {[
            ['Project brief', 'Roles, languages, venue and safety', 'You publish'],
            ['Team plan', 'Eligible people, shifts and visible gaps', 'You invite'],
            ['On the day', 'Check-in and attendance per shift', 'You review'],
            ['After the work', 'Attendance-derived report and certificates', 'You confirm'],
          ].map(([title, text, status]) => (
            <div className="ix-board-row" key={title}>
              <span className="ix-board-check">
                <Check size={15} />
              </span>
              <div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
              <span>{status}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
export function ArchitectureSection() {
  return (
    <section id="architecture" className="ix-section ix-solid">
      <div className="ix-wrap">
        <SectionHead label="UNDER THE SURFACE" title="One system. Decisions you can trace.">
          The model can help interpret a request. The tools supply projects, eligibility, scores and
          attendance. A person confirms every action.
        </SectionHead>
        <div
          className="ix-architecture"
          role="img"
          aria-label="React interface sends conversation and draft to /api/agent. Agent runs deterministic tools against local demo data. Tool evidence returns to a human confirmation. When AI is unavailable the interface runs the same offline tools."
        >
          <div className="ix-arch-node">
            <span className="ix-label">INTERFACE</span>
            <h3>React</h3>
            <p>
              Conversation +<br />
              current draft
            </p>
          </div>
          <ArrowRight className="ix-arch-arrow" />
          <div className="ix-arch-node">
            <span className="ix-label">ORCHESTRATION</span>
            <h3>/api/agent</h3>
            <p>
              Plan → act → check
              <br />
              Provider on the server
            </p>
          </div>
          <ArrowRight className="ix-arch-arrow" />
          <div className="ix-arch-node">
            <span className="ix-label">DETERMINISTIC TOOLS</span>
            <h3>Rules + evidence</h3>
            <p>
              Draft · match · team
              <br />
              Safety · attendance
            </p>
          </div>
          <ArrowRight className="ix-arch-arrow" />
          <div className="ix-arch-node">
            <span className="ix-label">DEMO DATA</span>
            <h3>Local register</h3>
            <p>
              Seed catalogue +<br />
              browser storage
            </p>
          </div>
        </div>
        <div className="ix-arch-return">
          <span>
            <WifiOff size={17} /> Provider unavailable → labelled offline engine → same tools
          </span>
          <span>
            <Fingerprint size={17} /> Tool evidence → human confirmation
          </span>
        </div>
        <p className="ix-note">
          The intro runs locally with no external requests. Provider calls, when configured in the
          working app, stay on the server. The demo is not a production identity or certificate
          system.
        </p>
      </div>
    </section>
  )
}
export function FaqSection() {
  const questions = [
    [
      'Who can volunteer?',
      'The app is designed for young people aged 16–29. Under-18 volunteers need guardian consent and a youth-safe project. Individual roles may require volunteers to be 18 or older.',
    ],
    [
      'Does the AI choose my project or team?',
      'It recommends and explains. Volunteers choose where to apply; organisations confirm places and invitations. No project is published and no hours are issued without human confirmation.',
    ],
    [
      'Are these real projects and volunteers?',
      'No. The catalogue, organisations, volunteers, verification checks and seeded certificate are synthetic demo data. Project pages and service workflows are functional within this browser.',
    ],
    [
      'What happens when the AI is unavailable?',
      'The app labels the fallback as an offline demo agent and runs the same deterministic tools. It can still draft, match and check eligibility using the local catalogue.',
    ],
    [
      'How are service hours verified?',
      'The organiser records attendance for the assigned shift, reviews hours and confirms them before issuing a certificate. Demo QR check-in is simulated. Public verification reads the local browser register.',
    ],
    [
      'Can a community member ask for personal help?',
      'Yes, for a small task such as using an online form or getting study help. Tasks stay online or at a staffed public place. Volunteers do not handle cash, OTPs, passwords or home visits.',
    ],
  ]
  return (
    <section id="faq" className="ix-section ix-solid">
      <div className="ix-wrap ix-faq-layout">
        <SectionHead label="BEFORE YOU CROSS" title="A few good questions." />
        <div className="ix-faq-list">
          {questions.map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <span aria-hidden="true">+</span>
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
export function FinalSection() {
  return (
    <section id="walk-the-bridge" className="ix-final ix-ocean-window">
      <div className="ix-wrap">
        <span className="ix-eyebrow">FROM INTENTION TO ACTION</span>
        <h2>
          Walk the
          <br />
          bridge.
        </h2>
        <p>
          Bring a few hours, a useful skill,
          <br />
          or a small project that needs people.
        </p>
        <Actions />
        <p className="ix-note">A working local demo. A practical idea for communities across UP.</p>
      </div>
    </section>
  )
}
export function Footer() {
  return (
    <footer className="ix-footer ix-solid">
      <div className="ix-wrap">
        <div>
          <Link className="ix-wordmark" to="/">
            SevaSetu<span>Bridge of service</span>
          </Link>
          <p>
            Built by team Strangers.
            <br />
            AI Kaushal 2026 · IIIT Lucknow · UC16
          </p>
        </div>
        <nav aria-label="Footer">
          <Link to="/projects">Projects</Link>
          <Link to="/org/post">For organisations</Link>
          <Link to="/help">Ask for help</Link>
          <Link to="/login">Demo accounts</Link>
        </nav>
        <span className="ix-note">
          AI suggests.
          <br />
          People decide.
        </span>
      </div>
    </footer>
  )
}

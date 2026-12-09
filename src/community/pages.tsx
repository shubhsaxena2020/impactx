import { useEffect, useState } from 'react'
import { Apply, useVolunteer } from './volunteer'
import { eligible, DISTRICTS } from './engine'
import { CAUSES, SKILLS } from './seed'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { ArrowLink, Button, Field, Logo, PageTitle, Pill, Scene } from '../components/shared'
import { HeroWaves } from '../components/hero-waves'
import { useCommunity } from './store'
import type { Project } from './types'
export function ProjectCard({ project: p }: { project: Project }) {
  const { state } = useCommunity()
  return (
    <article className="panel project-card">
      <div className="row between wrap">
        <Pill good>{p.cause}</Pill>
        <Pill>{p.mode}</Pill>
      </div>
      <h3>
        <Link to={`/projects/${p.id}`}>{p.title}</Link>
      </h3>
      <p className="muted small">
        {p.district} · {p.locality}
      </p>
      <p className="small">{state.organisations.find((o) => o.id === p.organisationId)?.name}</p>
      <p className="small muted">
        {p.shifts[0].date} · {p.expectedHours} hours ·{' '}
        {Math.max(
          0,
          p.roles.reduce((n, r) => n + r.count, 0) * p.shifts.length -
            state.assignments.filter(
              (a) => a.projectId === p.id && ['accepted', 'invited'].includes(a.status),
            ).length,
        )}{' '}
        open shift places
      </p>
      <div className="chips">
        {p.roles.map((r) => (
          <Pill key={r.id}>{r.name}</Pill>
        ))}
      </div>
      <Link className="text-link" to={`/projects/${p.id}`}>
        View project &rarr;
      </Link>
    </article>
  )
}
export function Landing() {
  const { state } = useCommunity()
  return (
    <>
      <section className="hero container">
        <HeroWaves />
        <div className="hero-copy">
          <p className="eyebrow">AI KAUSHAL · UC16 · TEAM STRANGERS</p>
          <div className="hero-wordmark">
            <Logo />
          </div>
          <h1>
            LOCAL ACTION.
            <br />
            LASTING IMPACT.
          </h1>
          <p className="hero-description">
            Your time can change your neighbourhood. Find community projects, bring a team together,
            and build a verified record of service.
          </p>
          <p className="hero-location">
            UTTAR PRADESH FIRST <span>*</span> YOUTH VOLUNTEERS · 16–29
          </p>
          <div className="grid three entry-cards">
            <ArrowLink to="/volunteer/match">Find a project</ArrowLink>
            <ArrowLink to="/org/post">Post a project</ArrowLink>
            <ArrowLink to="/help">Ask for help</ArrowLink>
          </div>
        </div>
        <div className="hero-art">
          <Scene />
        </div>
      </section>
      <section className="container landing-section">
        <div className="grid four stats-strip">
          {[
            [state.projects.length, 'community projects'],
            [state.volunteers.length, 'youth volunteers'],
            [state.organisations.length, 'local organisations'],
            [state.volunteers.reduce((n, v) => n + v.confirmedHours, 0), 'confirmed service hours'],
          ].map(([n, label]) => (
            <div key={label}>
              <strong>{n}</strong>
              <p>{label}</p>
            </div>
          ))}
        </div>
        <p className="small muted">
          Synthetic demo data · fictional organisations · seeded service history
        </p>
        <div className="section-heading">
          <p className="eyebrow">SMALL PROJECTS. REAL POSSIBILITIES.</p>
          <h2>PROJECTS NEAR YOU</h2>
        </div>
        <div className="grid three">
          {state.projects.slice(0, 3).map((p) => (
            <ProjectCard key={p.id} project={p} />
          ))}
        </div>
      </section>
      <section id="how-it-works" className="container landing-section">
        <h2>HOW SERVICE BECOMES IMPACT</h2>
        <ol className="how-steps grid three">
          <li>
            <span>1</span>
            <h3>Find your cause</h3>
            <p>Match your skills, language and free time to nearby projects.</p>
          </li>
          <li>
            <span>2</span>
            <h3>Show up together</h3>
            <p>An organisation confirms your role and checks you in at the shift.</p>
          </li>
          <li>
            <span>3</span>
            <h3>Make it count</h3>
            <p>Confirmed attendance becomes service hours and a verifiable certificate.</p>
          </li>
        </ol>
      </section>
    </>
  )
}
export function Accounts() {
  const { update, reset } = useCommunity()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  return (
    <>
      <PageTitle
        title="Choose your demo account"
        description="Local simulation. Profiles and organisations are fictional; switching accounts preserves your project activity."
      />
      <div className="grid two">
        {(
          [
            ['volunteer', 'Verified volunteer Aarav Sharma', '/volunteer/dashboard'],
            ['new', 'New volunteer', '/volunteer/onboarding'],
            ['org', 'Organisation admin Ritika Sharma', '/org/dashboard'],
            ['community', 'Community member Meena Devi', '/help'],
          ] as const
        ).map(([role, name, path]) => (
          <section className="panel" key={role}>
            <h2>{name}</h2>
            <p className="muted">
              {role === 'org'
                ? 'Coordinate projects and confirm service.'
                : role === 'community'
                  ? 'Request small, safe help nearby.'
                  : 'Give your skills and time to your community.'}
            </p>
            <Button
              onClick={() => {
                update((s) => {
                  s.account = role
                })
                navigate(
                  (() => {
                    const next = params.get('next') ?? ''
                    return (role === 'org' && next.startsWith('/org/')) ||
                      ((role === 'volunteer' || role === 'new') &&
                        (next.startsWith('/volunteer/') || next.startsWith('/check-in/'))) ||
                      (role === 'community' && next === '/help')
                      ? next
                      : path
                  })(),
                )
              }}
            >
              {name}
            </Button>
          </section>
        ))}
      </div>
      <button className="chip" onClick={reset}>
        Reset demo data
      </button>
    </>
  )
}
export function Marketplace() {
  const { state } = useCommunity()
  const [district, setDistrict] = useState(''),
    [cause, setCause] = useState(''),
    [mode, setMode] = useState(''),
    [skill, setSkill] = useState(''),
    [date, setDate] = useState(''),
    [params] = useSearchParams(),
    [q, setQ] = useState(params.get('q') ?? '')
  const urlQ = params.get('q') ?? ''
  useEffect(() => setQ(urlQ), [urlQ])
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const rows = state.projects.filter(
    (p) =>
      p.status !== 'draft' &&
      words.every((w) =>
        [
          p.title,
          p.cause,
          p.district,
          p.locality,
          p.mode,
          ...p.roles.flatMap((r) => [r.name, ...r.skills]),
        ]
          .join(' ')
          .toLowerCase()
          .includes(w),
      ) &&
      (!district || p.district === district) &&
      (!cause || p.cause === cause) &&
      (!mode || p.mode === mode) &&
      (!skill || p.roles.some((r) => r.skills.includes(skill))) &&
      (!date || p.shifts.some((s) => s.date === date)),
  )
  return (
    <>
      <PageTitle
        title="Community projects"
        description="Small, local, doable. Find your next opportunity to serve."
      />
      <section className="panel filters grid three">
        <Field label="Search">
          <input
            type="search"
            placeholder="Title, cause, skill or place"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </Field>
        <Field label="District">
          <select value={district} onChange={(e) => setDistrict(e.target.value)}>
            <option value="">All districts</option>
            {DISTRICTS.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </Field>
        <Field label="Cause">
          <select value={cause} onChange={(e) => setCause(e.target.value)}>
            <option value="">All causes</option>
            {CAUSES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Mode">
          <select value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="">All modes</option>
            <option>on-site</option>
            <option>online</option>
          </select>
        </Field>
        <Field label="Skill">
          <select value={skill} onChange={(e) => setSkill(e.target.value)}>
            <option value="">All skills</option>
            {SKILLS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
        <Field label="Shift date">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Button
          variant="outline"
          onClick={() => {
            setDistrict('')
            setCause('')
            setMode('')
            setSkill('')
            setDate('')
            setQ('')
          }}
        >
          Clear filters
        </Button>
      </section>
      <p className="muted small">{rows.length} projects found</p>
      <div className="grid three">
        {rows.map((p) => (
          <ProjectCard project={p} key={p.id} />
        ))}
      </div>
      {!rows.length && <p>No projects match these filters. Try fewer search words, another date or district, or clear filters.</p>}
    </>
  )
}
export function ProjectDetail() {
  const { id } = useParams()
  const { state } = useCommunity()
  const v = useVolunteer()
  const [roleId, setRoleId] = useState('role-1'),
    [shiftId, setShiftId] = useState('shift-1')
  const p = state.projects.find((p) => p.id === id)
  if (!p) return <PageTitle title="Project not found" />
  const role = p.roles.find((r) => r.id === roleId) ?? p.roles[0],
    shift = p.shifts.find((s) => s.id === shiftId) ?? p.shifts[0]
  const safety = eligible(v, p, role, shift)
  return (
    <>
      <PageTitle
        eyebrow={`${p.cause} · ${p.status}`}
        title={p.title}
        description={`${p.district} · ${p.locality} · ${p.mode}`}
      />
      <div className="sv-detail">
        <section className="panel">
          <h2>About this project</h2>
          <p>{p.description}</p>
          <p>{state.organisations.find((o) => o.id === p.organisationId)?.name}</p>
          <h3>Roles and shifts</h3>
          {p.roles.map((r) => (
            <p key={r.id}>
              {r.name} · {r.count} places per shift · {r.skills.join(', ')} ·{' '}
              {r.languages.join(' / ')} · age {r.minimumAge}+ {r.womenOnly ? '· Women only' : ''}
            </p>
          ))}
          {p.shifts.map((s) => (
            <p key={s.id}>
              {s.date} · {s.start}–{s.end} IST · {s.hours} hours
            </p>
          ))}
          <h3>Safety</h3>
          {p.safety.map((s) => (
            <p key={s}>{s}</p>
          ))}
        </section>
        <section className="panel">
          <h2>Apply for a role and shift</h2>
          <div className="grid two">
            <Field label="Role">
              <select value={role.id} onChange={(e) => setRoleId(e.target.value)}>
                {p.roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Shift">
              <select value={shift.id} onChange={(e) => setShiftId(e.target.value)}>
                {p.shifts.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.date} {s.start}–{s.end}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          {state.account === 'volunteer' || state.account === 'new' ? (
            p.status === 'completed' ? (
              <p className="muted">This project is completed and is no longer taking applications.</p>
            ) : safety.ok ? (
              <Apply projectId={p.id} roleId={role.id} shiftId={shift.id} />
            ) : (
              <p className="error-text">{safety.reasons.join(' · ')}</p>
            )
          ) : (
            <ArrowLink to="/login">Choose a volunteer account to apply</ArrowLink>
          )}
          <p className="small muted">
            Applications need organisation confirmation. Your age, consent and availability are
            checked again before confirmation.
          </p>
        </section>
      </div>
    </>
  )
}

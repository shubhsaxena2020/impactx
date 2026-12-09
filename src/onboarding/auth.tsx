import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { motion, useReducedMotion } from 'motion/react'
import { ArrowRight, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { useCommunity } from '../community/store'
import type { AccountRole } from '../community/types'
import { Check_, PasswordField, SelectField, TextField, Avatar } from './ui'
import { UP_DISTRICTS } from './data'
import { signUpOrganisation, signUpVolunteer, stashDrafts, switchToAccount } from './store'
import { DEMO_NEW_VOLUNTEER, HOME_FOR, ROLE_NAME } from '../community/active'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function OrgIllustration() {
  return (
    <svg viewBox="0 0 120 120" width="120" height="120" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="ob-g1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7a35c4" />
          <stop offset="0.5" stopColor="#3a4fd6" />
          <stop offset="1" stopColor="#47a6f0" />
        </linearGradient>
      </defs>
      <rect x="22" y="40" width="50" height="62" rx="6" stroke="#14142b" strokeWidth="4" />
      <path
        d="M34 56h8M52 56h8M34 70h8M52 70h8M34 84h8M52 84h8"
        stroke="#14142b"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M72 62h24a6 6 0 0 1 6 6v34H72"
        stroke="#14142b"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path d="M84 78h8M84 92h8" stroke="#14142b" strokeWidth="4" strokeLinecap="round" />
      <path d="M52 34V18" stroke="#14142b" strokeWidth="4" strokeLinecap="round" />
      <path
        d="M52 18h18l-5 6 5 6H52"
        fill="url(#ob-g1)"
        stroke="#14142b"
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </svg>
  )
}
function VolunteerIllustration() {
  return (
    <svg viewBox="0 0 120 120" width="120" height="120" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="ob-g2" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7a35c4" />
          <stop offset="0.5" stopColor="#3a4fd6" />
          <stop offset="1" stopColor="#47a6f0" />
        </linearGradient>
      </defs>
      <circle cx="52" cy="36" r="14" stroke="#14142b" strokeWidth="4" />
      <path
        d="M24 100c0-18 12-30 28-30s28 12 28 30"
        stroke="#14142b"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M84 56V32m0 0a5 5 0 0 1 10 0v14m0-10a5 5 0 0 1 10 0v18c0 14-8 22-20 22h-2c-8 0-13-4-17-10"
        stroke="#14142b"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M60 20l3 6 6 3-6 3-3 6-3-6-6-3 6-3z" fill="url(#ob-g2)" />
    </svg>
  )
}

export function RolePicker() {
  const reduce = useReducedMotion()
  const cards = [
    {
      to: '/signup/organisation',
      title: 'I’m an organisation',
      sub: 'Post community projects and find volunteers',
      art: <OrgIllustration />,
    },
    {
      to: '/signup/volunteer',
      title: 'I’m a volunteer',
      sub: 'Find projects near you and give your time',
      art: <VolunteerIllustration />,
    },
  ]
  return (
    <section className="ob-picker">
      <h1>Welcome to SevaSetu</h1>
      <p className="ob-picker-intro">Find local volunteering projects or bring volunteers together.</p>
      <p className="ob-sub">Which describes you best?</p>
      <div className="ob-picker-grid">
        {cards.map((c, i) => (
          <motion.div
            key={c.to}
            initial={reduce ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: i * 0.08 }}
            whileHover={{ y: -6 }}
          >
            <Link to={c.to} className="ob-role-card">
              <span className="ob-role-tile">{c.art}</span>
              <span className="ob-role-title">
                {c.title} <ArrowRight size={22} aria-hidden="true" />
              </span>
              <span className="ob-role-sub">{c.sub}</span>
            </Link>
          </motion.div>
        ))}
      </div>
      <p className="ob-alt">
        Already have an account?{' '}
        <Link to="/login" className="sv-link">
          Log in
        </Link>
      </p>
    </section>
  )
}

type Errors = Record<string, string>
export function SignUp({ kind }: { kind: 'volunteer' | 'organisation' }) {
  const { state, update } = useCommunity()
  const navigate = useNavigate()
  const isOrg = kind === 'organisation'
  const [taken, setTaken] = useState('')
  const [f, setF] = useState({
    first: '',
    last: '',
    orgName: '',
    email: '',
    password: '',
    district: '',
    tips: true,
    terms: false,
  })
  const [errors, setErrors] = useState<Errors>({})
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }))
  function validate(v = f): Errors {
    const e: Errors = {}
    if (!v.first.trim()) e.first = 'Enter your first name.'
    if (!v.last.trim()) e.last = 'Enter your last name.'
    if (isOrg && !v.orgName.trim()) e.orgName = 'Enter your organisation’s name.'
    if (!v.email.trim()) e.email = 'Enter your email address.'
    else if (!EMAIL.test(v.email.trim())) e.email = 'Enter a valid email, like name@example.com.'
    if (v.password.length < 8) e.password = 'Use 8 or more characters.'
    if (!v.district) e.district = 'Choose your district.'
    if (!v.terms) e.terms = 'Please accept the terms to continue.'
    return e
  }
  const takenMsg =
    taken && taken === f.email.trim().toLowerCase()
      ? 'An account with this email already exists. Log in instead.'
      : undefined
  const shown = (k: string) =>
    (touched[k] ? errors[k] : undefined) ?? (k === 'email' ? takenMsg : undefined)
  const blur = (k: string) => {
    setTouched((t) => ({ ...t, [k]: true }))
    setErrors(validate())
  }
  function submit(ev: FormEvent) {
    ev.preventDefault()
    const e = validate()
    setErrors(e)
    setTouched({
      first: true,
      last: true,
      orgName: true,
      email: true,
      password: true,
      district: true,
      terms: true,
    })
    const bad = Object.keys(e)[0]
    if (bad) {
      document.getElementById(`su-${bad}`)?.focus()
      return
    }
    const email = f.email.trim().toLowerCase()
    if (state.onboarding?.accounts.some((a) => a.email === email)) {
      setTaken(email)
      document.getElementById('su-email')?.focus()
      return
    }
    const name = `${f.first.trim()} ${f.last.trim()}`
    if (isOrg) {
      signUpOrganisation(update, {
        name: f.orgName.trim(),
        contactName: name,
        email,
        district: f.district,
      })
      toast.success('Account created. Let’s set up your organisation.')
      navigate('/org/setup')
    } else {
      signUpVolunteer(update, { name, email, district: f.district })
      toast.success('Account created. Let’s build your profile.')
      navigate('/create-profile/start')
    }
  }
  return (
    <section className="ob-form-page">
      <h1>{isOrg ? 'Sign up to find volunteers' : 'Sign up to find projects you love'}</h1>
      <form
        className="ob-form"
        onSubmit={submit}
        noValidate
        aria-label={isOrg ? 'Organisation sign-up' : 'Volunteer sign-up'}
      >
        <div className="ob-row2">
          <TextField
            id="su-first"
            label="First name"
            value={f.first}
            onChange={(v) => set('first', v)}
            onBlur={() => blur('first')}
            error={shown('first')}
            autoComplete="given-name"
            maxLength={40}
          />
          <TextField
            id="su-last"
            label="Last name"
            value={f.last}
            onChange={(v) => set('last', v)}
            onBlur={() => blur('last')}
            error={shown('last')}
            autoComplete="family-name"
            maxLength={40}
          />
        </div>
        {isOrg && (
          <TextField
            id="su-orgName"
            label="Organisation name"
            value={f.orgName}
            onChange={(v) => set('orgName', v)}
            onBlur={() => blur('orgName')}
            error={shown('orgName')}
            autoComplete="organization"
            maxLength={80}
          />
        )}
        <TextField
          id="su-email"
          label="Email"
          type="email"
          value={f.email}
          onChange={(v) => set('email', v)}
          onBlur={() => blur('email')}
          error={shown('email')}
          autoComplete="email"
          inputMode="email"
        />
        <PasswordField
          id="su-password"
          label="Password"
          value={f.password}
          onChange={(v) => set('password', v)}
          onBlur={() => blur('password')}
          error={shown('password')}
          placeholder="Password (8 or more characters)"
          autoComplete="new-password"
        />
        <SelectField
          id="su-district"
          label="District"
          value={f.district}
          onChange={(v) => set('district', v)}
          options={UP_DISTRICTS}
          placeholder="Choose your district"
          error={shown('district')}
        />
        <Check_ id="su-tips" checked={f.tips} onChange={(v) => set('tips', v)}>
          {isOrg
            ? 'Send me tips on running good volunteer projects.'
            : 'Send me helpful emails about projects near me.'}
        </Check_>
        <Check_
          id="su-terms"
          checked={f.terms}
          onChange={(v) => set('terms', v)}
          error={shown('terms')}
        >
          Yes, I understand and agree to the SevaSetu terms of use, including the safety rules and
          privacy notice.
        </Check_>
        <button className="sv-btn ob-submit" type="submit">
          Create my account
        </button>
        <p className="ob-alt">
          Already have an account?{' '}
          <Link to="/login" className="sv-link">
            Log in
          </Link>
        </p>
      </form>
    </section>
  )
}

const DEMOS = [
  [
    'volunteer',
    'Verified volunteer Aarav Sharma',
    '/volunteer/dashboard',
    'Give your skills and time to your community.',
  ],
  ['new', 'New volunteer', '/volunteer/onboarding', 'Give your skills and time to your community.'],
  [
    'org',
    'Organisation admin Ritika Sharma',
    '/org/dashboard',
    'Coordinate projects and confirm service.',
  ],
  ['community', 'Community member Meena Devi', '/help', 'Request small, safe help nearby.'],
] as const

function afterLogin(role: AccountRole, next: string, fallback: string) {
  return (role === 'org' && next.startsWith('/org/')) ||
    ((role === 'volunteer' || role === 'new') &&
      (next.startsWith('/volunteer/') || next.startsWith('/check-in/'))) ||
    (role === 'community' && next === '/help') ||
    // Pages every signed-in role can open.
    (role !== 'community' && (next === '/saathi' || next === '/projects' || /^\/projects\/[\w-]+$/.test(next)))
    ? next
    : fallback
}

export function Login() {
  const { state, update, reset } = useCommunity()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = params.get('next') ?? ''
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [keep, setKeep] = useState(true)
  const [errors, setErrors] = useState<Errors>({})
  /** Demo accounts act as the seeded records, so no signed-up account stays active. */
  function enterDemo(role: AccountRole, fallback: string) {
    update((s) => {
      stashDrafts(s)
      s.account = role
      s.activeOrgId = undefined
      s.activeVolunteerIndex = undefined
      if (s.onboarding) s.onboarding.email = ''
    })
    navigate(afterLogin(role, next, fallback))
  }
  function submit(ev: FormEvent) {
    ev.preventDefault()
    const e: Errors = {}
    if (!email.trim()) e.email = 'Enter your email address.'
    else if (!EMAIL.test(email.trim())) e.email = 'Enter a valid email, like name@example.com.'
    if (!password) e.password = 'Enter your password.'
    setErrors(e)
    const bad = Object.keys(e)[0]
    if (bad) {
      document.getElementById(`li-${bad}`)?.focus()
      return
    }
    const known = state.onboarding?.accounts.find((a) => a.email === email.trim().toLowerCase())
    const role: AccountRole =
      known?.role ??
      (next.startsWith('/org/') ? 'org' : next === '/help' ? 'community' : 'volunteer')
    toast.success('Welcome back to SevaSetu (demo log-in).')
    if (!known) {
      enterDemo(role, role === 'org' ? '/org/dashboard' : role === 'community' ? '/help' : '/volunteer/dashboard')
      return
    }
    // Older accounts (saved before per-account records) fall back to the last org / demo slot.
    const orgId = known.orgId ?? state.onboarding?.orgId
    const vol = state.volunteers[known.volunteerIndex ?? DEMO_NEW_VOLUNTEER]
    const fallback =
      role === 'org'
        ? !state.organisations.find((o) => o.id === orgId)?.kind
          ? '/org/setup'
          : '/org/dashboard'
        : vol?.profileLive
          ? '/volunteer/dashboard'
          : '/create-profile/start'
    update((s) => {
      s.account = role
      s.activeOrgId = role === 'org' ? orgId : undefined
      if (role === 'org' && s.onboarding) s.onboarding.orgId = orgId
      s.activeVolunteerIndex = undefined
      switchToAccount(s, known.email)
    })
    navigate(afterLogin(role, next, fallback))
  }
  return (
    <section className="ob-login">
      <div className="ob-login-card">
        {state.account && (
          <div className="ob-signed-in" role="status">
            <p>
              You are still signed in as {ROLE_NAME[state.account]}. Your session stays until you log
              out.
            </p>
            <Link className="sv-btn" to={HOME_FOR[state.account]}>
              Continue to my dashboard <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        )}
        <h1>Welcome back</h1>
        <p className="ob-sub">Log in to SevaSetu. In this demo any email and password work.</p>
        <a className="sv-link ob-demo-jump" href="#demo-accounts">Explore a demo account — no sign-up needed</a>
        <form onSubmit={submit} noValidate aria-label="Log in">
          <TextField
            id="li-email"
            label="Email"
            type="email"
            value={email}
            onChange={setEmail}
            error={errors.email}
            autoComplete="email"
            inputMode="email"
          />
          <PasswordField
            id="li-password"
            label="Password"
            value={password}
            onChange={setPassword}
            error={errors.password}
            autoComplete="current-password"
          />
          <Check_ id="li-keep" checked={keep} onChange={setKeep}>
            Keep me logged in
          </Check_>
          <button className="sv-btn ob-submit" type="submit">
            Log in
          </button>
        </form>
        <p className="ob-alt">
          New to SevaSetu?{' '}
          <Link to="/signup" className="sv-link">
            Sign up
          </Link>
        </p>
      </div>
      <div className="ob-demo" id="demo-accounts" tabIndex={-1}>
        <h2>Try a demo account</h2>
        <p className="ob-sub">
          One tap to explore SevaSetu as someone from the seeded demo. Profiles are fictional.
        </p>
        <div className="ob-demo-grid">
          {DEMOS.map(([role, name, path, blurb]) => (
            <motion.button
              key={role}
              type="button"
              className="ob-demo-card"
              aria-label={name}
              whileHover={{ y: -3 }}
              onClick={() => enterDemo(role, path)}
            >
              <Avatar
                name={name.replace(
                  /^(Verified volunteer|Organisation admin|Community member)\s/,
                  '',
                )}
                size={44}
              />
              <span className="ob-demo-text">
                <strong>{name}</strong>
                <span>{blurb}</span>
              </span>
              <ArrowRight size={20} aria-hidden="true" />
            </motion.button>
          ))}
        </div>
        <button
          type="button"
          className="ob-reset"
          onClick={() => {
            reset()
            toast.success('Demo data reset.')
          }}
        >
          <RotateCcw size={16} aria-hidden="true" /> Reset demo data
        </button>
      </div>
    </section>
  )
}

export function StartRedirect(): ReactNode {
  return <Navigate to="/signup" replace />
}

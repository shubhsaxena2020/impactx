import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import {
  ArrowRight,
  GraduationCap,
  HeartHandshake,
  Building2,
  Sun,
  Moon,
  RotateCcw,
  LogOut,
  ShieldCheck,
} from 'lucide-react'
import { api } from '@/api'
import type { Account, Role } from '@/api'
import { useApp } from '@/store'
import { Avatar, Button, Field, PageTitle, Panel, Pill } from '@/components/shared'
export const home = (a: Account) =>
  a.role === 'guide'
    ? a.guideId === 'guide-new'
      ? '/guide/onboarding'
      : '/guide/dashboard'
    : a.role === 'org'
      ? '/org/dashboard'
      : '/learn/start'
export function Login() {
  const { data, act, busy } = useApp()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [signup, setSignup] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<Role>((params.get('role') as Role) || 'learner')
  const signIn = async (accountId: string) => {
    const result = await act(() => api.login(accountId))
    if (result?.account) {
      const next = params.get('next')
      const requested = params.get('role')
      navigate(
        next && (!requested || requested === result.account.role) ? next : home(result.account),
      )
    }
  }
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const result = await act(
      () => api.signup({ name, email, role }),
      'Your local account is ready.',
    )
    if (result?.account)
      navigate(
        role === 'guide' ? '/guide/onboarding' : role === 'org' ? '/org/start' : '/learn/start',
      )
  }
  return (
    <div className="container auth-page">
      <div className="auth-story">
        <p className="eyebrow">YOUR PEOPLE ARE HERE</p>
        <h1>
          A new chapter.
          <br />A familiar <span className="serif-word">feeling.</span>
        </h1>
        <p className="muted measure-sm">
          Step into a space built for sharing what we know and discovering what comes next.
        </p>
        <div className="auth-quote">
          <span>“</span>
          <p>The right conversation can change the direction of your day. Sometimes, your life.</p>
          <small className="muted">The idea behind ImpactX</small>
        </div>
        <Pill>
          <ShieldCheck size={14} />
          Browser-only demo · No password needed
        </Pill>
      </div>
      <Panel className="auth-panel">
        <div className="tabs">
          <button
            aria-pressed={!signup}
            className={!signup ? 'selected' : ''}
            onClick={() => setSignup(false)}
          >
            Demo accounts
          </button>
          <button
            aria-pressed={signup}
            className={signup ? 'selected' : ''}
            onClick={() => setSignup(true)}
          >
            Sign up
          </button>
        </div>
        {signup ? (
          <>
            <h2>Make yourself at home.</h2>
            <p className="muted small">Create an account saved on this device.</p>
            <form onSubmit={submit} className="form-stack">
              <Field label="Your name">
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  placeholder="Full name"
                />
              </Field>
              <Field label="Email">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  placeholder="you@example.com"
                />
              </Field>
              <Field label="I’m here as a">
                <select value={role} onChange={(e) => setRole(e.target.value as Role)}>
                  <option value="learner">Learner</option>
                  <option value="guide">Guide</option>
                  <option value="org">Organization admin</option>
                </select>
              </Field>
              <Button disabled={busy} type="submit">
                {busy ? 'Creating account…' : 'Create account'}
                <ArrowRight size={16} />
              </Button>
            </form>
          </>
        ) : (
          <>
            <h2>Try a different perspective.</h2>
            <p className="muted small">
              Each account opens a working demo journey. You can switch at any time.
            </p>
            <div className="account-options">
              {data?.accounts.map((a) => {
                const Icon =
                  a.role === 'guide' ? HeartHandshake : a.role === 'org' ? Building2 : GraduationCap
                return (
                  <button key={a.id} disabled={busy} onClick={() => void signIn(a.id)}>
                    <div className="role-icon">
                      <Icon size={22} />
                    </div>
                    <div>
                      <strong>
                        {a.role === 'guide'
                          ? data.guides.find((g) => g.id === a.guideId)?.verified
                            ? 'Verified guide'
                            : 'New guide'
                          : a.role === 'org'
                            ? 'Organization admin'
                            : 'Learner'}
                      </strong>
                      <span className="small muted">
                        {a.name}
                        {a.id === 'demo-new-guide' ? ' · Start with onboarding' : ''}
                      </span>
                    </div>
                    <ArrowRight size={17} />
                  </button>
                )
              })}
            </div>
            <p className="small muted">
              All activity is simulated and persists in this browser. Switch accounts to experience
              both sides of a request.
            </p>
          </>
        )}
      </Panel>
    </div>
  )
}
export function Settings() {
  const { data, act, busy } = useApp()
  const navigate = useNavigate()
  const [reset, setReset] = useState(false)
  return (
    <>
      <PageTitle
        eyebrow="MAKE IT YOURS"
        title="Your space, your way."
        description="Profile, appearance, and a fresh start whenever you need one."
      />
      <div className="settings-grid">
        <Panel>
          <h2>Profile</h2>
          <div className="row profile-row">
            <Avatar name={data!.account!.name} large />
            <div>
              <h3>{data?.account?.name}</h3>
              <p className="muted">{data?.account?.email}</p>
              <Pill>
                {data?.account?.role === 'org' ? 'Organization admin' : data?.account?.role}
              </Pill>
            </div>
          </div>
          <div className="row wrap">
            <Button asChild variant="outline">
              <Link to="/login">Switch demo account</Link>
            </Button>
            <Button
              variant="ghost"
              disabled={busy}
              onClick={async () => {
                await act(() => api.logout())
                navigate('/')
              }}
            >
              <LogOut size={16} />
              Log out
            </Button>
          </div>
        </Panel>
        <Panel>
          <h2>Appearance</h2>
          <p className="muted">A comfortable space for your next breakthrough.</p>
          <div className="theme-options">
            {(['dark', 'light'] as const).map((theme) => (
              <button
                key={theme}
                aria-pressed={data?.theme === theme}
                className={data?.theme === theme ? 'selected' : ''}
                disabled={busy}
                onClick={() => void act(() => api.setTheme(theme))}
              >
                {theme === 'dark' ? <Moon /> : <Sun />}
                <strong>{theme === 'dark' ? 'After hours' : 'Daylight'}</strong>
                <small className="muted">
                  {theme === 'dark' ? 'Charcoal & lime' : 'Paper & forest'}
                </small>
              </button>
            ))}
          </div>
        </Panel>
        <Panel>
          <h2>Demo data</h2>
          <p className="muted">
            Reset restores the original 40 guides, three organizations and 30 members. It removes
            all locally created accounts, sessions and certificates.
          </p>
          {reset ? (
            <div className="form-stack">
              <p role="alert">Reset all demo activity on this device?</p>
              <div className="row">
                <Button
                  variant="destructive"
                  disabled={busy}
                  onClick={async () => {
                    const result = await act(() => api.reset(), 'Demo data restored.')
                    if (result) navigate('/login')
                  }}
                >
                  Reset everything
                </Button>
                <Button variant="outline" onClick={() => setReset(false)}>
                  Keep my activity
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="outline" onClick={() => setReset(true)}>
              <RotateCcw size={16} />
              Reset demo data
            </Button>
          )}
        </Panel>
      </div>
    </>
  )
}

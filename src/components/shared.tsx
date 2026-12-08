import { Component, lazy, Suspense, useState } from 'react'
import type { ReactNode } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CircleAlert,
  Sparkles,
  Star,
  BadgeCheck,
  MapPin,
  Video,
} from 'lucide-react'
import { Link } from 'react-router'
import { useReducedMotion } from 'motion/react'
import type { Guide, Match } from '@/api'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
export { Button }
const Constellation = lazy(() => import('./three-scene'))
export function Logo() {
  const [hasLogo, setHasLogo] = useState(true)
  return (
    <Link to="/" className="logo" aria-label="SevaSetu home">
      {hasLogo ? (
        <img src="/logo.png" alt="" width="170" height="36" onError={() => setHasLogo(false)} />
      ) : (
        <span>
          Seva<span className="accent">Setu</span>
        </span>
      )}
    </Link>
  )
}
export function ArrowLink({
  to,
  children,
  secondary = false,
}: {
  to: string
  children: ReactNode
  secondary?: boolean
}) {
  return (
    <Button asChild variant={secondary ? 'outline' : 'default'}>
      <Link to={to}>
        {children}
        <ArrowUpRight size={17} />
      </Link>
    </Button>
  )
}
export function PageTitle({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <header className="page-title">
      <div>
        {eyebrow && (
          <p className="eyebrow">
            <span className="status-dot" />
            {eyebrow}
          </p>
        )}
        <h1>{title}</h1>
        {description && <p className="muted measure">{description}</p>}
      </div>
      {action}
    </header>
  )
}
export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={cn('panel', className)}>{children}</section>
}
export function Loading({ label = 'Getting things ready…' }: { label?: string }) {
  return (
    <div className="loading-state" role="status">
      <p className="eyebrow">{label}</p>
      <div className="grid three">
        {[1, 2, 3].map((n) => (
          <Skeleton key={n} className="h-48 rounded-2xl bg-[var(--surface-2)]" />
        ))}
      </div>
    </div>
  )
}
export function Empty({
  title = 'Nothing here yet',
  text,
  action,
}: {
  title?: string
  text: string
  action?: ReactNode
}) {
  return (
    <div className="empty">
      <Sparkles size={28} />
      <h3>{title}</h3>
      <p className="muted">{text}</p>
      {action}
    </div>
  )
}
export function ErrorState({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div className="empty" role="alert">
      <CircleAlert />
      <h3>Something needs your attention</h3>
      <p>{message}</p>
      {retry && <Button onClick={retry}>Try again</Button>}
    </div>
  )
}
export function Avatar({
  name,
  color = 0,
  large = false,
}: {
  name: string
  color?: number
  large?: boolean
}) {
  return (
    <div className={cn('avatar', `avatar-${color % 6}`, large && 'avatar-large')} aria-label={name}>
      {name
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')}
    </div>
  )
}
export function Pill({ children, good = false }: { children: ReactNode; good?: boolean }) {
  return <span className={cn('pill', good && 'pill-good')}>{children}</span>
}
export function Field({
  label,
  children,
  hint,
}: {
  label: string
  children: ReactNode
  hint?: string
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small className="muted">{hint}</small>}
    </label>
  )
}
export function MultiSelect({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: string[]
  value: string[]
  onChange: (v: string[]) => void
}) {
  return (
    <fieldset className="field">
      <legend>{label}</legend>
      <div className="chips">
        {options.map((option) => (
          <button
            type="button"
            key={option}
            aria-pressed={value.includes(option)}
            className={cn('chip', value.includes(option) && 'selected')}
            onClick={() =>
              onChange(
                value.includes(option) ? value.filter((v) => v !== option) : [...value, option],
              )
            }
          >
            {value.includes(option) && <Check size={13} />} {option}
          </button>
        ))}
      </div>
    </fieldset>
  )
}
export function GuideCard({
  guide,
  match,
  children,
}: {
  guide: Guide
  match?: Match
  children?: ReactNode
}) {
  return (
    <article className="guide-card">
      <div className="row between">
        <Avatar name={guide.name} color={guide.color} />
        {match ? (
          <Pill good>
            <Sparkles size={12} />
            {match.score}% match
          </Pill>
        ) : (
          <span className="available">
            <span className="status-dot" />
            {guide.published && guide.verified ? 'Taking learners' : 'Not published'}
          </span>
        )}
      </div>
      <Link to={`/guides/${guide.id}`} className="guide-name">
        <h3>
          {guide.name}
          {guide.verified && <BadgeCheck size={18} className="accent" />}
        </h3>
        <p className="muted">{guide.title}</p>
      </Link>
      <div className="row small muted">
        <span>
          <MapPin size={13} />
          {guide.city}
        </span>
        <span>
          <Star size={13} className="star" />
          {guide.rating.toFixed(1)} ({guide.reviewCount})
        </span>
      </div>
      <div className="chips">
        {guide.subjects.map((s) => (
          <Pill key={s}>{s}</Pill>
        ))}
      </div>
      <p className="small muted">
        {guide.languages.slice(0, 3).join(' · ')}
        <br />
        {guide.availability.slice(0, 2).join(' · ')}
      </p>
      {match && (
        <>
          <p className="match-reason">{match.reason}</p>
          <Breakdown match={match} />
        </>
      )}
      <div className="guide-bottom">
        <span>
          <strong>{guide.rate === 0 ? 'Free' : `Rs ${guide.rate}`}</strong>
          <small className="muted"> / session</small>
        </span>
        {children ?? (
          <Link to={`/guides/${guide.id}`} className="icon-link" aria-label={`View ${guide.name}`}>
            <ArrowUpRight size={19} />
          </Link>
        )}
      </div>
    </article>
  )
}
export function Breakdown({ match }: { match: Match }) {
  const labels = {
    subject: 'Subject fit',
    level: 'Level fit',
    availability: 'Availability',
    language: 'Language',
    budget: 'Budget',
  }
  const maxima = { subject: 40, level: 20, availability: 20, language: 10, budget: 10 }
  return (
    <div className="breakdown">
      {(Object.keys(labels) as (keyof typeof labels)[]).map((key) => (
        <div key={key}>
          <div className="row between small">
            <span>{labels[key]}</span>
            <span>
              {match.breakdown[key]}/{maxima[key]}
            </span>
          </div>
          <progress max={maxima[key]} value={match.breakdown[key]} aria-label={labels[key]} />
        </div>
      ))}
    </div>
  )
}
class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? <SceneFallback /> : this.props.children
  }
}
function SceneFallback() {
  return (
    <div
      className="scene-fallback"
      aria-label="Learners connected through the SevaSetu matching core"
    >
      <span>YOU</span>
      <div className="core-static">✳</div>
      <span>YOUR GUIDE</span>
    </div>
  )
}
export function Scene({ compact = false }: { compact?: boolean }) {
  const reduced = useReducedMotion()
  return (
    <div
      className={cn('scene', compact && 'scene-compact')}
      role="img"
      aria-label="An interactive three-dimensional network of learners and guides around a matching core"
    >
      {reduced ? (
        <SceneFallback />
      ) : (
        <SceneBoundary>
          <Suspense fallback={<SceneFallback />}>
            <Constellation compact={compact} />
          </Suspense>
        </SceneBoundary>
      )}
    </div>
  )
}
export function StepNav({ items, current }: { items: string[]; current: number }) {
  return (
    <ol className="step-nav" tabIndex={0} aria-label="Onboarding steps">
      {items.map((s, i) => (
        <li
          className={i <= current ? 'active' : ''}
          aria-current={i === current ? 'step' : undefined}
          key={s}
        >
          <span>{i < current ? <Check size={14} /> : i + 1}</span>
          {s}
        </li>
      ))}
    </ol>
  )
}
export function FormatDate({ value }: { value: number }) {
  return (
    <time dateTime={new Date(value).toISOString()}>
      {new Date(value).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })}
    </time>
  )
}
export function VideoIcon() {
  return <Video size={16} />
}
export function NextIcon() {
  return <ArrowRight size={16} />
}

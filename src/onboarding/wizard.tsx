import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ArrowRight, CheckCircle2, MapPin, Pencil } from 'lucide-react'
import { toast } from 'sonner'
import { scoreProjects } from '../community/engine'
import type { ProfileDraft } from '../community/types'
import { STEPS } from './data'
import type { StepSlug } from './data'
import { commitProfile, useOnboarding } from './store'
import {
  BioExample,
  HEADINGS,
  STEP_COMPONENTS,
  TIPS,
  eduMeta,
  expMeta,
  validateStep,
} from './steps'
import { Avatar } from './ui'

const REQUIRED: StepSlug[] = [
  'causes',
  'skills',
  'headline',
  'languages',
  'bio',
  'availability',
  'location',
]

export function ProgressBar({ value, max, label }: { value: number; max: number; label: string }) {
  return (
    <div
      className="ob-bar"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
    >
      <motion.div
        className="ob-bar-fill"
        initial={false}
        animate={{ width: `${(value / max) * 100}%` }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
      />
    </div>
  )
}

export function StepShell({
  title,
  counter,
  bar,
  children,
  aside,
  back,
  next,
  nextLabel,
  onNext,
  skip,
  stepKey,
}: {
  title: string
  counter: string
  bar: { value: number; max: number }
  children: React.ReactNode
  aside?: React.ReactNode
  back?: string
  next?: boolean
  nextLabel: string
  onNext: () => void
  skip?: () => void
  stepKey: string
}) {
  return (
    <div className="ob-wizard">
      <p className="ob-wiz-top">
        <span className="ob-wiz-title">{title}</span>{' '}
        <span className="ob-counter">
          <span className="ob-visually-hidden">Step </span>
          {counter}
        </span>
      </p>
      <ProgressBar value={bar.value} max={bar.max} label={`${title} progress`} />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={stepKey}
          initial={{ opacity: 0, x: 28 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -28 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          onAnimationComplete={() =>
            document.querySelector<HTMLElement>('.ob-step .ob-h1')?.focus({ preventScroll: true })
          }
        >
          <div className={aside ? 'ob-step ob-step-aside' : 'ob-step'}>
            <div className="ob-step-main">{children}</div>
            {aside}
          </div>
          <div className="ob-nav">
            {back ? (
              <Link to={back} className="sv-btn-outline">
                <ArrowLeft size={18} aria-hidden="true" /> Back
              </Link>
            ) : (
              <span />
            )}
            <div className="ob-nav-right">
              {skip && (
                <button type="button" className="ob-text-btn" onClick={skip}>
                  Skip for now
                </button>
              )}
              {next !== false && (
                <button type="button" className="sv-btn" onClick={onNext}>
                  {nextLabel} <ArrowRight size={18} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

/** Header text is rendered inside the animated block so the h1 changes with the step. */
function StepBody({ slug, children }: { slug: StepSlug; children: React.ReactNode }) {
  const t = HEADINGS[slug]
  return (
    <>
      <h1 tabIndex={-1} className="ob-h1">
        {t.h}
      </h1>
      <p className="ob-lead">{t.sub}</p>
      {children}
    </>
  )
}

function Wizard({ slug }: { slug: StepSlug }) {
  const ob = useOnboarding()
  const navigate = useNavigate()
  const [sp] = useSearchParams()
  const fromReview = sp.get('from') === 'review'
  const [show, setShow] = useState(false)
  const idx = STEPS.findIndex((s) => s.slug === slug)
  const step = STEPS[idx]!
  const p = ob.profile
  useEffect(() => setShow(false), [slug])
  const errors = show ? validateStep(slug, p) : {}
  const Comp = STEP_COMPONENTS[slug]
  const target = (i: number) =>
    i >= STEPS.length ? '/create-profile/review' : `/create-profile/${STEPS[i]!.slug}`
  const forward = fromReview ? '/create-profile/review' : target(idx + 1)
  function goNext() {
    if (Object.keys(validateStep(slug, p)).length) {
      setShow(true)
      requestAnimationFrame(() => {
        const el = document.querySelector<HTMLElement>('[aria-invalid="true"], .ob-error')
        el?.focus()
      })
      return
    }
    navigate(forward)
  }
  const nextLabel = fromReview
    ? 'Save and back to preview'
    : idx === STEPS.length - 1
      ? 'Next, preview your profile'
      : `Next, ${step.next}`
  return (
    <StepShell
      stepKey={slug}
      title="Create your profile"
      counter={`${idx + 1}/10`}
      bar={{ value: idx + 1, max: 10 }}
      back={fromReview ? '/create-profile/review' : idx > 0 ? target(idx - 1) : undefined}
      nextLabel={slug === 'start' ? 'Start, choose your cause' : nextLabel}
      onNext={goNext}
      skip={'optional' in step && step.optional ? () => navigate(forward) : undefined}
      aside={
        slug === 'bio' ? (
          <BioExample name={ob.volunteer.name} headline={p.headline} />
        ) : (
          <aside className="ob-tip" aria-label="Tip">
            <p className="ob-tip-tag">SevaSetu tip</p>
            <p className="ob-tip-text">{TIPS[slug]}</p>
          </aside>
        )
      }
    >
      <StepBody slug={slug}>
        <Comp
          p={p}
          set={ob.setProfile}
          errors={errors}
          name={ob.volunteer.name}
          goNext={() => navigate(forward)}
        />
      </StepBody>
    </StepShell>
  )
}

export function Review() {
  const ob = useOnboarding()
  const navigate = useNavigate()
  const p = ob.profile
  const v = ob.volunteer
  const [problem, setProblem] = useState<StepSlug | null>(null)
  const missing = REQUIRED.filter((s) => Object.keys(validateStep(s, p)).length)
  const edit = (slug: StepSlug, label: string) => (
    <Link
      to={`/create-profile/${slug}?from=review`}
      className="ob-edit"
      aria-label={`Edit ${label}`}
    >
      <Pencil size={18} aria-hidden="true" />
    </Link>
  )
  const submitted = useRef(false)
  function submit() {
    if (submitted.current) return
    if (missing.length) {
      setProblem(missing[0]!)
      return
    }
    submitted.current = true
    commitProfile(ob.update, p)
    toast.success('Profile submitted')
    navigate('/create-profile/done')
  }
  const where = [p.locality, p.district].filter(Boolean).join(', ')
  return (
    <div className="ob-wizard ob-review">
      <h1 className="ob-h1" tabIndex={-1} ref={(el) => el?.focus({ preventScroll: true })}>
        Preview your profile
      </h1>
      <motion.div
        className="ob-banner"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div>
          <h2>Looking good{v.name ? `, ${v.name.split(' ')[0]}` : ''}!</h2>
          <p>
            Make any edits you want, then submit your profile. You can change everything after it is
            live.
          </p>
          <button type="button" className="sv-btn" onClick={submit}>
            Submit profile
          </button>
          {problem && (
            <p className="ob-error" role="alert">
              Almost there.{' '}
              <Link to={`/create-profile/${problem}?from=review`} className="sv-link">
                Finish “{STEPS.find((s) => s.slug === problem)!.title}”
              </Link>{' '}
              first.
            </p>
          )}
        </div>
        <svg
          viewBox="0 0 160 110"
          width="160"
          height="110"
          fill="none"
          aria-hidden="true"
          className="ob-banner-art"
        >
          <rect
            x="14"
            y="14"
            width="110"
            height="82"
            rx="10"
            fill="#fff"
            stroke="#14142b"
            strokeWidth="4"
          />
          <circle cx="42" cy="44" r="12" fill="#f1ebff" stroke="#14142b" strokeWidth="4" />
          <path
            d="M62 38h48M62 52h36M30 72h80"
            stroke="#14142b"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M120 70l26-40 8 6-26 40-12 4z"
            fill="#b426ff"
            stroke="#14142b"
            strokeWidth="4"
            strokeLinejoin="round"
          />
        </svg>
      </motion.div>
      <div className="ob-review-grid">
        <div className="ob-review-main">
          <section className="sv-card ob-panel">
            <div className="ob-ident">
              <Avatar name={v.name} photo={p.photo} size={88} />
              <div>
                <h2>{v.name}</h2>
                <p className="ob-meta">
                  <MapPin size={16} aria-hidden="true" /> {where || 'Add your location'}
                </p>
              </div>
              {edit('location', 'photo and location')}
            </div>
            <div className="ob-line">
              <h3>{p.headline || 'Add a headline'}</h3>
              {edit('headline', 'headline')}
            </div>
            <div className="ob-line">
              <p className="ob-bio">{p.bio || 'Write a short bio.'}</p>
              {edit('bio', 'bio')}
            </div>
          </section>
          <section className="sv-card ob-panel">
            <div className="ob-line">
              <h2>Cause and activities</h2>
              {edit('causes', 'cause')}
            </div>
            <div className="ob-chips">
              {p.cause && <span className="ob-chip ob-chip-static">{p.cause}</span>}
              {p.activities.map((a) => (
                <span key={a} className="ob-chip ob-chip-static">
                  {a}
                </span>
              ))}
            </div>
          </section>
          <section className="sv-card ob-panel">
            <div className="ob-line">
              <h2>Skills</h2>
              {edit('skills', 'skills')}
            </div>
            <div className="ob-chips">
              {p.skills.map((s) => (
                <span key={s} className="ob-chip ob-chip-static">
                  {s}
                </span>
              ))}
            </div>
          </section>
          <section className="sv-card ob-panel">
            <div className="ob-line">
              <h2>Past volunteering</h2>
              {edit('experience', 'volunteering')}
            </div>
            {p.experience.length ? (
              <ul className="ob-plain">
                {p.experience.map((x) => (
                  <li key={x.id}>
                    <strong>{x.title}</strong>
                    <span className="ob-meta">{expMeta(x)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="ob-meta">None added. That is fine for a first-timer.</p>
            )}
          </section>
          <section className="sv-card ob-panel">
            <div className="ob-line">
              <h2>Education</h2>
              {edit('education', 'education')}
            </div>
            {p.education.length ? (
              <ul className="ob-plain">
                {p.education.map((x) => (
                  <li key={x.id}>
                    <strong>{x.school}</strong>
                    <span className="ob-meta">{eduMeta(x)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="ob-meta">None added.</p>
            )}
          </section>
        </div>
        <div className="ob-review-side">
          <section className="sv-card ob-panel">
            <div className="ob-line">
              <h2>Languages</h2>
              {edit('languages', 'languages')}
            </div>
            <ul className="ob-plain">
              {p.languages.map((l) => (
                <li key={l.name}>
                  <strong>{l.name}</strong> <span className="ob-meta">{l.level}</span>
                </li>
              ))}
            </ul>
          </section>
          <section className="sv-card ob-panel">
            <div className="ob-line">
              <h2>Availability</h2>
              {edit('availability', 'availability')}
            </div>
            <ul className="ob-plain">
              <li>
                <strong>Days</strong>{' '}
                <span className="ob-meta">{p.weekdays.join(', ') || 'Not set'}</span>
              </li>
              <li>
                <strong>Times</strong>{' '}
                <span className="ob-meta">
                  {p.timeSlots.map((t) => t.split(' (')[0]).join(', ') || 'Not set'}
                </span>
              </li>
              <li>
                <strong>Per week</strong>{' '}
                <span className="ob-meta">
                  {p.hoursPerWeek >= 15 ? 'More than 10 hours' : `Up to ${p.hoursPerWeek} hours`}
                </span>
              </li>
              <li>
                <strong>Travel</strong> <span className="ob-meta">Up to {p.travelKm} km</span>
              </li>
              <li>
                <strong>Mode</strong>{' '}
                <span className="ob-meta">
                  {p.mode === 'either'
                    ? 'On-site or online'
                    : p.mode === 'online'
                      ? 'Online'
                      : 'On-site'}
                </span>
              </li>
            </ul>
          </section>
          <section className="sv-card ob-panel">
            <div className="ob-line">
              <h2>About you</h2>
              {edit('location', 'age and contact')}
            </div>
            <ul className="ob-plain">
              <li>
                <strong>Age</strong> <span className="ob-meta">{p.age || 'Not set'}</span>
              </li>
              <li>
                <strong>Mobile</strong> <span className="ob-meta">{p.phone || 'Not shared'}</span>
              </li>
            </ul>
          </section>
        </div>
      </div>
      <div className="ob-nav">
        <Link to="/create-profile/location" className="sv-btn-outline">
          <ArrowLeft size={18} aria-hidden="true" /> Back
        </Link>
        <button type="button" className="sv-btn" onClick={submit}>
          Submit profile
        </button>
      </div>
    </div>
  )
}

export function Finish() {
  const ob = useOnboarding()
  const matches = scoreProjects({ ...ob.volunteer, verified: true }, ob.state.projects).slice(0, 3)
  const title = (id: string) => ob.state.projects.find((p) => p.id === id)
  return (
    <div className="ob-wizard ob-finish">
      <motion.div
        className="ob-finish-head"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <motion.span
          initial={{ scale: 0.4 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 16 }}
          className="ob-finish-icon"
        >
          <CheckCircle2 size={44} aria-hidden="true" />
        </motion.span>
        <h1 className="ob-h1" tabIndex={-1} ref={(el) => el?.focus({ preventScroll: true })}>
          Your profile is live
        </h1>
        <p className="ob-lead">
          Organisers can now find you, {ob.volunteer.name.split(' ')[0]}. Here are the projects that
          fit you best today.
        </p>
      </motion.div>
      {matches.length ? (
        <ul className="ob-matches">
          {matches.map((m, i) => {
            const pr = title(m.projectId)
            return (
              <motion.li
                key={m.projectId}
                className="sv-card ob-match"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 + i * 0.08 }}
                whileHover={{ y: -4 }}
              >
                <span className="ob-score" aria-label={`${m.score} percent match`}>
                  {m.score}%
                </span>
                <div>
                  <h2>{m.projectTitle}</h2>
                  <p className="ob-meta">
                    {pr?.cause} ·{' '}
                    {pr?.mode === 'online' ? 'Online' : `${pr?.locality}, ${pr?.district}`}
                  </p>
                  <p className="ob-match-why">
                    {m.matchingSkills.join(', ')} · {m.shifts.length} shift
                    {m.shifts.length === 1 ? '' : 's'} that fit your days
                  </p>
                </div>
                <Link
                  to={`/projects/${m.projectId}`}
                  className="sv-btn-outline"
                  aria-label={`View ${m.projectTitle}`}
                >
                  View
                </Link>
              </motion.li>
            )
          })}
        </ul>
      ) : (
        <p className="ob-empty sv-card">
          No project fits all of your answers right now. New projects are posted every week. You can
          browse all projects from your home.
        </p>
      )}
      <p className="ob-meta ob-center">
        Matches assume your ID and college ID get verified. You can do that from your home.
      </p>
      <div className="ob-center">
        <Link to="/volunteer/dashboard" className="sv-btn">
          Go to your home <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </div>
    </div>
  )
}

export function VolunteerWizardRoute() {
  const { step } = useParams()
  const { state } = useOnboarding()
  if (state.account !== 'new') return <Navigate to="/signup" replace />
  if (step === 'review') return <Review />
  if (step === 'done')
    return state.volunteers[59]?.profileLive ? (
      <Finish />
    ) : (
      <Navigate to="/create-profile/review" replace />
    )
  const slug = STEPS.find((s) => s.slug === step)?.slug
  return slug ? <Wizard slug={slug} /> : <Navigate to="/create-profile/start" replace />
}
export type { ProfileDraft }

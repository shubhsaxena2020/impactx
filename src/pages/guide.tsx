import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import {
  BadgeCheck,
  Check,
  Clock,
  FileCheck,
  PhoneIncoming,
  Phone,
  X,
  Wallet,
  Star,
  ArrowRight,
  Bell,
  Upload,
  Radio,
} from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { toast } from 'sonner'
import { api, LANGUAGES, LEVELS, SLOTS, SUBJECTS } from '@/api'
import type { GuideFormalities, Level, Mode } from '@/api'
import type { GuideDraft } from '@/api/agent-schema'
import { AgentPane } from '@/components/agent-pane'
import { useApp, useQuery } from '@/store'
import { AnimatedList } from '@/components/ui/animated-list'
import { Confetti } from '@/components/ui/confetti'
import {
  Avatar,
  ArrowLink,
  Button,
  Empty,
  Field,
  FormatDate,
  GuideCard,
  MultiSelect,
  PageTitle,
  Panel,
  Pill,
  StepNav,
} from '@/components/shared'
const steps = [
  'Profile',
  'Expertise',
  'Languages',
  'Availability',
  'Pricing',
  'Verification',
  'Review',
]
export function GuideOnboarding() {
  const { data, act, busy, refresh } = useApp()
  const [params] = useSearchParams()
  const guide = data?.guides.find((g) => g.id === data.account?.guideId)
  const [step, setStep] = useState(0)
  const [submitted, setSubmitted] = useState(false)
  const [validation, setValidation] = useState('')
  const [aiDraft, setAiDraft] = useState<GuideDraft | null>(null)
  const [formalities, setFormalities] = useState<string[]>([])
  const [draftApplied, setDraftApplied] = useState(false)
  const reduced = useReducedMotion()
  const [form, setForm] = useState<GuideFormalities>({
    name: guide?.name ?? data?.account?.name ?? '',
    title: guide?.title ?? '',
    city: guide?.city ?? '',
    bio: guide?.bio ?? '',
    subjects: guide?.subjects ?? [],
    levels: guide?.levels ?? ['Beginner'],
    languages: guide?.languages ?? ['English'],
    availability: guide?.availability ?? [],
    rate: guide?.rate ?? 0,
    mode: guide?.mode ?? ['online'],
    idNumber: '',
    idFile: '',
    credentialFile: '',
  })
  const set = <K extends keyof GuideFormalities>(key: K, value: GuideFormalities[K]) =>
    setForm((f) => ({ ...f, [key]: value }))
  const pending = Boolean(guide?.reviewAt && !guide.verified)
  useEffect(() => {
    if (!pending) return
    const timer = setInterval(() => void refresh(), 1200)
    return () => clearInterval(timer)
  }, [pending, refresh])
  const next = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const missing =
      step === 1 && (!form.subjects.length || !form.levels.length)
        ? 'Choose a subject and at least one level.'
        : step === 2 && !form.languages.length
          ? 'Choose at least one language.'
          : step === 3 && (!form.availability.length || !form.mode.length)
            ? 'Choose a preferred time and session format.'
            : ''
    setValidation(missing)
    if (!missing) setStep((s) => s + 1)
  }
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const result = await act(() => api.submitGuide(form), 'Your profile is under review.')
    if (result) setSubmitted(true)
  }
  const verified = guide?.verified && (submitted || params.get('edit') !== '1')
  if (pending || verified)
    return (
      <>
        <PageTitle
          eyebrow="ONE STEP CLOSER"
          title={pending ? 'Good things take a moment.' : 'Your experience. Verified.'}
        />
        <Panel className="verification-state">
          {verified && !reduced && submitted && (
            <Confetti
              className="confetti"
              options={{
                particleCount: 90,
                spread: 85,
                colors: ['#b426ff', '#4c86f6', '#ffffff'],
                disableForReducedMotion: true,
              }}
            />
          )}
          <div className="success-icon">
            {pending ? <Clock size={38} /> : <BadgeCheck size={42} />}
          </div>
          <Pill good>{pending ? 'Under review' : 'Verified guide'}</Pill>
          <h2>
            {pending ? 'We’re reviewing your formalities.' : 'You’re ready to make an impact.'}
          </h2>
          <p className="muted measure">
            {pending
              ? 'Your identity and credential filenames have been received. This demo automatically verifies your profile in a few seconds.'
              : 'Your profile is verified. Preview your marketplace card, then publish it when you’re ready.'}
          </p>
          <p className="small muted">
            ID: {guide?.maskedId} · {guide?.credentialFile}
          </p>
          {verified && <ArrowLink to="/guide/listing">Preview my listing</ArrowLink>}
        </Panel>
      </>
    )
  return (
    <>
      <PageTitle
        eyebrow="SHARE WHAT YOU KNOW"
        title="Great guides start here."
        description="A few formalities. A world of possibilities. Tell us about the experience you want to share."
      />
      <AgentPane
        agent="onboarding"
        context={{
          guide: {
            name: form.name,
            title: form.title,
            city: form.city,
            bio: form.bio,
            subjects: form.subjects,
            levels: form.levels,
            languages: form.languages,
            availability: form.availability,
            rate: form.rate,
            mode: form.mode,
          },
          formalities: {
            idProvided: form.idNumber.length >= 4,
            idFileProvided: Boolean(form.idFile),
            credentialProvided: Boolean(form.credentialFile),
          },
        }}
        greeting="Paste a short introduction or CV text. I’ll draft your subjects, teaching levels, languages, free slots, headline and bio, with confidence labels. You edit and confirm; verification stays a separate step."
        placeholder="I’m a software engineer in Lucknow. I teach Python to beginners in Hindi and English, free on weekend mornings…"
        example="I am Kavya Singh from Lucknow, a software engineer with 5 years of Python teaching. I teach beginners in Hindi and English, online on weekend mornings, for free sessions. I help learners build practical projects."
        onResult={(result) => {
          if (result.data.guideDraft) {
            setAiDraft(result.data.guideDraft)
            setFormalities(result.data.formalities ?? [])
            setDraftApplied(false)
          }
        }}
      />
      {aiDraft && (
        <Panel className="agent-result">
          <Pill good>AI draft, you confirm</Pill>
          <h2>Make this profile yours.</h2>
          <p className="small muted">
            Edit the extracted fields, then apply them to your onboarding steps. Low-confidence
            fields need a closer look.
          </p>
          <div className="form-stack">
            {Object.entries(aiDraft.fields).map(([key, value]) => (
              <Field
                key={key}
                label={`Draft ${key === 'title' ? 'headline' : key}`}
                hint={`${aiDraft.confidence[key] ?? 'low'} confidence${Array.isArray(value) ? ' · separate values with commas' : ''}`}
              >
                {key === 'bio' ? (
                  <textarea
                    rows={3}
                    value={String(value)}
                    onChange={(e) =>
                      setAiDraft((d) => d && { ...d, fields: { ...d.fields, bio: e.target.value } })
                    }
                  />
                ) : (
                  <input
                    type={key === 'rate' ? 'number' : 'text'}
                    min={key === 'rate' ? 0 : undefined}
                    value={Array.isArray(value) ? value.join(', ') : String(value)}
                    onChange={(e) => {
                      const edited = Array.isArray(value)
                        ? e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean)
                        : key === 'rate'
                          ? Number(e.target.value)
                          : e.target.value
                      setAiDraft((d) => d && { ...d, fields: { ...d.fields, [key]: edited } })
                    }}
                  />
                )}
              </Field>
            ))}
          </div>
          {formalities.length > 0 && (
            <div className="review-decisions">
              <h3>Still to complete</h3>
              <ul>
                {formalities.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="agent-confirm">
            <Button
              onClick={() => {
                setForm((f) => ({ ...f, ...aiDraft.fields }))
                setStep(0)
                setDraftApplied(true)
              }}
            >
              <Check size={16} />
              Apply draft to my profile
            </Button>
            {draftApplied && (
              <p role="status" className="small accent">
                Draft applied. Review each step below before submitting.
              </p>
            )}
          </div>
        </Panel>
      )}
      <StepNav items={steps} current={step} />
      <Panel className="onboarding-panel">
        <div className="row between">
          <h2>{steps[step]}</h2>
          <Pill>
            Step {step + 1} of {steps.length}
          </Pill>
        </div>
        <form className="form-stack" onSubmit={step === 6 ? submit : next}>
          {step === 0 && (
            <>
              <div className="grid two">
                <Field label="Full name">
                  <input required value={form.name} onChange={(e) => set('name', e.target.value)} />
                </Field>
                <Field label="City">
                  <input
                    required
                    value={form.city}
                    onChange={(e) => set('city', e.target.value)}
                    placeholder="e.g. Kanpur"
                  />
                </Field>
              </div>
              <Field label="Your professional headline">
                <input
                  required
                  value={form.title}
                  onChange={(e) => set('title', e.target.value)}
                  placeholder="e.g. Software engineer & Python guide"
                />
              </Field>
              <Field
                label="A little about you"
                hint="At least 20 characters. Let learners know how you can help."
              >
                <textarea
                  minLength={20}
                  required
                  value={form.bio}
                  onChange={(e) => set('bio', e.target.value)}
                  rows={5}
                />
              </Field>
            </>
          )}
          {step === 1 && (
            <>
              <MultiSelect
                label="What can you guide people in?"
                options={SUBJECTS}
                value={form.subjects}
                onChange={(v) => set('subjects', v)}
              />
              <MultiSelect
                label="Experience levels you teach"
                options={LEVELS}
                value={form.levels}
                onChange={(v) => set('levels', v as Level[])}
              />
            </>
          )}
          {step === 2 && (
            <MultiSelect
              label="Languages you’re comfortable teaching in"
              options={LANGUAGES}
              value={form.languages}
              onChange={(v) => set('languages', v)}
            />
          )}{' '}
          {step === 3 && (
            <>
              <MultiSelect
                label="Your weekly availability"
                options={SLOTS}
                value={form.availability}
                onChange={(v) => set('availability', v)}
              />
              <MultiSelect
                label="Session formats"
                options={['online', 'in-person']}
                value={form.mode}
                onChange={(v) => set('mode', v as Mode[])}
              />
              <p className="small muted">
                Times are in India Standard Time. Learners request a preferred slot; you decide
                whether to accept.
              </p>
            </>
          )}
          {step === 4 && (
            <>
              <Field label="How would you like to guide?">
                <select
                  value={form.rate === 0 ? 'free' : 'paid'}
                  onChange={(e) => set('rate', e.target.value === 'free' ? 0 : 500)}
                >
                  <option value="free">Give your time — free sessions</option>
                  <option value="paid">Offer paid sessions</option>
                </select>
              </Field>
              {form.rate > 0 && (
                <Field label="Rate per session (Rs)">
                  <input
                    type="number"
                    min="1"
                    max="100000"
                    required
                    value={form.rate}
                    onChange={(e) => set('rate', Number(e.target.value))}
                  />
                </Field>
              )}
              <Panel className="soft-panel">
                <Wallet className="accent" />
                <h3>Your knowledge. Your terms.</h3>
                <p className="muted">
                  Your rate is always shown before a request. This demo does not collect or transfer
                  payments.
                </p>
              </Panel>
            </>
          )}
          {step === 5 && (
            <>
              <div className="inline-note">
                <FileCheck />
                <p>
                  Only file names and the last four ID digits are retained. Use sample documents for
                  this simulated verification.
                </p>
              </div>
              <Field label="ID number" hint="At least four digits. Only a masked value is saved.">
                <input
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  required
                  minLength={4}
                  value={form.idNumber}
                  onChange={(e) => set('idNumber', e.target.value.replace(/\D/g, ''))}
                />
              </Field>
              {(['idFile', 'credentialFile'] as const).map((key, i) => (
                <Field
                  key={key}
                  label={i === 0 ? 'Identity document' : 'Credential or certificate'}
                  hint="PDF or image, up to 5 MB. File contents are not uploaded."
                >
                  <div className="upload-box">
                    <Upload size={22} />
                    <input
                      type="file"
                      required
                      accept=".pdf,.png,.jpg,.jpeg,.webp"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file && file.size > 5 * 1024 * 1024) {
                          e.target.value = ''
                          set(key, '')
                          toast.error('Choose a file smaller than 5 MB.')
                        } else set(key, file?.name ?? '')
                      }}
                    />
                    {form[key] && <span className="small">{form[key]}</span>}
                  </div>
                </Field>
              ))}
            </>
          )}
          {step === 6 && (
            <>
              <div className="review-summary">
                <Avatar name={form.name} large />
                <div>
                  <h3>{form.name}</h3>
                  <p className="muted">
                    {form.title} · {form.city}
                  </p>
                </div>
              </div>
              <p className="muted">{form.bio}</p>
              <dl className="summary-list">
                <dt>Expertise</dt>
                <dd>
                  {form.subjects.join(', ')} · {form.levels.join(', ')}
                </dd>
                <dt>Languages</dt>
                <dd>{form.languages.join(', ')}</dd>
                <dt>Availability</dt>
                <dd>{form.availability.join(', ')}</dd>
                <dt>Sessions</dt>
                <dd>
                  {form.mode.join(', ')} · {form.rate === 0 ? 'Free' : `Rs ${form.rate}`}
                </dd>
                <dt>Verification</dt>
                <dd>
                  •••• •••• {form.idNumber.slice(-4)} · {form.idFile} · {form.credentialFile}
                </dd>
              </dl>
            </>
          )}
          {validation && (
            <p role="alert" className="error-text">
              {validation}
            </p>
          )}
          <div className="form-actions">
            {step > 0 && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setStep((s) => s - 1)
                  setValidation('')
                }}
              >
                Back
              </Button>
            )}
            <Button disabled={busy} type="submit">
              {busy ? 'Submitting…' : step === 6 ? 'Submit for verification' : 'Continue'}
              <ArrowRight size={16} />
            </Button>
          </div>
        </form>
      </Panel>
    </>
  )
}
export function GuideListing() {
  const { data, act, busy } = useApp()
  const g = data?.guides.find((g) => g.id === data.account?.guideId)
  return (
    <>
      <PageTitle
        eyebrow="YOUR EXPERIENCE, OUT IN THE WORLD"
        title="Make your mark."
        description="This is how learners will see you. Publish when you’re ready to welcome your first request."
      />
      {!g ? (
        <Empty
          title="Let’s introduce you first."
          text="Complete your guide profile to create a marketplace listing."
          action={<ArrowLink to="/guide/onboarding">Create my profile</ArrowLink>}
        />
      ) : (
        <div className="listing-grid">
          <GuideCard guide={g} />
          <Panel>
            <Pill good={g.published}>
              {g.published
                ? 'Live in the marketplace'
                : g.verified
                  ? 'Ready to publish'
                  : 'Awaiting verification'}
            </Pill>
            <h2>{g.published ? 'Your door is open.' : 'Great guidance starts with hello.'}</h2>
            <p className="muted">
              {g.published
                ? 'Learners can discover your profile and request a conversation. Pause your listing whenever you need space.'
                : 'Publish your verified profile to appear in the marketplace and receive session requests.'}
            </p>
            <dl className="summary-list">
              <dt>Verification</dt>
              <dd>{g.verified ? 'Complete' : 'Under review'}</dd>
              <dt>Pricing</dt>
              <dd>{g.rate === 0 ? 'Free sessions' : `Rs ${g.rate} per session`}</dd>
              <dt>Formats</dt>
              <dd>{g.mode.join(', ')}</dd>
            </dl>
            <div className="row wrap">
              <Button
                disabled={busy || !g.verified}
                aria-pressed={g.published}
                onClick={() =>
                  void act(
                    () => api.publishGuide(!g.published),
                    g.published ? 'Listing paused.' : 'You’re live in the marketplace.',
                  )
                }
              >
                <Radio size={16} />
                {g.published ? 'Pause listing' : 'Publish listing'}
              </Button>
              <Button asChild variant="outline">
                <Link to="/guide/onboarding?edit=1">Edit profile</Link>
              </Button>
            </div>
            {g.published && (
              <div className="mt-6">
                <ArrowLink to="/guide/dashboard" secondary>
                  Open my workspace
                </ArrowLink>
              </div>
            )}
            {!g.verified && (
              <Link to="/guide/onboarding" className="text-link">
                View verification status
              </Link>
            )}
          </Panel>
        </div>
      )}
    </>
  )
}
function IncomingBrief({ sessionId }: { sessionId: string }) {
  const query = useQuery(() => api.learnerBrief(sessionId), [sessionId])
  if (!query.value) return <p className="small muted">Preparing learner details…</p>
  return (
    <AgentPane
      agent="onboarding"
      compact
      context={{ learner: query.value }}
      greeting="I’ll check the learner’s goal, level and preferred language before you answer."
      initialMessage="Use brief_for_guide to prepare a concise incoming-call brief from the supplied learner facts."
    />
  )
}
export function GuideDashboard() {
  const { data, act, busy, refresh } = useApp()
  const navigate = useNavigate()
  const reduced = useReducedMotion()
  const g = data?.guides.find((g) => g.id === data.account?.guideId)
  const sessions = data?.sessions ?? []
  const incoming = sessions.filter((s) => s.status === 'pending')
  const upcoming = sessions.filter((s) => ['accepted', 'active'].includes(s.status))
  const completed = sessions.filter((s) => s.status === 'completed')
  useEffect(() => {
    const timer = setInterval(() => void refresh(), 5000)
    return () => clearInterval(timer)
  }, [refresh])
  useEffect(() => {
    if (!g?.published) return
    const timer = setInterval(() => {
      void api
        .simulateIncoming()
        .then(() => {
          toast.info('An incoming learning request is waiting.')
          void refresh()
        })
        .catch(() => {})
    }, 45000)
    return () => clearInterval(timer)
  }, [g?.published, refresh])
  const answer = async (id: string, accept: boolean) => {
    const s = await act(
      () => api.respondSession(id, accept),
      accept ? 'Request accepted.' : 'Request declined.',
    )
    if (s && accept) navigate(`/session/${s.id}`)
  }
  return (
    <>
      <PageTitle
        eyebrow="A LITTLE GUIDANCE. A LASTING IMPACT."
        title={`Welcome back, ${data?.account?.name.split(' ')[0]}.`}
        description="Someone’s next step could start with you."
        action={
          <Button
            disabled={busy || !g?.published}
            onClick={() => void act(() => api.simulateIncoming(), 'Incoming request simulated.')}
          >
            <PhoneIncoming size={16} />
            Simulate a call
          </Button>
        }
      />
      {!g?.published && (
        <Panel className="inline-note">
          <Radio className="accent" />
          <div>
            <strong>{g ? 'Your listing is paused.' : 'Your guide profile is waiting.'}</strong>
            <p className="small muted">
              {g
                ? 'Publish to receive learning requests.'
                : 'Complete the formalities and start sharing what you know.'}
            </p>
          </div>
          <ArrowLink to={g ? '/guide/listing' : '/guide/onboarding'}>
            {g ? 'My listing' : 'Get started'}
          </ArrowLink>
        </Panel>
      )}
      <div className="grid four metrics">
        <Panel>
          <HeartLabel
            label="Sessions completed"
            value={completed.length}
            icon={<BadgeCheck size={18} />}
          />
        </Panel>
        <Panel>
          <HeartLabel
            label="Upcoming conversations"
            value={upcoming.length}
            icon={<Clock size={18} />}
          />
        </Panel>
        <Panel>
          <HeartLabel
            label="Demo earnings"
            value={`Rs ${completed.reduce((sum, s) => sum + s.rate, 0)}`}
            icon={<Wallet size={18} />}
          />
        </Panel>
        <Panel>
          <HeartLabel
            label="Your guide rating"
            value={g?.rating.toFixed(1) ?? '—'}
            icon={<Star size={18} />}
          />
        </Panel>
      </div>
      <div className="dashboard-grid">
        <div>
          <div className="section-heading">
            <h2>At your door</h2>
            <Pill good>{incoming.length} incoming</Pill>
          </div>
          {incoming.length ? (
            incoming.map((s) => (
              <motion.section
                key={s.id}
                className="incoming-panel"
                initial={reduced ? false : { opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
              >
                <div className="row">
                  <motion.div
                    className="call-icon"
                    animate={reduced ? undefined : { rotate: [0, -12, 12, 0] }}
                    transition={{ duration: 0.6, repeat: Infinity, repeatDelay: 1.4 }}
                  >
                    <PhoneIncoming size={27} />
                  </motion.div>
                  <div>
                    <p className="eyebrow">INCOMING LEARNING REQUEST</p>
                    <h3>{s.learnerName}</h3>
                    <p className="muted small">Wants to explore {s.goal}</p>
                  </div>
                </div>
                <IncomingBrief key={s.id} sessionId={s.id} />
                <div className="row wrap">
                  <Button disabled={busy} onClick={() => void answer(s.id, true)}>
                    <Phone size={16} />
                    Accept request
                  </Button>
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() => void answer(s.id, false)}
                  >
                    <X size={16} />
                    Decline
                  </Button>
                </div>
              </motion.section>
            ))
          ) : (
            <Panel>
              <Empty
                title="Your next conversation is on its way."
                text="Stay available, or use “Simulate a call” to try an incoming request."
              />
            </Panel>
          )}
          <div className="section-heading">
            <h2>Coming up</h2>
            <Pill>{upcoming.length} sessions</Pill>
          </div>
          {upcoming.length ? (
            upcoming.map((s) => (
              <Panel key={s.id} className="session-row">
                <Avatar name={s.learnerName} />
                <div>
                  <strong>{s.learnerName}</strong>
                  <p className="small muted">
                    {s.goal} · <FormatDate value={s.scheduledAt} />
                  </p>
                </div>
                <Button asChild size="sm">
                  <Link to={`/session/${s.id}`}>
                    Join room
                    <ArrowRight size={14} />
                  </Link>
                </Button>
              </Panel>
            ))
          ) : (
            <p className="muted empty-line">Accepted requests will appear here.</p>
          )}
          <div className="section-heading">
            <h2>Conversations that counted</h2>
          </div>
          {completed.length ? (
            completed.map((s) => (
              <Panel key={s.id} className="session-row">
                <div className="small-success">
                  <Check size={18} />
                </div>
                <div>
                  <strong>{s.goal}</strong>
                  <p className="muted small">
                    {s.learnerName} · <FormatDate value={s.endedAt ?? s.createdAt} />
                  </p>
                </div>
                <Link to={`/results/${s.id}`} className="text-link small">
                  View results
                  <ArrowRight size={14} />
                </Link>
              </Panel>
            ))
          ) : (
            <Empty
              title="Your story starts here."
              text="Completed sessions and their outcomes will appear here."
            />
          )}
        </div>
        <Panel className="activity-panel">
          <div className="row between">
            <h3>In the loop</h3>
            <Bell size={18} />
          </div>
          <p className="small muted">Your latest requests and updates.</p>
          {data?.notifications.length ? (
            reduced ? (
              <div>
                {data.notifications.slice(0, 8).map((n) => (
                  <Link to={n.href} key={n.id} className="activity-item">
                    <span className="status-dot" />
                    <div>
                      <strong>{n.title}</strong>
                      <p className="small muted">{n.body}</p>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <AnimatedList delay={400}>
                {data.notifications.slice(0, 8).map((n) => (
                  <Link to={n.href} key={n.id} className="activity-item">
                    <span className="status-dot" />
                    <div>
                      <strong>{n.title}</strong>
                      <p className="small muted">{n.body}</p>
                    </div>
                  </Link>
                ))}
              </AnimatedList>
            )
          ) : (
            <p className="muted small">You’re all caught up.</p>
          )}
          <div className="sidebar-note">
            <Star size={20} />
            <h4>
              Be someone’s
              <br />
              “now I get it.”
            </h4>
            <p className="small muted">Every good question is a chance to make a difference.</p>
          </div>
        </Panel>
      </div>
    </>
  )
}
function HeartLabel({
  label,
  value,
  icon,
}: {
  label: string
  value: string | number
  icon: React.ReactNode
}) {
  return (
    <>
      <div className="row between muted small">
        <span>{label}</span>
        {icon}
      </div>
      <strong className="metric-value">{value}</strong>
    </>
  )
}

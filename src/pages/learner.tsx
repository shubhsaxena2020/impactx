import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { ArrowRight, Sparkles, Check, Phone, Clock, ArrowLeftRight, Radio, X } from 'lucide-react'
import { api, LANGUAGES, LEVELS, SLOTS, SUBJECTS } from '@/api'
import type { Intake, Level, Match, Mode } from '@/api'
import type { AgentResponse } from '@/api/agent-schema'
import { AgentPane } from '@/components/agent-pane'
import { useApp, useQuery } from '@/store'
import {
  ArrowLink,
  Avatar,
  Breakdown,
  Button,
  Empty,
  ErrorState,
  Field,
  GuideCard,
  Loading,
  MultiSelect,
  PageTitle,
  Panel,
  Pill,
  Scene,
} from '@/components/shared'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
export function LearnerStart() {
  const { data, act, busy } = useApp()
  const [form, setForm] = useState<Intake>(data!.intake)
  const [error, setError] = useState('')
  const [agentResult, setAgentResult] = useState<AgentResponse | null>(null)
  const navigate = useNavigate()
  const set = <K extends keyof Intake>(key: K, value: Intake[K]) =>
    setForm((f) => ({ ...f, [key]: value }))
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!form.availability.length) {
      setError('Choose at least one preferred time.')
      return
    }
    const saved = await act(() => api.saveIntake(form))
    if (saved) navigate('/learn/match')
  }
  return (
    <>
      <PageTitle
        eyebrow="A STARTING POINT, NOT A FINISH LINE"
        title="What’s your next chapter?"
        description="You bring the curiosity. We’ll help you find the right person to guide it."
      />
      <AgentPane
        agent="match"
        greeting="Tell me what you want to learn, your experience level, preferred language, free time and budget. I’ll ask if anything is missing, search verified guides and explain the best fits."
        placeholder="I’m in class 11 in Lucknow. I want Python from scratch, Hindi or English, weekend mornings. I can’t pay much."
        example="I’m in class 11 in Lucknow, want to learn Python from scratch. Hindi or English is fine, I’m free on weekend mornings and can’t pay much."
        onResult={(result) => {
          setAgentResult(result)
          if (result.data.profile) setForm((f) => ({ ...f, ...result.data.profile }))
        }}
      />
      {Boolean(agentResult?.data.matches?.length) && (
        <section className="agent-result" aria-label="Recommended guides">
          <div className="section-heading">
            <h2>Your top three connections</h2>
            <Pill good>You choose your guide</Pill>
          </div>
          <div className="chips agent-profile-chips">
            <Pill>
              {form.goal} · {form.level}
            </Pill>
            <Pill>{form.language}</Pill>
            <Pill>{form.budget === 0 ? 'Free sessions' : `Up to Rs ${form.budget}`}</Pill>
            <Pill>{form.availability.join(', ')} · IST</Pill>
          </div>
          <div className="grid match-grid">
            {agentResult!.data.matches!.map((m) => (
              <GuideCard key={m.guide.id} guide={m.guide} match={m} />
            ))}
          </div>
          <div className="agent-confirm">
            <Button
              disabled={busy}
              onClick={async () => {
                const saved = await act(() =>
                  api.saveIntake({ ...form, why: form.why || 'Learn with a guide' }),
                )
                if (saved) navigate('/learn/match', { state: { agentResult } })
              }}
            >
              Review these matches <ArrowRight size={16} />
            </Button>
            <p className="small muted">
              Confirm these preferences to compare guides and request a session.
            </p>
          </div>
        </section>
      )}
      <details className="form-fallback">
        <summary>Prefer a form?</summary>
        <div className="intake-layout">
          <Panel>
            <form className="form-stack" onSubmit={submit}>
              <Field label="What would you like to learn?">
                <input
                  required
                  list="subjects"
                  value={form.goal}
                  onChange={(e) => set('goal', e.target.value)}
                  placeholder="e.g. Python, design, communication…"
                />
                <datalist id="subjects">
                  {SUBJECTS.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </datalist>
              </Field>
              <div className="grid two">
                <Field label="Your current level">
                  <select
                    value={form.level}
                    onChange={(e) => set('level', e.target.value as Level)}
                  >
                    {LEVELS.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Preferred language">
                  <select value={form.language} onChange={(e) => set('language', e.target.value)}>
                    {LANGUAGES.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field label="What would this help you do?">
                <textarea
                  required
                  rows={3}
                  value={form.why}
                  onChange={(e) => set('why', e.target.value)}
                  placeholder="A project, a career move, a little more confidence…"
                />
              </Field>
              <div className="grid two">
                <Field label="Budget per session (Rs)" hint="Enter 0 for free guides.">
                  <input
                    required
                    type="number"
                    min="0"
                    max="100000"
                    value={form.budget}
                    onChange={(e) => set('budget', Number(e.target.value))}
                  />
                </Field>
                <Field label="How would you like to meet?">
                  <select value={form.mode} onChange={(e) => set('mode', e.target.value as Mode)}>
                    <option value="online">Online</option>
                    <option value="in-person">In person</option>
                  </select>
                </Field>
              </div>
              <Field label="Your city">
                <input
                  required={form.mode === 'in-person'}
                  value={form.city}
                  onChange={(e) => set('city', e.target.value)}
                  placeholder="e.g. Kanpur"
                />
              </Field>
              <MultiSelect
                label="When does learning fit your week? (IST)"
                options={SLOTS}
                value={form.availability}
                onChange={(v) => set('availability', v)}
              />
              {error && (
                <p className="error-text" role="alert">
                  {error}
                </p>
              )}
              <div className="form-actions">
                <Button disabled={busy} type="submit">
                  {busy ? 'Saving your goal…' : 'Find my people'}
                  <Sparkles size={17} />
                </Button>
              </div>
            </form>
          </Panel>
          <aside className="intake-aside">
            <div className="goal-art">
              <span>YOU</span>
              <Sparkles size={40} />
              <span>WHAT’S NEXT</span>
            </div>
            <p className="eyebrow">A THOUGHTFUL INTRODUCTION</p>
            <h2>
              A good match
              <br />
              starts with you.
            </h2>
            <p className="muted">Every recommendation comes with a reason. Here’s what matters:</p>
            <ul className="clean-list">
              {[
                ['Subject fit', '40 points'],
                ['Experience level', '20 points'],
                ['Shared availability', '20 points'],
                ['Language + budget', '20 points'],
              ].map(([l, v]) => (
                <li key={l}>
                  <Check size={15} />
                  <span>{l}</span>
                  <strong>{v}</strong>
                </li>
              ))}
            </ul>
            <p className="small muted">
              Every score comes from the same explainable engine, whether you use the assistant or
              this form. You choose who to contact.
            </p>
          </aside>
        </div>
      </details>
    </>
  )
}
export function MatchExplorer({ organization = false }: { organization?: boolean }) {
  const { data, act, busy, refresh } = useApp()
  const navigate = useNavigate()
  const location = useLocation()
  const agentResult = !organization
    ? (location.state?.agentResult as AgentResponse | undefined)
    : undefined
  const query = useQuery(
    () => api.matches(organization),
    [organization, data?.account?.id, data?.intake.goal, data?.organization.goal],
  )
  const [compared, setCompared] = useState<string[]>([])
  const matches = agentResult?.data.matches
    ? query.value
        ?.filter((m) => agentResult.data.matches!.some((a) => a.guide.id === m.guide.id))
        .slice(0, 3)
    : query.value
  const [compareOpen, setCompareOpen] = useState(false)
  const [selected, setSelected] = useState<string[]>(data?.organization.selectedGuideIds ?? [])
  const sessions = data?.sessions ?? []
  const waiting = !organization
    ? sessions.find((s) => ['pending', 'accepted', 'active'].includes(s.status) && !s.orgId)
    : undefined
  const declined = !organization ? sessions.find((s) => s.status === 'declined') : undefined
  useEffect(() => {
    if (!waiting) return
    const timer = setInterval(() => void refresh(), 2500)
    return () => clearInterval(timer)
  }, [waiting?.id, refresh])
  const request = async (m: Match, callNow: boolean) => {
    const s = await act(
      () =>
        api.requestSession({
          guideId: m.guide.id,
          goal: data!.intake.goal,
          slot:
            m.guide.availability.find((s) => data!.intake.availability.includes(s)) ??
            m.guide.availability[0],
          callNow,
        }),
      'Request sent. Your guide will respond shortly.',
    )
    if (s) window.scrollTo({ top: 0, behavior: 'instant' })
  }
  const compare = (id: string) =>
    setCompared((ids) =>
      ids.includes(id) ? ids.filter((x) => x !== id) : ids.length < 3 ? [...ids, id] : ids,
    )
  const toggle = (id: string) =>
    setSelected((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))
  const save = async () => {
    const result = await act(() => api.selectGuides(selected), 'Your guides are selected.')
    if (result) navigate('/org/groups')
  }
  return (
    <>
      <PageTitle
        eyebrow="THE RIGHT PEOPLE, FOR YOUR NEXT STEP"
        title={organization ? 'Good guides. Greater together.' : 'A few people you should meet.'}
        description={`Your ${organization ? 'organization’s ' : ''}goal: ${organization ? data?.organization.goal : data?.intake.goal}. Every match comes with a reason.`}
        action={
          organization ? (
            <Button disabled={busy || !selected.length} onClick={() => void save()}>
              Use {selected.length} guide{selected.length === 1 ? '' : 's'}
              <ArrowRight size={16} />
            </Button>
          ) : (
            <ArrowLink to="/learn/start" secondary>
              Edit my goal
            </ArrowLink>
          )
        }
      />
      {waiting && (
        <Panel className="waiting-panel">
          <div className="row">
            <div className="call-icon">{waiting.status === 'pending' ? <Clock /> : <Phone />}</div>
            <div>
              <Pill good>
                {waiting.status === 'pending' ? 'Request sent' : 'Your room is ready'}
              </Pill>
              <h3>
                {waiting.status === 'pending'
                  ? `Waiting for ${data?.guides.find((g) => g.id === waiting.guideId)?.name}…`
                  : 'Your guide accepted. Let’s learn.'}
              </h3>
              <p className="small muted">
                {waiting.goal} · {waiting.learnerName}
              </p>
            </div>
          </div>
          {waiting.status === 'pending' ? (
            <div className="demo-handoff">
              <p className="small muted">
                Try the other side of this demo: open the guide’s workspace to accept or decline
                this request.
              </p>
              <Button
                variant="outline"
                disabled={busy}
                onClick={async () => {
                  const result = await act(() => api.enterGuideDemo(waiting.guideId))
                  if (result) navigate('/guide/dashboard')
                }}
              >
                <ArrowLeftRight size={15} />
                Open guide’s demo workspace
              </Button>
            </div>
          ) : (
            <ArrowLink to={`/session/${waiting.id}`}>Join session</ArrowLink>
          )}
        </Panel>
      )}
      {!waiting && declined && (
        <Panel className="inline-note">
          <X size={18} />
          <p className="small">
            Your previous request was declined. Another guide or time could be a better fit.
          </p>
        </Panel>
      )}
      <div className="match-intro panel">
        <div>
          <p className="eyebrow">
            <Sparkles size={13} />
            THE SEVASETU ENGINE
          </p>
          <h2>
            {query.loading ? 'Connecting the dots…' : 'A thoughtful match. An explained score.'}
          </h2>
          <p className="muted small">
            Subject 40 · Level 20 · Shared time 20 · Language 10 · Budget 10
          </p>
          <div className="chips">
            <Pill good>
              <Check size={12} />
              Verified guides only
            </Pill>
            <Pill>Same input. Same match.</Pill>
          </div>
        </div>
        <Scene compact />
      </div>
      <div className="results-toolbar">
        <p className="small muted">{matches?.length ?? 0} ranked matches · scores out of 100</p>
        <Button
          variant="outline"
          size="sm"
          disabled={compared.length < 2}
          onClick={() => setCompareOpen(true)}
        >
          <ArrowLeftRight size={15} />
          Compare ({compared.length}/3)
        </Button>
      </div>
      {query.loading ? (
        <Loading label="Matching subject, level, language, time and budget…" />
      ) : query.error ? (
        <ErrorState message={query.error} retry={query.reload} />
      ) : matches?.length ? (
        <div className="grid match-grid">
          {matches.map((m, i) => (
            <div key={m.guide.id} className="match-wrapper">
              {i === 0 && (
                <div className="best-match">
                  <Sparkles size={13} />
                  YOUR STRONGEST MATCH
                </div>
              )}
              <GuideCard guide={m.guide} match={m}>
                <div className="match-card-actions">
                  {organization ? (
                    <Button
                      variant={selected.includes(m.guide.id) ? 'default' : 'outline'}
                      size="sm"
                      aria-pressed={selected.includes(m.guide.id)}
                      onClick={() => toggle(m.guide.id)}
                    >
                      {selected.includes(m.guide.id) ? <Check size={15} /> : <PlusIcon />}
                      {selected.includes(m.guide.id) ? 'Selected' : 'Select guide'}
                    </Button>
                  ) : (
                    <>
                      <Button
                        size="sm"
                        disabled={busy || Boolean(waiting)}
                        onClick={() => void request(m, false)}
                      >
                        Request
                      </Button>
                      <button
                        className="icon-button"
                        aria-label={`Call ${m.guide.name} now`}
                        disabled={busy || Boolean(waiting)}
                        onClick={() => void request(m, true)}
                      >
                        <Phone size={16} />
                      </button>
                    </>
                  )}
                </div>
              </GuideCard>
              <label className="compare-check">
                <input
                  type="checkbox"
                  checked={compared.includes(m.guide.id)}
                  disabled={!compared.includes(m.guide.id) && compared.length === 3}
                  onChange={() => compare(m.guide.id)}
                />
                Compare this guide
              </label>
            </div>
          ))}
        </div>
      ) : (
        <Empty
          title="Let’s widen the circle."
          text="No guides support that format in your city. Try online sessions or adjust your goal."
          action={
            <ArrowLink to={organization ? '/org/start' : '/learn/start'}>Adjust goal</ArrowLink>
          }
        />
      )}
      <Dialog open={compareOpen} onOpenChange={setCompareOpen}>
        <DialogContent className="dialog comparison-dialog">
          <DialogHeader>
            <DialogTitle>A side-by-side look</DialogTitle>
            <DialogDescription>Compare the things that matter for your goal.</DialogDescription>
          </DialogHeader>
          <div className="comparison-grid">
            {query.value
              ?.filter((m) => compared.includes(m.guide.id))
              .map((m) => (
                <div className="comparison-card" key={m.guide.id}>
                  <Avatar name={m.guide.name} color={m.guide.color} />
                  <h3>{m.guide.name}</h3>
                  <Pill good>{m.score}% match</Pill>
                  <p className="small muted">
                    {m.guide.rate === 0 ? 'Free' : `Rs ${m.guide.rate}`} · {m.guide.rating} ★
                  </p>
                  <p className="small muted">{m.guide.languages.join(', ')}</p>
                  <Breakdown match={m} />
                  <p className="small">{m.reason}</p>
                </div>
              ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
function PlusIcon() {
  return <Radio size={15} />
}

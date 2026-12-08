import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { QRCodeSVG } from 'qrcode.react'
import {
  Award,
  BadgeCheck,
  Check,
  ArrowRight,
  Star,
  Printer,
  ExternalLink,
  NotebookPen,
  TrendingUp,
} from 'lucide-react'
import { useReducedMotion } from 'motion/react'
import { api } from '@/api'
import type { Certificate, Session } from '@/api'
import { useApp, useQuery } from '@/store'
import { Confetti } from '@/components/ui/confetti'
import {
  ArrowLink,
  Button,
  Empty,
  ErrorState,
  Field,
  FormatDate,
  Loading,
  PageTitle,
  Panel,
  Pill,
} from '@/components/shared'
function CertificateCard({ certificate }: { certificate: Certificate }) {
  const url = `${window.location.origin}/verify/${certificate.id}`
  return (
    <div className="certificate" id="certificate">
      <div className="row between">
        <span className="certificate-brand">
          Seva<span>Setu</span>
        </span>
        <Award size={34} />
      </div>
      <p className="eyebrow">A STEP FORWARD, RECOGNIZED</p>
      <h2>
        Certificate of
        <br />
        <span className="serif-word">participation.</span>
      </h2>
      <p className="small">Presented to</p>
      <h3>{certificate.recipient}</h3>
      <p>
        For taking the next step in <strong>{certificate.subject}</strong>
        <br />
        with {certificate.guide}.
      </p>
      <div className="certificate-bottom">
        <div>
          <strong>Every conversation counts.</strong>
          <p className="small">
            <FormatDate value={certificate.issuedAt} />
          </p>
          <small>{certificate.id}</small>
          <p className="small">Demonstration certificate · Mock verification</p>
        </div>
        <Link to={`/verify/${certificate.id}`} aria-label="Verify this certificate">
          <QRCodeSVG
            value={url}
            size={90}
            bgColor="#f8f6ff"
            fgColor="#211630"
            title="Certificate verification QR code"
          />
        </Link>
      </div>
    </div>
  )
}
export function LearningResults() {
  const { data } = useApp()
  const sessions = (data?.sessions ?? [])
    .filter((s) => s.status === 'completed' && !s.orgId)
    .sort((a, b) => (b.endedAt ?? 0) - (a.endedAt ?? 0))
  return (
    <>
      <PageTitle
        eyebrow="LOOK HOW FAR YOU’VE COME"
        title="Your learning journal."
        description="Good conversations leave a trail. Here’s yours."
        action={<ArrowLink to="/learn/start">Keep learning</ArrowLink>}
      />
      {sessions.length ? (
        <>
          <div className="grid three metrics">
            <Panel>
              <p className="small muted">Conversations completed</p>
              <strong className="metric-value">{sessions.length}</strong>
            </Panel>
            <Panel>
              <p className="small muted">Certificates earned</p>
              <strong className="metric-value">
                {sessions.filter((s) => s.certificateId).length}
              </strong>
            </Panel>
            <Panel>
              <p className="small muted">Latest progress</p>
              <strong className="metric-value">{sessions[0].progress}%</strong>
            </Panel>
          </div>
          <Panel>
            <h2>One step at a time</h2>
            <div className="progress-history">
              {sessions
                .slice()
                .reverse()
                .map((s) => (
                  <div key={s.id}>
                    <div className="row between">
                      <strong>{s.goal}</strong>
                      <span>{s.progress}%</span>
                    </div>
                    <progress value={s.progress} max="100" aria-label={`${s.goal} progress`} />
                    <p className="small muted">
                      <FormatDate value={s.endedAt ?? s.createdAt} />
                    </p>
                  </div>
                ))}
            </div>
          </Panel>
          <div className="grid two">
            {sessions.map((s) => (
              <Panel key={s.id}>
                <div className="row between">
                  <Pill good>
                    <Check size={13} />
                    Complete
                  </Pill>
                  <FormatDate value={s.endedAt ?? s.createdAt} />
                </div>
                <h2>{s.goal}</h2>
                <p className="muted">{s.summary}</p>
                <div className="row between">
                  <p className="small muted">
                    With {data?.guides.find((g) => g.id === s.guideId)?.name}
                  </p>
                  <Button asChild variant="outline">
                    <Link to={`/results/${s.id}`}>
                      Open results
                      <ArrowRight size={15} />
                    </Link>
                  </Button>
                </div>
              </Panel>
            ))}
          </div>
        </>
      ) : (
        <Empty
          title="Your first chapter is waiting."
          text="Complete a session to see your summary, next steps, progress and certificate here."
          action={<ArrowLink to="/learn/start">Find a guide</ArrowLink>}
        />
      )}
    </>
  )
}
export function SessionResults() {
  const { sessionId = '' } = useParams()
  const { data } = useApp()
  const query = useQuery(() => api.session(sessionId), [sessionId, data?.account?.id])
  const reduced = useReducedMotion()
  useEffect(() => {
    if (query.value?.status === 'completed') return
    const timer = setInterval(query.reload, 4000)
    return () => clearInterval(timer)
  }, [query.value?.status])
  if (query.loading && !query.value) return <Loading />
  if (query.error || !query.value)
    return <ErrorState message={query.error || 'Session not found.'} retry={query.reload} />
  const s = query.value
  if (s.status !== 'completed')
    return (
      <>
        <PageTitle
          eyebrow="A CONVERSATION WORTH KEEPING"
          title="Your next steps are taking shape."
        />
        <Panel>
          <Empty
            title="Waiting for the session summary."
            text="Your guide will share what you covered and what comes next. This page checks for updates automatically."
            action={<ArrowLink to={`/session/${s.id}`}>Return to room</ArrowLink>}
          />
        </Panel>
      </>
    )
  return (
    <>
      <PageTitle
        eyebrow="A LITTLE FURTHER THAN BEFORE"
        title="That’s progress."
        description={`${s.goal} · ${s.learnerName} · ${new Date(s.endedAt ?? s.createdAt).toLocaleDateString('en-IN')}`}
        action={
          <Pill good>
            <BadgeCheck size={14} />
            Session complete
          </Pill>
        }
      />
      {!reduced && (
        <Confetti
          className="confetti"
          options={{
            particleCount: 80,
            spread: 75,
            colors: ['#b426ff', '#fc034d', '#ffffff'],
            disableForReducedMotion: true,
          }}
        />
      )}
      <div className="results-layout">
        <div>
          <Panel>
            <div className="row">
              <NotebookPen className="accent" />
              <h2>A conversation, captured.</h2>
            </div>
            <p className="muted summary-text">{s.summary}</p>
            <div className="grid two">
              <div>
                <h3>What you covered</h3>
                <ul className="outcome-list">
                  {s.covered.map((t) => (
                    <li key={t}>
                      <Check size={15} />
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3>What comes next</h3>
                <ol className="next-steps">
                  {s.nextSteps.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ol>
              </div>
            </div>
            {s.notes && (
              <div className="saved-notes">
                <h3>Your shared notes</h3>
                <p className="muted preserve-lines">{s.notes}</p>
              </div>
            )}
          </Panel>
          <Panel>
            <div className="row between">
              <div className="row">
                <TrendingUp className="accent" />
                <h3>Your learning progress</h3>
              </div>
              <strong className="accent">{s.progress}%</strong>
            </div>
            <progress value={s.progress} max="100" aria-label="Session learning progress" />
            <p className="small muted">
              Progress is set by your guide at the end of each conversation.
            </p>
          </Panel>
          {data?.account?.role === 'learner' && <Rating session={s} />}
          <ArrowLink
            to={
              data?.account?.role === 'org'
                ? '/org/dashboard'
                : data?.account?.role === 'guide'
                  ? '/guide/dashboard'
                  : '/learn/start'
            }
            secondary
          >
            {data?.account?.role === 'learner' ? 'Keep the momentum' : 'Back to my workspace'}
          </ArrowLink>
        </div>
        <div>
          {s.certificateId ? (
            <CertificateResult id={s.certificateId} />
          ) : (
            <Panel>
              <Award />
              <h3>Group participation certificates</h3>
              <p className="muted">
                Certificates are issued to attendees. Find each learner’s verification link on your
                organization dashboard.
              </p>
              <ArrowLink to="/org/dashboard">Open dashboard</ArrowLink>
            </Panel>
          )}
        </div>
      </div>
    </>
  )
}
function CertificateResult({ id }: { id: string }) {
  const query = useQuery(() => api.certificate(id), [id])
  if (query.loading) return <Loading label="Preparing your certificate…" />
  if (query.error || !query.value) return <ErrorState message={query.error} />
  return (
    <>
      <CertificateCard certificate={query.value} />
      <div className="certificate-actions row">
        <Button variant="outline" onClick={() => window.print()}>
          <Printer size={15} />
          Print certificate
        </Button>
        <Button asChild variant="ghost">
          <Link to={`/verify/${id}`}>
            Verify
            <ExternalLink size={15} />
          </Link>
        </Button>
      </div>
    </>
  )
}
function Rating({ session }: { session: Session }) {
  const { act, busy } = useApp()
  const [rating, setRating] = useState(session.rating ?? 0)
  const [review, setReview] = useState(session.review ?? '')
  const [sent, setSent] = useState(Boolean(session.rating))
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const result = await act(
      () => api.rateSession(session.id, { rating, review }),
      'Your feedback is shared. Thank you.',
    )
    if (result) setSent(true)
  }
  return (
    <Panel>
      <h3>{sent ? 'A little thanks goes a long way.' : 'How did your guide do?'}</h3>
      <p className="small muted">
        {sent
          ? 'Your feedback helps the next learner find their person.'
          : 'A thoughtful rating helps the whole community.'}
      </p>
      <form className="form-stack" onSubmit={submit}>
        <fieldset className="rating-stars">
          <legend className="sr-only">Rate your guide from one to five stars</legend>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              disabled={sent}
              aria-label={`${n} star${n > 1 ? 's' : ''}`}
              aria-pressed={rating === n}
              onClick={() => setRating(n)}
            >
              <Star
                size={29}
                fill={n <= rating ? 'currentColor' : 'none'}
                className={n <= rating ? 'star' : 'muted'}
              />
            </button>
          ))}
        </fieldset>
        {!sent && (
          <>
            <Field label="A few words (optional)">
              <textarea
                value={review}
                rows={2}
                onChange={(e) => setReview(e.target.value)}
                placeholder="What helped you most?"
              />
            </Field>
            <Button type="submit" disabled={busy || !rating}>
              Share feedback
            </Button>
          </>
        )}
      </form>
    </Panel>
  )
}
export function VerifyCertificate() {
  const { id = '' } = useParams()
  const query = useQuery(() => api.certificate(id), [id])
  return (
    <div className="container verify-page">
      <PageTitle
        eyebrow="PROGRESS WITH PROOF"
        title={query.error ? 'Let’s check that link.' : 'A step forward. Verified.'}
        description="Public certificate verification · SevaSetu browser demo"
      />
      {query.loading ? (
        <Loading />
      ) : query.error || !query.value ? (
        <>
          <ErrorState message={query.error || 'Certificate not found.'} />
          <ArrowLink to="/">Back to SevaSetu</ArrowLink>
        </>
      ) : (
        <>
          <Panel className="verification-banner">
            <BadgeCheck size={31} className="accent" />
            <div>
              <h3>Valid demo certificate</h3>
              <p className="muted small">
                This certificate matches a completed session in this browser’s saved demo data. It
                is a demonstration, not an accredited qualification.
              </p>
            </div>
          </Panel>
          <CertificateCard certificate={query.value} />
          <div className="row wrap certificate-actions">
            <ArrowLink to="/">Explore SevaSetu</ArrowLink>
            <Button variant="outline" onClick={() => window.print()}>
              <Printer size={15} />
              Print certificate
            </Button>
          </div>
        </>
      )}
    </div>
  )
}

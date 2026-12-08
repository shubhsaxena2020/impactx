import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  PhoneOff,
  NotebookPen,
  Save,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react'
import { api } from '@/api'
import { useApp, useQuery } from '@/store'
import {
  Avatar,
  Button,
  Empty,
  ErrorState,
  Field,
  Loading,
  PageTitle,
  Panel,
  Pill,
} from '@/components/shared'
export function SessionRoom() {
  const { id = '' } = useParams()
  const { data, act, busy } = useApp()
  const query = useQuery(() => api.session(id), [id])
  const [muted, setMuted] = useState(false)
  const [camera, setCamera] = useState(true)
  const [ending, setEnding] = useState(false)
  const [notes, setNotes] = useState('')
  const [started, setStarted] = useState<number | null>(null)
  const [tick, setTick] = useState(Date.now())
  const [summary, setSummary] = useState('')
  const [covered, setCovered] = useState('')
  const [nextSteps, setNextSteps] = useState('')
  const [progress, setProgress] = useState(60)
  const navigate = useNavigate()
  const s = query.value
  const isGuide = data?.account?.guideId === s?.guideId
  useEffect(() => {
    if (s) {
      setNotes(s.notes)
      setStarted(s.startedAt ?? null)
    }
  }, [s?.id])
  useEffect(() => {
    if (!started) return
    const timer = setInterval(() => setTick(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [started])
  const start = async () => {
    const result = await act(() => api.startSession(id))
    if (result) {
      setStarted(result.startedAt ?? Date.now())
      query.reload()
    }
  }
  const finish = async (e: FormEvent) => {
    e.preventDefault()
    const result = await act(
      () =>
        api.endSession(id, {
          summary,
          covered: covered
            .split('\n')
            .map((t) => t.trim())
            .filter(Boolean),
          nextSteps: nextSteps
            .split('\n')
            .map((t) => t.trim())
            .filter(Boolean),
          progress,
        }),
      'Session complete. A little more potential, unlocked.',
    )
    if (result) navigate(`/results/${id}`)
  }
  if (query.loading) return <Loading label="Opening your learning room…" />
  if (query.error || !s)
    return <ErrorState message={query.error || 'Session not found.'} retry={query.reload} />
  if (s.status === 'completed')
    return (
      <Empty
        title="A good conversation, complete."
        text="Your session summary and outcomes are ready."
        action={
          <Button asChild>
            <Link to={`/results/${id}`}>
              View results
              <ArrowRight size={16} />
            </Link>
          </Button>
        }
      />
    )
  if (['pending', 'declined'].includes(s.status))
    return (
      <Empty
        title={s.status === 'pending' ? 'Waiting for your guide.' : 'This request was declined.'}
        text="An accepted request is needed to open a learning room."
        action={
          <Button asChild>
            <Link to={data?.account?.role === 'guide' ? '/guide/dashboard' : '/learn/match'}>
              Back to requests
            </Link>
          </Button>
        }
      />
    )
  const guide = data?.guides.find((g) => g.id === s.guideId)
  const elapsed = started ? Math.max(0, Math.floor((tick - started) / 1000)) : 0
  const clock = `${Math.floor(elapsed / 60)
    .toString()
    .padStart(2, '0')}:${(elapsed % 60).toString().padStart(2, '0')}`
  return (
    <>
      <PageTitle
        eyebrow="ROOM FOR A BREAKTHROUGH"
        title={ending ? 'Leave a little direction.' : s.goal}
        description={
          ending
            ? 'A summary turns a good conversation into a clear next step.'
            : 'A shared space to ask, practice, and move forward.'
        }
        action={
          <Pill good>
            <ShieldCheck size={13} />
            Demo learning room
          </Pill>
        }
      />
      {ending ? (
        <Panel className="onboarding-panel">
          <form onSubmit={finish} className="form-stack">
            <Field label="Session summary">
              <textarea
                required
                rows={4}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="What did you work on? What went well?"
              />
            </Field>
            <Field label="What you covered (one topic per line)">
              <textarea
                required
                rows={3}
                value={covered}
                onChange={(e) => setCovered(e.target.value)}
              />
            </Field>
            <Field label="Next steps (one per line)">
              <textarea
                required
                rows={3}
                value={nextSteps}
                onChange={(e) => setNextSteps(e.target.value)}
              />
            </Field>
            <Field label={`Learning progress: ${progress}%`}>
              <input
                type="range"
                min="0"
                max="100"
                value={progress}
                onChange={(e) => setProgress(Number(e.target.value))}
              />
            </Field>
            <div className="form-actions">
              <Button type="button" variant="outline" onClick={() => setEnding(false)}>
                Back to room
              </Button>
              <Button disabled={busy} type="submit">
                Finish & share results
                <ArrowRight size={16} />
              </Button>
            </div>
          </form>
        </Panel>
      ) : (
        <div className="room-layout">
          <div>
            <div className="video-grid">
              <div className="video-tile">
                <Avatar name={guide?.name ?? 'Guide'} color={guide?.color} large />
                <Pill>{guide?.name} · Guide</Pill>
                <span className="tile-corner">
                  <MicOff size={15} />
                </span>
                <small className="small muted">Placeholder video</small>
              </div>
              <div className="video-tile self-tile">
                <Avatar name={s.learnerName} color={3} large />
                <Pill>
                  {s.learnerName}
                  {!isGuide ? ' · You' : ''}
                </Pill>
                <span className="tile-corner">
                  {muted ? <MicOff size={15} /> : <Mic size={15} />}
                </span>
                <small className="small muted">{camera ? 'Placeholder video' : 'Camera off'}</small>
              </div>
            </div>
            <div className="room-controls">
              <span className="room-timer" role="timer" aria-label="Session duration">
                {clock}
              </span>
              <div className="row">
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
                  aria-pressed={muted}
                  onClick={() => setMuted(!muted)}
                >
                  {muted ? <MicOff /> : <Mic />}
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={camera ? 'Turn camera off' : 'Turn camera on'}
                  aria-pressed={!camera}
                  onClick={() => setCamera(!camera)}
                >
                  {camera ? <Video /> : <VideoOff />}
                </Button>
                {!started ? (
                  <Button disabled={busy} onClick={() => void start()}>
                    Start session
                  </Button>
                ) : (
                  <Button
                    variant="destructive"
                    onClick={() => (isGuide ? setEnding(true) : navigate(`/results/${id}`))}
                  >
                    <PhoneOff size={16} />
                    {isGuide ? 'End session' : 'Leave room'}
                  </Button>
                )}
              </div>
              <Pill>{started ? 'In session' : 'Ready when you are'}</Pill>
            </div>
            <div className="inline-note small muted">
              <ShieldCheck size={18} />
              <p>
                Demo room: controls change their local state. No microphone, camera or real video
                connection is opened.
              </p>
            </div>
            {!isGuide && (
              <p className="small muted">
                Your guide shares the summary when the session ends.{' '}
                {data?.account?.role === 'org' && (
                  <Button
                    variant="link"
                    disabled={busy}
                    onClick={async () => {
                      const result = await act(() => api.enterGuideDemo(s.guideId))
                      if (result) query.reload()
                    }}
                  >
                    Open guide’s demo account
                  </Button>
                )}
              </p>
            )}
          </div>
          <Panel className="notes-panel">
            <div className="row">
              <NotebookPen size={20} />
              <h3>Shared notes</h3>
            </div>
            <p className="small muted">Ideas, useful links, and the things worth remembering.</p>
            <textarea
              aria-label="Shared session notes"
              rows={14}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="A useful thought starts here…"
            />
            <Button
              variant="outline"
              disabled={busy}
              onClick={() =>
                void act(() => api.saveNotes(id, notes), 'Notes saved for both participants.')
              }
            >
              <Save size={15} />
              Save shared notes
            </Button>
            <p className="small muted">
              Saved notes persist when either participant reopens the room.
            </p>
          </Panel>
        </div>
      )}
    </>
  )
}

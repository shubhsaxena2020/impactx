import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { QRCodeSVG } from 'qrcode.react'
import { toast } from 'sonner'
import { AgentPane } from '../components/agent-pane'
import { ArrowLink, Button, Field, PageTitle, Pill } from '../components/shared'
import { useCommunity } from './store'
import { activeOrgId } from '../app-shell/ext'
import { useAgentContext, Decisions } from './organisation'
import { useVolunteer } from './volunteer'
import { checkIn, confirmImpact, serviceCsv } from './actions'
import { impactSummary } from '../api/agent-tools'
import type { ImpactSummary } from '../api/agent-schema'
export function ProjectDashboard() {
  const { id } = useParams()
  const { state, update } = useCommunity()
  const p = state.projects.find((p) => p.id === id && p.organisationId === activeOrgId(state))
  const context = useAgentContext(p)
  const [notes, setNotes] = useState(p?.impact?.notes ?? '')
  const [impact, setImpact] = useState<ImpactSummary | undefined>(() =>
    p?.impact ? impactSummary({ ...context, notes: p.impact.notes }) : undefined,
  )
  const [confirm, setConfirm] = useState(false)
  if (!p) return <PageTitle title="Project not found" />
  const rows = state.assignments.filter((a) => a.projectId === id)
  const current = impactSummary({ ...context, notes })
  return (
    <>
      <PageTitle
        eyebrow="ORGANISATION · SHIFT OPERATIONS"
        title={p.title}
        description={`${p.district} · ${p.status} · ${current.hours} attendance-derived hours`}
        action={<ArrowLink to={`/org/team/${p.id}`}>Build team</ArrowLink>}
      />
      <section className="panel">
        <h2>Staffing by role and shift</h2>
        {p.shifts.map((shift) => (
          <div key={shift.id}>
            <h3>
              {shift.date} · {shift.start}–{shift.end} IST
            </h3>
            {p.roles.map((r) => (
              <p key={r.id}>
                {r.name}:{' '}
                {
                  rows.filter(
                    (a) => a.shiftId === shift.id && a.roleId === r.id && a.status === 'accepted',
                  ).length
                }
                /{r.count} accepted
              </p>
            ))}
          </div>
        ))}
      </section>
      <section className="panel">
        <h2>Attendance check-in</h2>
        <p className="small muted">
          Demo mode: organiser marks a full scheduled shift after confirming attendance at the
          public venue. Dates are simulated for recording.
        </p>
        <div className="qr-row">
          <QRCodeSVG
            value={`${location.origin}/check-in/${p.id}`}
            size={112}
            bgColor="#fff"
            fgColor="#111"
            marginSize={2}
            title="Project shift check-in QR"
          />
          <p>
            Volunteer QR check-in:{' '}
            <Link className="text-link" to={`/check-in/${p.id}`}>
              Open check-in page ↗
            </Link>
          </p>
        </div>
        {rows
          .filter((a) => a.status === 'accepted')
          .map((a) => (
            <div className="assignment-row" key={a.id}>
              <div>
                <strong>{state.volunteers.find((v) => v.id === a.volunteerId)?.name}</strong>
                <p className="small muted">
                  {p.roles.find((r) => r.id === a.roleId)?.name} ·{' '}
                  {p.shifts.find((t) => t.id === a.shiftId)?.date}
                </p>
              </div>
              <Button
                disabled={a.checkedIn || p.status === 'completed'}
                onClick={() => {
                  try {
                    update((s) => checkIn(s, a.id))
                    setImpact(undefined)
                    setConfirm(false)
                    toast.success('Attendance marked for scheduled shift')
                  } catch (e) {
                    toast.error((e as Error).message)
                  }
                }}
              >
                {a.checkedIn ? `${a.attendedHours} hours attended` : 'Mark present'}
              </Button>
            </div>
          ))}
        {!rows.some((a) => a.status === 'accepted') && (
          <p className="muted">
            Confirm an application or wait for a volunteer to accept an invite before check-in.
          </p>
        )}
      </section>
      <section className="panel">
        <Field label="Organiser notes (people reached, what went well, next time)">
          <textarea
            placeholder="Example: 40 women reached. Digital safety practice went well. Next time: more Awadhi speakers."
            maxLength={4000}
            rows={3}
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value)
              setImpact(undefined)
              setConfirm(false)
            }}
          />
        </Field>
        <p className="muted">
          Next: ask the assistant below to summarise the impact. Once the summary appears, you can
          confirm the hours and issue certificates.
        </p>
      </section>
      <AgentPane
        agent="impact"
        context={{ ...context, notes }}
        greeting="I will calculate service hours from accepted check-ins, and use your notes for the impact summary. I cannot invent attendance or hours."
        example="Summarise this project's impact from the attendance and organiser notes."
        onResult={(r) => {
          setImpact(r.data.impact)
          setConfirm(false)
        }}
      />
      {impact && (
        <section className="panel">
          <h2>Impact summary · AI draft, you confirm</h2>
          <div className="grid three stats-strip">
            <div>
              <strong>{impact.peopleReached}</strong>
              <p>people reached · organiser-reported</p>
            </div>
            <div>
              <strong>{impact.volunteers}</strong>
              <p>volunteers attended</p>
            </div>
            <div>
              <strong>{impact.hours}</strong>
              <p>service hours · attendance-derived</p>
            </div>
          </div>
          <p>{impact.notes}</p>
          <p className="muted">Next time: {impact.nextTime}</p>
          <Decisions
            items={
              impact.hours
                ? [
                    'Review attendance before finalising. This closes the project and issues certificates for recorded service only.',
                  ]
                : ['No confirmed attendance yet. Record check-in first.']
            }
          />
          <label className="row small">
            <input
              type="checkbox"
              checked={confirm}
              onChange={(e) => setConfirm(e.target.checked)}
            />{' '}
            I confirm this attendance and the service hours.
          </label>
          <Button
            disabled={
              !confirm ||
              !impact.hours ||
              p.status === 'completed' ||
              impact.hours !== current.hours
            }
            onClick={() => {
              try {
                update((s) => confirmImpact(s, p.id, impact))
                toast.success('Service hours confirmed and certificates issued')
              } catch (e) {
                toast.error((e as Error).message)
              }
            }}
          >
            {p.status === 'completed'
              ? 'Hours already confirmed'
              : 'Confirm hours and issue certificates'}
          </Button>
        </section>
      )}
      <section className="panel">
        <h2>Service certificates</h2>
        {state.certificates
          .filter((c) => c.projectId === p.id)
          .map((c) => (
            <p key={c.id}>
              <Link className="text-link" to={`/verify/${c.id}`}>
                {state.volunteers.find((v) => v.id === c.volunteerId)?.name} · {c.hours} hours ·
                Verify ↗
              </Link>
            </p>
          ))}
        <Button
          variant="outline"
          disabled={!state.certificates.some((c) => c.projectId === p.id)}
          onClick={() => {
            const url = URL.createObjectURL(
              new Blob([serviceCsv(state, p.id)], { type: 'text/csv;charset=utf-8' }),
            )
            const a = document.createElement('a')
            a.href = url
            a.download = 'sevasetu-service-impact.csv'
            a.click()
            setTimeout(() => URL.revokeObjectURL(url), 1000)
          }}
        >
          Export service CSV
        </Button>
      </section>
    </>
  )
}
export function ShiftCheckIn() {
  const { id } = useParams()
  const { state, update } = useCommunity()
  const v = useVolunteer()
  const p = state.projects.find((p) => p.id === id)
  const rows = state.assignments.filter(
    (a) => a.projectId === id && a.volunteerId === v.id && a.status === 'accepted',
  )
  if (!p) return <PageTitle title="Project not found" />
  return (
    <>
      <PageTitle
        eyebrow="VOLUNTEER · QR CHECK-IN"
        title="Show up. Make it count."
        description={`${p?.title ?? 'Project not found'} · Demo QR check-in; no camera permission needed.`}
      />
      <section className="panel">
        <h2>Your confirmed shifts</h2>
        {rows.map((a) => (
          <div className="assignment-row" key={a.id}>
            <p>
              {p?.shifts.find((s) => s.id === a.shiftId)?.date} ·{' '}
              {p?.roles.find((r) => r.id === a.roleId)?.name}
            </p>
            <Button
              disabled={a.checkedIn || p?.status === 'completed'}
              onClick={() => {
                try {
                  update((s) => checkIn(s, a.id, v.id))
                  toast.success(
                    'Demo site QR check-in recorded. Organisation confirms hours after the project.',
                  )
                } catch (e) {
                  toast.error((e as Error).message)
                }
              }}
            >
              {a.checkedIn ? 'Checked in' : 'Simulate scanning site QR'}
            </Button>
          </div>
        ))}
        {!rows.length && (
          <p>
            Only volunteers with an accepted assignment can check in. Ask the organisation to
            confirm your application.
          </p>
        )}
      </section>
      <ArrowLink to="/volunteer/dashboard">My service record</ArrowLink>
    </>
  )
}
export function VerifyCertificate() {
  const { id } = useParams()
  const { state } = useCommunity()
  const c = state.certificates.find((c) => c.id === id)
  if (!c)
    return (
      <>
        <PageTitle
          title="Certificate not found"
          description="This ID is not in this browser's demo service register."
        />
        <ArrowLink to="/projects">Explore community projects</ArrowLink>
      </>
    )
  const v = state.volunteers.find((v) => v.id === c.volunteerId),
    p = state.projects.find((p) => p.id === c.projectId),
    o = state.organisations.find((o) => o.id === c.organisationId)
  return (
    <>
      <PageTitle
        eyebrow="PUBLIC SERVICE REGISTER"
        title="Certificate verified"
        description="A public service record from the local demo register. No private identity documents are displayed."
      />
      <article id="certificate" className="panel service-certificate">
        <Pill good>✓ Verified service record · demo</Pill>
        <p className="eyebrow">SEVASETU · BRIDGE OF SERVICE</p>
        <h2>CERTIFICATE OF SERVICE</h2>
        <p>This certifies that</p>
        <h3>{v?.name}</h3>
        <p>
          contributed <strong>{c.hours} confirmed service hours</strong> to
        </p>
        <h3>{p?.title}</h3>
        <p>with {o?.name}</p>
        <p className="small muted">
          {p?.district} · Issued {c.issuedAt} · Certificate {c.id}
        </p>
        <QRCodeSVG
          value={`${location.origin}/verify/${c.id}`}
          size={120}
          marginSize={2}
          title="Verify certificate QR"
        />
        <p className="small">Hours confirmed by the organisation from attendance.</p>
      </article>
      <p className="small muted">
        Browser demo: verification uses local storage on this device. Production requires a shared
        signed certificate register.
      </p>
      <Button variant="outline" onClick={() => window.print()}>
        Print certificate
      </Button>
    </>
  )
}

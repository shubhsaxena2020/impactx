import { Check, ShieldCheck } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { freshState, projects, volunteers } from '../community/seed'
import { runExample } from './demo'

const draft = runExample('project').data.projectDraft!.project
const match = runExample('match').data.matches![0]
const matchedProject = projects.find((project) => project.id === match.projectId)!
const certificate = freshState().certificates[0]

/** Small excerpts of the same seed records and deterministic outputs as the working screens. */
export default function StepPreview({ role, step }: { role: number; step: number }) {
  if (step === 3)
    return (
      <div className="ix-mini-certificate">
        <span className="ix-label">CERTIFICATE OF SERVICE</span>
        <strong>{volunteers.find((v) => v.id === certificate.volunteerId)!.name}</strong>
        <span>{certificate.hours} confirmed hours</span>
        <small>
          <Check size={12} /> {certificate.id}
        </small>
      </div>
    )
  if ((role === 0 && step === 2) || (role === 1 && step === 2))
    return (
      <div className="ix-mini-qr">
        <QRCodeSVG
          value={`${location.origin}/check-in/project-3`}
          size={70}
          marginSize={1}
          title="Demo shift check-in QR"
        />
        <div>
          <strong>Shift check-in</strong>
          <span>{projects[2].district}</span>
          <small>Scan → organiser reviews</small>
        </div>
      </div>
    )
  if (role === 1 && step === 1)
    return (
      <div className="ix-mini-match">
        <span className="ix-label">ELIGIBLE DEMO MATCH</span>
        <strong>{matchedProject.title}</strong>
        <div>
          <span style={{ width: `${match.score}%` }} />
        </div>
        <small>{match.score}/100 · tool score</small>
      </div>
    )
  if (role === 0 && step === 1)
    return (
      <div className="ix-mini-roles">
        <span className="ix-label">DRAFT ROLE REQUIREMENTS</span>
        {draft.roles.slice(0, 2).map((r) => (
          <div key={r.id}>
            <Check size={14} />
            <span>{r.name}</span>
            <b>×{r.count}</b>
          </div>
        ))}
        <small>Review gaps before inviting.</small>
      </div>
    )
  if (role === 2 && step === 1)
    return (
      <div className="ix-mini-safety">
        <ShieldCheck size={24} />
        <strong>Online or a public help desk</strong>
        <span>No cash · no home visits · no OTPs</span>
        <small>You confirm the setting.</small>
      </div>
    )
  if (role === 2 && step === 2)
    return (
      <div className="ix-mini-roles">
        <span className="ix-label">HUMAN CONFIRMATION</span>
        <div>
          <Check size={14} />
          <span>Review suggested volunteer</span>
        </div>
        <div>
          <Check size={14} />
          <span>Agree a public place and time</span>
        </div>
        <small>Volunteer accepts the task.</small>
      </div>
    )
  if (role === 1)
    return (
      <div className="ix-mini-profile">
        <span className="ix-label">DEMO VOLUNTEER PROFILE</span>
        <strong>{volunteers[0].name}</strong>
        <span>
          {volunteers[0].district} · {volunteers[0].languages.join(' / ')}
        </span>
        <small>{volunteers[0].skills.slice(0, 2).join(' + ')}</small>
      </div>
    )
  return (
    <div className="ix-mini-chat">
      <span className="ix-label">{role === 0 ? 'PROJECT AGENT' : 'HELP AGENT'}</span>
      <p>
        {role === 0
          ? 'A two-day digital literacy camp in Barabanki.'
          : 'Help my mother apply for her pension online.'}
      </p>
      <small>
        {role === 0
          ? `${draft.roles.length} draft roles · ${draft.shifts.length} shifts`
          : 'A small task, ready for your review.'}
      </small>
    </div>
  )
}

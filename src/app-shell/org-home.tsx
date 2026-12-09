import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { motion } from 'motion/react'
import { CalendarCheck, Check, ChevronDown, Plus, Sparkles, UserPlus, Users } from 'lucide-react'
import { toast } from 'sonner'
import { useCommunity } from '../community/store'
import { buildTeam } from '../community/engine'
import { confirmApplication, declineApplication, inviteVolunteer } from '../community/actions'
import type { Project } from '../community/types'
import { activeOrgId, firstName, niceDate, ORG_ADMIN, scoreFor } from './ext'
import { Banner, Card, CountUp, EmptyNote, Initials, ProgressBar } from './ui'

export function useOrgData() {
  const { state } = useCommunity()
  const orgId = activeOrgId(state)
  const org = state.organisations.find((o) => o.id === orgId)!
  const projects = state.projects.filter((p) => p.organisationId === orgId)
  const ids = new Set(projects.map((p) => p.id))
  const assignments = state.assignments.filter((a) => ids.has(a.projectId))
  return { state, org, projects, assignments }
}

export function PostingCard({ p }: { p: Project }) {
  const { assignments } = useOrgData()
  const rows = assignments.filter((a) => a.projectId === p.id)
  const needed = p.roles.reduce((n, r) => n + r.count, 0) * p.shifts.length
  const filled = rows.filter((a) => a.status === 'accepted').length
  const applicants = rows.filter((a) => a.status === 'applied').length
  const invited = rows.filter((a) => a.status === 'invited').length
  const next = p.shifts[0]
  return (
    <motion.article
      className="sv-posting"
      whileHover={{ y: -3 }}
      transition={{ duration: 0.18 }}
      aria-label={p.title}
    >
      <div className="sv-posting-top">
        <span className="sv-status" data-status={p.status}>
          {p.status}
        </span>
        <span className="sv-muted sv-small">
          {p.district} · {p.mode === 'online' ? 'Online' : 'On-site'}
        </span>
      </div>
      <h3>{p.title}</h3>
      <dl className="sv-posting-facts">
        <div>
          <dt>Applicants</dt>
          <dd>{applicants}</dd>
        </div>
        <div>
          <dt>Invited</dt>
          <dd>{invited}</dd>
        </div>
        <div>
          <dt>Roles filled</dt>
          <dd>
            {filled} of {needed}
          </dd>
        </div>
      </dl>
      <ProgressBar
        percent={needed ? Math.round((filled / needed) * 100) : 0}
        label={`${p.title} roles filled`}
      />
      <p className="sv-job-next">
        <CalendarCheck size={16} aria-hidden="true" /> Next shift {niceDate(next.date)},{' '}
        {next.start} to {next.end}
      </p>
      <div className="sv-posting-links">
        <Link className="sv-btn-outline" to={`/org/team/${p.id}`}>
          Review applicants
        </Link>
        <Link className="sv-link" to={`/org/project/${p.id}`}>
          Attendance and impact
        </Link>
      </div>
    </motion.article>
  )
}

function Applicants({ projects }: { projects: Project[] }) {
  const { state, update } = useCommunity()
  const [selected, setSelected] = useState(
    () =>
      projects.find((p) =>
        state.assignments.some((a) => a.projectId === p.id && a.status === 'applied'),
      )?.id ?? projects[0]?.id,
  )
  const p = projects.find((x) => x.id === selected) ?? projects[0]
  const rows = state.assignments.filter((a) => a.projectId === p?.id)
  const applied = rows.filter((a) => a.status === 'applied')
  const others = rows.filter((a) => a.status === 'invited' || a.status === 'accepted')
  const declined = rows.filter((a) => a.status === 'declined')
  const suggestions = useMemo(
    () =>
      p && ['recruiting', 'staffed', 'in progress'].includes(p.status)
        ? buildTeam(p, state.volunteers, state.assignments, state.projects)
            .picks.filter(
              (pick) =>
                !state.assignments.some(
                  (a) =>
                    a.projectId === p.id &&
                    a.volunteerId === pick.volunteerId &&
                    a.status === 'applied',
                ),
            )
            .slice(0, 4)
        : [],
    [p, state.volunteers, state.assignments, state.projects],
  )
  if (!p) return null

  function run(fn: () => void, ok: string) {
    try {
      fn()
      toast.success(ok)
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  return (
    <Card
      title="Applicants"
      action={
        <label className="sv-select">
          <span className="sv-sr">Choose a project</span>
          <select value={p.id} onChange={(e) => setSelected(e.target.value)}>
            {projects.map((x) => (
              <option key={x.id} value={x.id}>
                {x.title}
              </option>
            ))}
          </select>
          <ChevronDown size={18} aria-hidden="true" />
        </label>
      }
    >
      <h3 className="sv-sub">Waiting for your reply ({applied.length})</h3>
      {applied.length ? (
        <ul className="sv-people">
          {applied.map((a) => {
            const v = state.volunteers.find((x) => x.id === a.volunteerId)!
            const m = scoreFor(v, p, a.roleId)
            return (
              <li key={a.id}>
                <Initials name={v.name} />
                <div className="sv-person">
                  <strong>{v.name}</strong>
                  <span className="sv-muted">
                    {p.roles.find((r) => r.id === a.roleId)?.name} ·{' '}
                    {p.shifts.find((s) => s.id === a.shiftId)?.date} · {v.district}
                  </span>
                </div>
                {m && <span className="sv-match-badge">{m.score}% match</span>}
                <button
                  className="sv-btn"
                  aria-label={`Accept ${v.name}`}
                  onClick={() =>
                    run(() => update((s) => confirmApplication(s, a.id)), 'Volunteer confirmed')
                  }
                >
                  <Check size={18} aria-hidden="true" /> Accept
                </button>
                <button
                  className="sv-btn-outline"
                  aria-label={`Decline ${v.name}`}
                  onClick={() =>
                    run(() => update((s) => declineApplication(s, a.id)), 'Application declined')
                  }
                >
                  Decline
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="sv-muted">No applications to review for this project yet.</p>
      )}

      {(
        [
          ['Invited and confirmed', others],
          ['Declined', declined],
        ] as const
      ).map(([heading, list]) =>
        list.length ? (
          <section key={heading} aria-label={heading}>
            <h3 className="sv-sub">{heading}</h3>
            <ul className="sv-people sv-people-quiet">
              {list.map((a) => {
                const v = state.volunteers.find((x) => x.id === a.volunteerId)!
                return (
                  <li key={a.id}>
                    <Initials name={v.name} size={36} />
                    <div className="sv-person">
                      <strong>{v.name}</strong>
                      <span className="sv-muted">
                        {p.roles.find((r) => r.id === a.roleId)?.name} ·{' '}
                        {p.shifts.find((s) => s.id === a.shiftId)?.date}
                      </span>
                    </div>
                    <span className="sv-status" data-status={a.status}>
                      {a.status}
                    </span>
                  </li>
                )
              })}
            </ul>
          </section>
        ) : null,
      )}

      {suggestions.length > 0 && (
        <>
          <h3 className="sv-sub">
            <Sparkles size={18} aria-hidden="true" /> Suggested volunteers
          </h3>
          <ul className="sv-people">
            {suggestions.map((pick) => {
              const v = state.volunteers.find((x) => x.id === pick.volunteerId)!
              const m = scoreFor(v, p, pick.roleId)
              return (
                <li key={pick.volunteerId + pick.shiftId}>
                  <Initials name={v.name} />
                  <div className="sv-person">
                    <strong>{v.name}</strong>
                    <span className="sv-muted">
                      {p.roles.find((r) => r.id === pick.roleId)?.name} ·{' '}
                      {p.shifts.find((s) => s.id === pick.shiftId)?.date} ·{' '}
                      {v.confirmedHours ? `${v.confirmedHours} verified hours` : 'new volunteer'}
                    </span>
                  </div>
                  {m && <span className="sv-match-badge">{m.score}% match</span>}
                  <button
                    className="sv-btn-outline"
                    aria-label={`Invite ${v.name}`}
                    onClick={() =>
                      run(
                        () =>
                          update((s) => inviteVolunteer(s, p.id, v.id, pick.roleId, pick.shiftId)),
                        `Invitation sent to ${firstName(v.name)}`,
                      )
                    }
                  >
                    <UserPlus size={18} aria-hidden="true" /> Invite
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </Card>
  )
}

const RESOURCES = [
  {
    title: 'Write a post volunteers answer',
    body: 'Say what people will do, where, and for how long. Name one contact and list the skills you really need. Short posts with clear shifts fill fastest.',
  },
  {
    title: 'Keep every shift safe',
    body: 'Meet at a public venue with an organisation lead present. Mark a project youth-safe only when a guardian-consented under-18 can join it.',
  },
  {
    title: 'How verified hours work',
    body: 'Check volunteers in at the shift. Once you confirm attendance, hours are added to their record and a certificate anyone can verify is issued.',
  },
]

export function OrgHome() {
  const { state, org, projects, assignments } = useOrgData()
  const [gone, setGone] = useState<string[]>([])
  const toReview = assignments.filter((a) => a.status === 'applied').length
  const active = projects.filter((p) => ['recruiting', 'staffed', 'in progress'].includes(p.status))
  const team = [
    ...new Set(assignments.filter((a) => a.status === 'accepted').map((a) => a.volunteerId)),
  ]
  const hours = state.certificates
    .filter((c) => c.organisationId === activeOrgId(state))
    .reduce((n, c) => n + c.hours, 0)
  const showBanner = toReview > 0 && !gone.includes('review')
  return (
    <div className="sv-orghome">
      <header className="sv-org-head">
        <div>
          <p className="sv-eyebrow">{org.name}</p>
          <h1>Namaste, {firstName(org.contactName || ORG_ADMIN)}</h1>
          <p className="sv-muted">Here is how your community projects are doing.</p>
        </div>
        <Link className="sv-btn sv-btn-lg" to="/org/post">
          <Plus size={22} aria-hidden="true" /> Post a project
        </Link>
      </header>

      {showBanner && (
        <Banner tone="good" onDismiss={() => setGone([...gone, 'review'])}>
          {toReview} volunteer {toReview === 1 ? 'application is' : 'applications are'} waiting for
          your reply.
        </Banner>
      )}

      <dl className="sv-stat-row">
        {[
          ['Active postings', active.length],
          ['To review', toReview],
          ['Volunteers confirmed', team.length],
          ['Service hours given', hours],
        ].map(([label, n]) => (
          <div className="sv-stat" key={label}>
            <dt>{label}</dt>
            <dd>
              <CountUp value={n as number} />
            </dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="postings-h" className="sv-section">
        <div className="sv-box-head">
          <h2 id="postings-h">Your postings</h2>
          <Link className="sv-link" to="/org/projects">
            View all projects
          </Link>
        </div>
        {projects.length ? (
          <div className="sv-posting-grid">
            {projects.slice(0, 4).map((p) => (
              <PostingCard key={p.id} p={p} />
            ))}
          </div>
        ) : (
          <EmptyNote
            title="You have no postings yet"
            text="Describe your idea and Saathi will draft roles and shifts for you to review."
            to="/org/post"
            cta="Post a project"
          />
        )}
      </section>

      <div className="sv-org-cols">
        <Applicants projects={projects} />
        <div className="sv-stack">
          <Card
            title={
              <>
                <Users size={22} aria-hidden="true" /> Your team
              </>
            }
            action={
              <Link className="sv-link" to="/org/team">
                View team
              </Link>
            }
          >
            {team.length ? (
              <ul className="sv-avatars">
                {team.slice(0, 8).map((id) => {
                  const v = state.volunteers.find((x) => x.id === id)!
                  return (
                    <li key={id}>
                      <Initials name={v.name} size={48} />
                      <span>{firstName(v.name)}</span>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="sv-muted">
                Confirmed volunteers appear here. Accept an applicant or send an invite to start.
              </p>
            )}
          </Card>
          <Card title="Help and resources">
            <div className="sv-faq">
              {RESOURCES.map((r) => (
                <details key={r.title}>
                  <summary>{r.title}</summary>
                  <p>{r.body}</p>
                </details>
              ))}
            </div>
            <Link className="sv-btn-outline" to="/saathi">
              <Sparkles size={18} aria-hidden="true" /> Ask Saathi
            </Link>
          </Card>
        </div>
      </div>
    </div>
  )
}

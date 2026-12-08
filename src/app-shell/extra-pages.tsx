import { useState } from 'react'
import { Link } from 'react-router'
import { Award, CalendarCheck, HandHeart } from 'lucide-react'
import { PageTitle, Pill } from '../components/shared'
import { useCommunity } from '../community/store'
import { useVolunteer } from '../community/volunteer'
import { PostingCard, useOrgData } from './org-home'
import { firstName, niceDate, shiftOf } from './ext'
import { Card, EmptyNote, Initials, Tabs } from './ui'

export function Commitments() {
  const { state } = useCommunity()
  const v = useVolunteer()
  const mine = state.assignments.filter((a) => a.volunteerId === v.id && a.status !== 'declined')
  const sorted = [...mine].sort((a, b) =>
    (shiftOf(state, a.projectId, a.shiftId)?.date ?? '').localeCompare(
      shiftOf(state, b.projectId, b.shiftId)?.date ?? '',
    ),
  )
  const confirmed = sorted.filter((a) => a.status === 'accepted')
  const waiting = sorted.filter((a) => a.status !== 'accepted')
  const row = (a: (typeof mine)[number]) => {
    const p = state.projects.find((x) => x.id === a.projectId)!
    const s = shiftOf(state, a.projectId, a.shiftId)
    return (
      <li key={a.id} className="sv-commit">
        <span className="sv-date-tile" aria-hidden="true">
          <b>{s ? new Date(s.date + 'T12:00:00Z').getUTCDate() : ''}</b>
          {s && new Date(s.date + 'T12:00:00Z').toLocaleDateString('en-IN', { month: 'short' })}
        </span>
        <div className="sv-person">
          <strong>
            <Link to={`/projects/${p.id}`}>{p.title}</Link>
          </strong>
          <span className="sv-muted">
            {s && `${niceDate(s.date)}, ${s.start} to ${s.end}`} ·{' '}
            {p.roles.find((r) => r.id === a.roleId)?.name} · {p.locality}, {p.district}
          </span>
        </div>
        {a.status === 'accepted' ? (
          <Link className="sv-btn-outline" to={`/check-in/${p.id}`}>
            {a.checkedIn ? 'Checked in' : 'Open check-in'}
          </Link>
        ) : (
          <span className="sv-status" data-status={a.status}>
            {a.status === 'applied' ? 'waiting for organisation' : 'invited, reply on Home'}
          </span>
        )}
      </li>
    )
  }
  return (
    <>
      <PageTitle
        title="My commitments"
        description="Shifts you are confirmed for, and applications still waiting for an answer."
      />
      <Card title="Confirmed shifts">
        {confirmed.length ? (
          <ul className="sv-commits">{confirmed.map(row)}</ul>
        ) : (
          <EmptyNote
            title="No confirmed shifts yet"
            text="Once an organisation confirms you, your shifts and check-in link appear here."
            to="/projects"
            cta="Find a project"
          />
        )}
      </Card>
      {waiting.length > 0 && (
        <Card title="Waiting for an answer">
          <ul className="sv-commits">{waiting.map(row)}</ul>
        </Card>
      )}
    </>
  )
}

export function Certificates() {
  const { state } = useCommunity()
  const v = useVolunteer()
  const certs = state.certificates.filter((c) => c.volunteerId === v.id)
  return (
    <>
      <PageTitle
        title="My certificates"
        description={`${v.confirmedHours} confirmed service hours. Anyone can check a certificate by its ID.`}
      />
      {certs.length ? (
        <div className="sv-cert-grid">
          {certs.map((c) => {
            const p = state.projects.find((x) => x.id === c.projectId)
            const o = state.organisations.find((x) => x.id === c.organisationId)
            return (
              <article className="sv-cert" key={c.id}>
                <Award size={30} aria-hidden="true" />
                <h2>{p?.title}</h2>
                <p className="sv-muted">
                  {o?.name} · issued {c.issuedAt}
                </p>
                <p className="sv-cert-hours">{c.hours} confirmed hours</p>
                <Link className="sv-btn-outline" to={`/verify/${c.id}`}>
                  View and verify
                </Link>
              </article>
            )
          })}
        </div>
      ) : (
        <Card>
          <EmptyNote
            title="Your first certificate is one shift away"
            text="Certificates appear after you attend and the organisation confirms your hours."
            to="/volunteer/commitments"
            cta="See my commitments"
          />
        </Card>
      )}
    </>
  )
}

export function OrgProjects() {
  const { projects } = useOrgData()
  const [filter, setFilter] = useState<'all' | 'open' | 'done'>('all')
  const shown = projects.filter(
    (p) =>
      filter === 'all' || (filter === 'done' ? p.status === 'completed' : p.status !== 'completed'),
  )
  return (
    <>
      <PageTitle
        title="Your projects"
        description="Every project your organisation has posted, with staffing at a glance."
        action={
          <Link className="sv-btn" to="/org/post">
            Post a project
          </Link>
        }
      />
      <Tabs
        idPrefix="orgp"
        label="Project status"
        value={filter}
        onChange={setFilter}
        tabs={[
          { id: 'all', label: 'All' },
          { id: 'open', label: 'Open' },
          { id: 'done', label: 'Completed' },
        ]}
      />
      <div className="sv-posting-grid" role="tabpanel" id="orgp-panel">
        {shown.map((p) => (
          <PostingCard key={p.id} p={p} />
        ))}
      </div>
      {!shown.length && (
        <EmptyNote title="No projects here" text="Change the filter or post a new project." />
      )}
    </>
  )
}

export function OrgTeamIndex() {
  const { state, projects, assignments } = useOrgData()
  const people = assignments.filter((a) => ['accepted', 'invited'].includes(a.status))
  return (
    <>
      <PageTitle
        title="Your team"
        description="Volunteers confirmed or invited across your projects. Open a project to build or adjust its team."
      />
      <Card title="People">
        {people.length ? (
          <ul className="sv-people">
            {people.map((a) => {
              const v = state.volunteers.find((x) => x.id === a.volunteerId)!
              const p = projects.find((x) => x.id === a.projectId)!
              return (
                <li key={a.id}>
                  <Initials name={v.name} />
                  <div className="sv-person">
                    <strong>{v.name}</strong>
                    <span className="sv-muted">
                      {p.roles.find((r) => r.id === a.roleId)?.name} · {p.title} ·{' '}
                      {shiftOf(state, p.id, a.shiftId)?.date}
                    </span>
                  </div>
                  <span className="sv-status" data-status={a.status}>
                    {a.status}
                  </span>
                </li>
              )
            })}
          </ul>
        ) : (
          <EmptyNote
            title="No team yet"
            text="Invite suggested volunteers or accept applications from a project below."
          />
        )}
      </Card>
      <Card title="Build a team for a project">
        <ul className="sv-commits">
          {projects.map((p) => (
            <li key={p.id} className="sv-commit">
              <div className="sv-person">
                <strong>{p.title}</strong>
                <span className="sv-muted">
                  {p.district} · {p.status}
                </span>
              </div>
              <Link className="sv-btn-outline" to={`/org/team/${p.id}`}>
                Open team
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </>
  )
}

export function CommunityHome() {
  const { state } = useCommunity()
  return (
    <>
      <PageTitle
        title={`Namaste, ${firstName('Meena Devi')}`}
        description="Ask for a small, safe favour close to home. Verified young volunteers can help."
        action={
          <Link className="sv-btn sv-btn-lg" to="/help">
            <HandHeart size={22} aria-hidden="true" /> Ask for help
          </Link>
        }
      />
      <div className="sv-org-cols">
        <Card title="Your requests">
          {state.help.length ? (
            <ul className="sv-commits">
              {state.help.map((h) => (
                <li key={h.id} className="sv-commit">
                  <div className="sv-person">
                    <strong>{h.what}</strong>
                    <span className="sv-muted">
                      {h.district} · {h.when} · {h.mode}
                    </span>
                  </div>
                  <Pill good>{h.status}</Pill>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyNote
              title="No requests yet"
              text="Tell Saathi what you need, like help with a pension form. You confirm before anything is sent."
              to="/help"
              cta="Ask for help"
            />
          )}
        </Card>
        <Card
          title={
            <>
              <CalendarCheck size={22} aria-hidden="true" /> How help stays safe
            </>
          }
        >
          <ul className="sv-checks sv-checks-plain">
            <li>Help happens online or at a public place.</li>
            <li>Volunteers are verified adults.</li>
            <li>No money, passwords, OTPs or home visits.</li>
            <li>You confirm every request before it is sent.</li>
          </ul>
        </Card>
      </div>
    </>
  )
}

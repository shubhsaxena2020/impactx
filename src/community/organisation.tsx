import { activeOrgId } from '../app-shell/ext'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { AgentPane } from '../components/agent-pane'
import { ArrowLink, Button, Field, PageTitle, Pill } from '../components/shared'
import type { AgentContext, AgentResponse } from '../api/agent-schema'
import type { ProjectDraft, TeamDraft } from './engine'
import { eligible } from './engine'
import { confirmApplication, declineApplication } from './actions'
import { useCommunity } from './store'
import { volunteerIndex } from './active'
import type { Project } from './types'
import { CAUSES } from './seed'
import { UP_DISTRICTS } from '../onboarding/data'
export function useAgentContext(project?: Project): AgentContext {
  const { state } = useCommunity()
  const safe = (v: (typeof state.volunteers)[number]) => ({ ...v, maskedId: 'masked' as const })
  return {
    projects: state.projects,
    volunteers: state.volunteers.map(safe),
    assignments: state.assignments,
    profile: safe(state.volunteers[volunteerIndex(state)]),
    project,
  }
}
export function Decisions({ items }: { items: string[] }) {
  return (
    <section className="panel review-decisions">
      <h3>Needs your decision</h3>
      {items.length ? (
        <ul>
          {items.map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </ul>
      ) : (
        <p>All required checks passed. Review the draft before confirming.</p>
      )}
    </section>
  )
}
export function OrgPost() {
  const { update } = useCommunity()
  const context = useAgentContext()
  const [draft, setDraft] = useState<ProjectDraft>()
  const [confirm, setConfirm] = useState(false)
  const navigate = useNavigate()
  const p = draft?.project
  const knownDistrict = !!p && UP_DISTRICTS.includes(p.district)
  function edit(fn: (p: Project) => void) {
    setDraft((d) => {
      if (!d) return d
      const next = structuredClone(d)
      fn(next.project)
      return next
    })
    setConfirm(false)
  }
  return (
    <>
      <PageTitle
        eyebrow="ORGANISATION · PROJECT AGENT"
        title="Post a community project"
        description="Describe your idea. Review roles, shifts and safety before publishing."
      />
      <AgentPane
        agent="project"
        context={{ ...context, draft: draft?.project }}
        greeting="Tell me what you want to do, where and when. I will draft the roles and shifts, and mark anything you need to decide."
        example="We want a 2-day digital literacy camp for 40 women of an SHG in Barabanki on 2027-01-10. Hindi, need 3 volunteers who know UPI and one first-aider."
        onResult={(r) => {
          if (r.data.projectDraft) {
            setDraft(r.data.projectDraft)
            setConfirm(false)
          }
        }}
      />
      {p && (
        <section className="panel agent-result">
          <div className="row between wrap">
            <h2>AI draft, you confirm</h2>
            <Pill>Not published</Pill>
          </div>
          <div className="draft-confidence">
            {Object.entries(draft.confidence).map(([k, v]) => (
              <span key={k}>
                {k}: {v}
              </span>
            ))}
          </div>
          <div className="grid two">
            <Field label="Project cause">
              <select
                value={p.cause}
                onChange={(e) =>
                  edit((p) => {
                    p.cause = e.target.value as Project['cause']
                  })
                }
              >
                {CAUSES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Project mode">
              <select
                value={p.mode}
                onChange={(e) =>
                  edit((p) => {
                    p.mode = e.target.value as Project['mode']
                  })
                }
              >
                <option value="on-site">On-site</option>
                <option value="online">Online</option>
              </select>
            </Field>
            <Field label="Project title">
              <input
                value={p.title}
                maxLength={200}
                onChange={(e) =>
                  edit((p) => {
                    p.title = e.target.value
                  })
                }
              />
            </Field>
            <Field
              label="District"
              hint={knownDistrict ? undefined : 'Pick a UP district so nearby volunteers can find it.'}
            >
              <select
                value={p.district}
                aria-invalid={!knownDistrict}
                onChange={(e) =>
                  edit((p) => {
                    p.district = e.target.value
                  })
                }
              >
                {!knownDistrict && (
                  <option value={p.district}>{p.district || 'Choose a district'}</option>
                )}
                {UP_DISTRICTS.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </Field>
            <Field label="Public venue / locality">
              <input
                value={p.locality}
                onChange={(e) =>
                  edit((p) => {
                    p.locality = e.target.value
                  })
                }
              />
            </Field>
            <Field label="First shift date">
              <input
                type="date"
                value={p.shifts[0].date}
                onChange={(e) =>
                  edit((p) => {
                    const date = e.target.value
                    if (!date) return
                    p.shifts = p.shifts.map((s, i) => {
                      const d = new Date(date + 'T12:00:00Z')
                      d.setUTCDate(d.getUTCDate() + i)
                      return { ...s, date: d.toISOString().slice(0, 10) }
                    })
                  })
                }
              />
            </Field>
          </div>
          <h3>Roles per shift</h3>
          {p.roles.map((r, i) => (
            <div className="panel" key={r.id}>
              <div className="grid two">
                <Field label={`Role ${i + 1}`}>
                  <input
                    value={r.name}
                    onChange={(e) =>
                      edit((p) => {
                        p.roles[i].name = e.target.value
                      })
                    }
                  />
                </Field>
                <Field label={`Places for ${r.name}`}>
                  <input
                    type="number"
                    min="1"
                    max="30"
                    value={r.count}
                    onChange={(e) =>
                      edit((p) => {
                        p.roles[i].count = Math.max(1, Math.min(30, Number(e.target.value)))
                      })
                    }
                  />
                </Field>
                <Field label={`Skills for ${r.name}`}>
                  <input
                    value={r.skills.join(', ')}
                    onChange={(e) =>
                      edit((p) => {
                        p.roles[i].skills = e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean)
                      })
                    }
                  />
                </Field>
                <Field label={`Languages for ${r.name}`}>
                  <input
                    value={r.languages.join(', ')}
                    onChange={(e) =>
                      edit((p) => {
                        p.roles[i].languages = e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean)
                      })
                    }
                  />
                </Field>
              </div>
              <label className="row small">
                <input
                  type="checkbox"
                  checked={r.womenOnly}
                  onChange={(e) =>
                    edit((p) => {
                      p.roles[i].womenOnly = e.target.checked
                    })
                  }
                />{' '}
                Organiser marks this role women-only
              </label>
            </div>
          ))}
          <h3>Shifts · IST</h3>
          {p.shifts.map((s, i) => (
            <div className="row wrap" key={s.id}>
              <Pill>{s.date}</Pill>
              <Field label={`Shift ${i + 1} start`}>
                <input
                  type="time"
                  value={s.start}
                  onChange={(e) =>
                    edit((p) => {
                      p.shifts[i].start = e.target.value
                    })
                  }
                />
              </Field>
              <Field label={`Shift ${i + 1} end`}>
                <input
                  type="time"
                  value={s.end}
                  onChange={(e) =>
                    edit((p) => {
                      p.shifts[i].end = e.target.value
                    })
                  }
                />
              </Field>
            </div>
          ))}
          <label className="row small">
            <input
              type="checkbox"
              checked={p.youthSafe}
              onChange={(e) =>
                edit((p) => {
                  p.youthSafe = e.target.checked
                })
              }
            />{' '}
            Youth-safe: supervised public venue, guardian consent required
          </label>
          <Decisions items={draft.decisions} />
          <label className="row small">
            <input
              type="checkbox"
              checked={confirm}
              onChange={(e) => setConfirm(e.target.checked)}
            />{' '}
            I reviewed the venue, roles, dates and safety decisions.
          </label>
          <Button
            disabled={
              !confirm ||
              !knownDistrict ||
              !p.title.trim() ||
              !p.locality.trim() ||
              p.shifts.some((s) => s.end <= s.start) ||
              p.roles.some((r) => !r.skills.length || !r.languages.length)
            }
            onClick={() => {
              const id = `project-${Date.now()}`
              update((s) => {
                const project = structuredClone(p)
                project.id = id
                project.status = 'recruiting'
                project.organisationId = activeOrgId(s)
                project.shifts.forEach((s) => {
                  s.hours =
                    (Number(s.end.slice(0, 2)) * 60 +
                      Number(s.end.slice(3)) -
                      Number(s.start.slice(0, 2)) * 60 -
                      Number(s.start.slice(3))) /
                    60
                })
                project.expectedHours = project.shifts.reduce((n, s) => n + s.hours, 0)
                s.projects.unshift(project)
              })
              setDraft(undefined)
              toast.success('Project published locally')
              navigate(`/org/team/${id}`)
            }}
          >
            Confirm and publish project
          </Button>
        </section>
      )}
    </>
  )
}
export function OrgTeam() {
  const { id } = useParams()
  const { state, update } = useCommunity()
  const p = state.projects.find((p) => p.id === id && p.organisationId === activeOrgId(state))
  const context = useAgentContext(p)
  const [team, setTeam] = useState<TeamDraft>()
  if (!p) return <PageTitle title="Project not found" />
  const assignments = state.assignments.filter((a) => a.projectId === p.id)
  return (
    <>
      <PageTitle
        eyebrow="ORGANISATION · TEAM AGENT"
        title={`Staff: ${p.title}`}
        description="Eligible people, balanced across roles and shifts. Invites are simulated; volunteers choose whether to accept."
      />
      <AgentPane
        key={id}
        agent="team"
        context={context}
        greeting="I will check skills, language, distance, availability and safety for every role and shift. Tell me how to balance your team."
        example="Build a balanced team for every shift, with experienced buddies for new volunteers. We need an Awadhi speaker."
        onResult={(r: AgentResponse) => setTeam(r.data.team)}
      />
      {team && (
        <>
          <h2>Team draft · review before inviting</h2>
          <div className="grid two">
            {team.picks.map((x) => (
              <article className="panel" key={x.volunteerId + x.shiftId}>
                <h3>{x.name}</h3>
                <p>
                  {p.roles.find((r) => r.id === x.roleId)?.name} ·{' '}
                  {p.shifts.find((s) => s.id === x.shiftId)?.date}
                </p>
                <p className="small muted">{x.reason}</p>
              </article>
            ))}
          </div>
          <Decisions items={team.gaps} />
          <Button
            disabled={!team.picks.length}
            onClick={() => {
              update((s) => {
                for (const pick of team.picks) {
                  const v = s.volunteers.find((v) => v.id === pick.volunteerId),
                    r = p.roles.find((r) => r.id === pick.roleId),
                    shift = p.shifts.find((x) => x.id === pick.shiftId)
                  if (!v || !r || !shift || !eligible(v, p, r, shift).ok) continue
                  const active = s.assignments.filter(
                    (a) =>
                      a.projectId === p.id &&
                      a.shiftId === shift.id &&
                      a.roleId === r.id &&
                      ['accepted', 'invited'].includes(a.status),
                  )
                  if (
                    active.length >= r.count ||
                    s.assignments.some(
                      (a) =>
                        a.projectId === p.id &&
                        a.volunteerId === v.id &&
                        a.shiftId === shift.id &&
                        a.status !== 'declined',
                    )
                  )
                    continue
                  s.assignments.push({
                    id: crypto.randomUUID(),
                    projectId: p.id,
                    volunteerId: v.id,
                    roleId: r.id,
                    shiftId: shift.id,
                    status: 'invited',
                  })
                  s.notices.push({
                    id: crypto.randomUUID(),
                    recipient: v.id,
                    text: `Invitation: ${p.title}, ${shift.date}`,
                    href: '/volunteer/dashboard',
                  })
                }
              })
              setTeam(undefined)
              toast.success('Simulated invitations sent')
            }}
          >
            Confirm team and send invites
          </Button>
        </>
      )}
      <section className="panel">
        <h2>Applications and invitations</h2>
        {assignments.length ? (
          assignments.map((a) => (
            <div className="assignment-row" key={a.id}>
              <div>
                <strong>{state.volunteers.find((v) => v.id === a.volunteerId)?.name}</strong>
                <p className="small muted">
                  {p.roles.find((r) => r.id === a.roleId)?.name} ·{' '}
                  {p.shifts.find((s) => s.id === a.shiftId)?.date} · {a.status}
                </p>
              </div>
              {a.status === 'applied' && (
                <Button
                  onClick={() => {
                    try {
                      update((s) => confirmApplication(s, a.id))
                      toast.success('Application confirmed')
                    } catch (e) {
                      toast.error((e as Error).message)
                    }
                  }}
                >
                  Confirm application
                </Button>
              )}
              {a.status === 'applied' && (
                <Button
                  variant="outline"
                  onClick={() => {
                    try {
                      update((s) => declineApplication(s, a.id))
                      toast.success('Application declined')
                    } catch (e) {
                      toast.error((e as Error).message)
                    }
                  }}
                >
                  Decline application
                </Button>
              )}
            </div>
          ))
        ) : (
          <p className="muted">No applications or invites yet. Build a team above.</p>
        )}
      </section>
      <ArrowLink to={`/org/project/${p.id}`}>Project dashboard</ArrowLink>
    </>
  )
}

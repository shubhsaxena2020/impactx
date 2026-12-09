import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Activity, Database, SlidersHorizontal, Sparkles, Star, StarOff } from 'lucide-react'
import { AgentPane } from '../components/agent-pane'
import { HarnessPane } from '../components/harness-pane'
import type { TurnMeta } from '../components/harness-pane'
import { CHAT_PREFIX } from '../components/chat-store'
import { PageTitle } from '../components/shared'
import type { AgentContext, AgentKind, AgentResponse } from '../api/agent-schema'
import type { ProjectMatch, TeamDraft } from '../community/engine'
import { useAgentContext } from '../community/organisation'
import { useCommunity } from '../community/store'
import { useVolunteer } from '../community/volunteer'
import { activeOrgId, firstName } from './ext'
import { Card } from './ui'

interface Usage {
  requests: number
  tools: number
  offline: number
  totalMs: number
  lastMs: number
  model: string
}
interface Controls {
  shareProfile: boolean
  shareAvailability: boolean
  includeOnline: boolean
  shareVolunteers: boolean
  shareProjects: boolean
}
interface Saved {
  usage: Usage
  controls: Controls
  shortlist: string[]
}
const EMPTY: Saved = {
  usage: { requests: 0, tools: 0, offline: 0, totalMs: 0, lastMs: 0, model: '' },
  controls: {
    shareProfile: true,
    shareAvailability: true,
    includeOnline: true,
    shareVolunteers: true,
    shareProjects: true,
  },
  shortlist: [],
}

/** Saathi's own page: the agents, what they can see, your controls, usage and the projects they found. */
export function SaathiPage() {
  const { state } = useCommunity()
  const v = useVolunteer()
  const org = state.account === 'org'
  const owner = `${state.account}:${state.activeOrgId ?? ''}:${state.activeVolunteerIndex ?? ''}`
  // Stored with the chats, so it is cleared on log out and demo reset.
  const storeKey = `${CHAT_PREFIX}saathi:${owner}`
  const [saved, setSaved] = useState<Saved>(() => {
    try {
      const raw = localStorage.getItem(storeKey)
      return raw ? { ...EMPTY, ...(JSON.parse(raw) as Saved) } : EMPTY
    } catch {
      return EMPTY
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(storeKey, JSON.stringify(saved))
    } catch {
      // Storage full: the page still works for this visit.
    }
  }, [storeKey, saved])

  const myProjects = state.projects.filter((p) => p.organisationId === activeOrgId(state))
  const tabs: { agent: AgentKind | 'saathi'; label: string; needsProject?: boolean }[] = org
    ? [
        { agent: 'saathi', label: 'Ask Saathi' },
        { agent: 'project', label: 'Draft a project' },
        { agent: 'team', label: 'Build a team', needsProject: true },
        { agent: 'impact', label: 'Impact report', needsProject: true },
      ]
    : [
        { agent: 'saathi', label: 'Ask Saathi' },
        { agent: 'match', label: 'Find projects' },
        { agent: 'onboarding', label: 'Update my profile' },
      ]
  const [tab, setTab] = useState(0)
  const current = tabs[Math.min(tab, tabs.length - 1)]
  const [projectId, setProjectId] = useState(myProjects[0]?.id ?? '')
  const project = current.needsProject ? myProjects.find((p) => p.id === projectId) : undefined

  const base = useAgentContext(project)
  const c = saved.controls
  const context: AgentContext = useMemo(() => {
    const projects = (base.projects ?? []).filter((p) => c.includeOnline || p.mode !== 'online')
    const profile =
      base.profile && c.shareProfile
        ? { ...base.profile, availability: c.shareAvailability ? base.profile.availability : [] }
        : undefined
    return org
      ? {
          ...base,
          projects: c.shareProjects ? base.projects : project ? [project] : [],
          volunteers: c.shareVolunteers ? base.volunteers : [],
          profile: undefined,
        }
      : { ...base, projects, profile }
  }, [base, c, org, project])

  const [matches, setMatches] = useState<ProjectMatch[]>([])
  const [team, setTeam] = useState<TeamDraft>()
  const [found, setFound] = useState<string[]>([])
  function onTurn(t: TurnMeta) {
    if (t.projectIds.length) setFound((f) => [...new Set([...t.projectIds, ...f])].slice(0, 8))
    setSaved((s) => ({
      ...s,
      usage: {
        requests: s.usage.requests + 1,
        tools: s.usage.tools + t.tools,
        offline: s.usage.offline + (t.offline ? 1 : 0),
        totalMs: s.usage.totalMs + t.ms,
        lastMs: t.ms,
        model: t.model ?? s.usage.model,
      },
    }))
  }
  function onResult(r: AgentResponse, meta: { ms: number; restored: boolean }) {
    if (r.data.matches) setMatches(r.data.matches)
    if (r.data.team) setTeam(r.data.team)
    if (meta.restored) return
    setSaved((s) => ({
      ...s,
      usage: {
        requests: s.usage.requests + 1,
        tools: s.usage.tools + r.steps.filter((x) => x.kind === 'tool').length,
        offline: s.usage.offline + (r.offline ? 1 : 0),
        totalMs: s.usage.totalMs + meta.ms,
        lastMs: meta.ms,
        model: r.model,
      },
    }))
  }
  const setControl = (k: keyof Controls, value: boolean) =>
    setSaved((s) => ({ ...s, controls: { ...s.controls, [k]: value } }))
  const toggleShortlist = (id: string) =>
    setSaved((s) => ({
      ...s,
      shortlist: s.shortlist.includes(id) ? s.shortlist.filter((x) => x !== id) : [...s.shortlist, id],
    }))

  const greeting: Record<AgentKind | 'saathi', string> = {
    saathi: '',
    match: `Hi ${firstName(v.name || 'there')}. Tell me your free days and what you enjoy, and I will find projects that fit.`,
    onboarding:
      'Tell me about yourself: district, age, languages, skills and free days. I will draft your profile for you to review.',
    project:
      'Tell me about a project you want to run: what, where and when. I will draft roles, shifts and safety checks.',
    team: project
      ? `I will build a balanced team for "${project.title}" from verified, eligible volunteers. Ask me to start.`
      : 'Pick one of your projects first.',
    impact: project
      ? `I will summarise confirmed attendance and hours for "${project.title}". Ask me to start.`
      : 'Pick one of your projects first.',
    help: '',
  }
  const example: Partial<Record<AgentKind | 'saathi', string>> = {
    match: 'I am free on Sunday mornings in Lucknow and can teach digital literacy in Hindi.',
    onboarding: 'I am 20, from Lucknow. I speak Hindi and English, I can teach and use Canva. Free on Sundays.',
    project: 'We want a one-day tree plantation in Lucknow next month. Hindi, 10 volunteers.',
    team: 'Build the best team for this project and tell me any gaps.',
    impact: 'Summarise the confirmed hours and attendance for this project.',
  }

  const avg = saved.usage.requests ? Math.round(saved.usage.totalMs / saved.usage.requests) : 0
  const shortlisted = saved.shortlist
    .map((id) => state.projects.find((p) => p.id === id))
    .filter((p) => p !== undefined)

  return (
    <div className="sv-saathi-page">
      <PageTitle
        eyebrow="SAATHI · YOUR AI AGENTS"
        title="Saathi"
        description="Agents work on your data here. You see every step, choose what they can use, and decide what happens."
      />

      <div className="sv-saathi-tabs" role="tablist" aria-label="Choose an agent">
        {tabs.map((t, i) => (
          <button
            key={t.agent}
            role="tab"
            aria-selected={i === tab}
            className="sv-saathi-tab"
            onClick={() => setTab(i)}
          >
            {t.label}
          </button>
        ))}
        {current.needsProject && (
          <label className="sv-saathi-project">
            <span>Project</span>
            <select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              {myProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {current.needsProject && !project ? (
        <Card>
          <p className="sv-muted">
            Post a project first, then come back to build its team or report its impact.{' '}
            <Link to="/org/post">Post a project</Link>
          </p>
        </Card>
      ) : current.agent === 'saathi' ? (
        <HarnessPane
          role={org ? 'org' : 'volunteer'}
          examples={
            org
              ? [
                  'Which of my projects still need volunteers?',
                  'Show the applicants waiting for my reply',
                  'Draft the best team for my first project and tell me the gaps',
                ]
              : [
                  'Find teaching projects in Lucknow',
                  'Which projects match me best, and why?',
                  'What have I applied to so far?',
                ]
          }
          onTurn={onTurn}
        />
      ) : (
        <AgentPane
          key={`${current.agent}:${project?.id ?? ''}`}
          agent={current.agent}
          context={context}
          greeting={greeting[current.agent]}
          example={example[current.agent]}
          onResult={onResult}
        />
      )}

      <div className="sv-saathi-grid">
        <Card
          title={
            <>
              <Database size={18} aria-hidden="true" /> What the agents can see
            </>
          }
        >
          <dl className="sv-saathi-facts">
            {org ? (
              <>
                <div>
                  <dt>Projects</dt>
                  <dd>{context.projects?.length ?? 0}</dd>
                </div>
                <div>
                  <dt>Volunteer pool</dt>
                  <dd>{context.volunteers?.length ?? 0} (IDs masked)</dd>
                </div>
                <div>
                  <dt>Selected project</dt>
                  <dd>{project?.title ?? 'None'}</dd>
                </div>
              </>
            ) : (
              <>
                <div>
                  <dt>Profile</dt>
                  <dd>
                    {context.profile
                      ? [context.profile.district, ...context.profile.skills].filter(Boolean).join(', ') ||
                        'Shared, still empty'
                      : 'Not shared'}
                  </dd>
                </div>
                <div>
                  <dt>Free dates</dt>
                  <dd>{context.profile?.availability.length ?? 0}</dd>
                </div>
                <div>
                  <dt>Projects to search</dt>
                  <dd>{context.projects?.length ?? 0}</dd>
                </div>
              </>
            )}
            <div>
              <dt>Never shared</dt>
              <dd>ID numbers, phone, email</dd>
            </div>
          </dl>
          {!org && (
            <Link className="sv-link" to="/volunteer/onboarding">
              Review my profile
            </Link>
          )}
        </Card>

        <Card
          title={
            <>
              <SlidersHorizontal size={18} aria-hidden="true" /> Controls
            </>
          }
        >
          <ul className="sv-saathi-controls">
            {(org
              ? ([
                  ['shareVolunteers', 'Share the volunteer pool', 'Needed to build teams.'],
                  ['shareProjects', 'Share all my projects', 'Off: only the selected project.'],
                ] as const)
              : ([
                  ['shareProfile', 'Use my profile', 'Skills, languages and district.'],
                  ['shareAvailability', 'Use my free dates', 'Off: dates are not considered.'],
                  ['includeOnline', 'Include online projects', 'Off: on-site projects only.'],
                ] as const)
            ).map(([k, label, hint]) => (
              <li key={k}>
                <label>
                  <input
                    type="checkbox"
                    role="switch"
                    checked={c[k]}
                    onChange={(e) => setControl(k, e.target.checked)}
                  />
                  <span>
                    <strong>{label}</strong>
                    <small>{hint}</small>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </Card>

        <Card
          title={
            <>
              <Activity size={18} aria-hidden="true" /> Usage on this device
            </>
          }
        >
          <dl className="sv-saathi-usage">
            <div>
              <dt>Requests</dt>
              <dd>{saved.usage.requests}</dd>
            </div>
            <div>
              <dt>Tool calls</dt>
              <dd>{saved.usage.tools}</dd>
            </div>
            <div>
              <dt>Avg response</dt>
              <dd>{avg ? `${(avg / 1000).toFixed(1)} s` : '–'}</dd>
            </div>
            <div>
              <dt>Offline fallbacks</dt>
              <dd>{saved.usage.offline}</dd>
            </div>
          </dl>
          <p className="sv-muted sv-saathi-model">
            {saved.usage.model ? `Last model: ${saved.usage.model}` : 'No requests yet.'}
          </p>
        </Card>
      </div>

      {!org && (
        <Card
          title={
            <>
              <Sparkles size={18} aria-hidden="true" /> Projects Saathi found
            </>
          }
        >
          {matches.length || found.length ? (
            <ul className="sv-saathi-matches">
              {found
                .filter((id) => !matches.some((m) => m.projectId === id))
                .map((id) => state.projects.find((p) => p.id === id))
                .filter((p) => p !== undefined)
                .map((p) => {
                  const on = saved.shortlist.includes(p.id)
                  return (
                    <li key={p.id}>
                      <div>
                        <Link to={`/projects/${p.id}`}>{p.title}</Link>
                        <p className="sv-muted">
                          {p.locality}, {p.district} · {p.cause} · {p.shifts[0]?.date}
                        </p>
                      </div>
                      <span className="sv-match-badge">from chat</span>
                      <button
                        className="sv-btn-outline"
                        aria-pressed={on}
                        aria-label={`${on ? 'Remove from' : 'Add to'} shortlist: ${p.title}`}
                        onClick={() => toggleShortlist(p.id)}
                      >
                        {on ? <StarOff size={16} /> : <Star size={16} />}
                        {on ? 'Shortlisted' : 'Shortlist'}
                      </button>
                    </li>
                  )
                })}
              {matches.slice(0, 6).map((m) => {
                const on = saved.shortlist.includes(m.projectId)
                return (
                  <li key={m.projectId + m.roleId}>
                    <div>
                      <Link to={`/projects/${m.projectId}`}>{m.projectTitle}</Link>
                      <p className="sv-muted">{m.reason}</p>
                    </div>
                    <span className="sv-match-badge">{m.score}% match</span>
                    <button
                      className="sv-btn-outline"
                      aria-pressed={on}
                      aria-label={`${on ? 'Remove from' : 'Add to'} shortlist: ${m.projectTitle}`}
                      onClick={() => toggleShortlist(m.projectId)}
                    >
                      {on ? <StarOff size={16} /> : <Star size={16} />}
                      {on ? 'Shortlisted' : 'Shortlist'}
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="sv-muted">Ask Saathi or the Find projects agent; the projects it names appear here.</p>
          )}
          <h3 className="sv-sub">My shortlist ({shortlisted.length})</h3>
          {shortlisted.length ? (
            <ul className="sv-saathi-shortlist">
              {shortlisted.map((p) => (
                <li key={p.id}>
                  <Link to={`/projects/${p.id}`}>{p.title}</Link>
                  <span className="sv-muted">
                    {p.district} · {p.shifts[0]?.date}
                  </span>
                  <button
                    className="sv-link"
                    aria-label={`Remove from shortlist: ${p.title}`}
                    onClick={() => toggleShortlist(p.id)}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="sv-muted">Shortlist a match to keep it here.</p>
          )}
        </Card>
      )}

      {org && team && project && (
        <Card
          title={
            <>
              <Sparkles size={18} aria-hidden="true" /> Team draft for {project.title}
            </>
          }
          action={
            <Link className="sv-btn" to={`/org/team/${project.id}`}>
              Review and invite
            </Link>
          }
        >
          <ul className="sv-saathi-matches">
            {team.picks.map((p) => (
              <li key={p.volunteerId + p.shiftId}>
                <div>
                  <strong>{p.name}</strong>
                  <p className="sv-muted">{p.reason}</p>
                </div>
              </li>
            ))}
          </ul>
          {team.gaps.length > 0 && <p className="sv-muted">Gaps: {team.gaps.join(' ')}</p>}
        </Card>
      )}
    </div>
  )
}

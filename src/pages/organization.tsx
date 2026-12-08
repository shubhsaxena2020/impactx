import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react'
import {
  ArrowRight,
  Plus,
  Pencil,
  Trash2,
  Users,
  Sparkles,
  WandSparkles,
  Download,
  CalendarPlus,
  Check,
  Award,
  Play,
  ArrowUpRight,
  Building2,
} from 'lucide-react'
import { api, LEVELS, SLOTS, SUBJECTS } from '@/api'
import type { Level, Member, Organization, Session } from '@/api'
import type { AgentData } from '@/api/agent-schema'
import { AgentPane } from '@/components/agent-pane'
import { useApp, useQuery } from '@/store'
import {
  ArrowLink,
  Avatar,
  Button,
  Empty,
  ErrorState,
  Field,
  FormatDate,
  Loading,
  MultiSelect,
  PageTitle,
  Panel,
  Pill,
} from '@/components/shared'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
const blankMember: Omit<Member, 'id'> = {
  name: '',
  email: '',
  level: 'Beginner',
  interests: 'Python',
  availability: ['Sat morning'],
}
export function OrgStart() {
  const { data, act, busy } = useApp()
  const o = data!.organization
  const [form, setForm] = useState({ name: o.name, type: o.type, city: o.city, goal: o.goal })
  const navigate = useNavigate()
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const saved = await act(() => api.saveOrganization(form), 'Organization updated.')
    if (saved) navigate('/org/people')
  }
  return (
    <>
      <PageTitle
        eyebrow="BIG AMBITIONS. SHARED."
        title="Bring your people forward."
        description="A college, a community, a team. Tell us who you are and where you want to go."
      />
      <div className="intake-layout">
        <Panel>
          <form className="form-stack" onSubmit={submit}>
            <Field label="Organization name">
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </Field>
            <div className="grid two">
              <Field label="Organization type">
                <select
                  value={form.type}
                  onChange={(e) =>
                    setForm({ ...form, type: e.target.value as Organization['type'] })
                  }
                >
                  <option value="college">College</option>
                  <option value="NGO">NGO</option>
                  <option value="company">Company</option>
                  <option value="other">Other</option>
                </select>
              </Field>
              <Field label="City">
                <input
                  required
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Your shared learning goal">
              <input
                required
                list="org-subjects"
                value={form.goal}
                onChange={(e) => setForm({ ...form, goal: e.target.value })}
              />
              <datalist id="org-subjects">
                {SUBJECTS.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </datalist>
            </Field>
            <Button type="submit" disabled={busy}>
              Meet your people
              <ArrowRight size={16} />
            </Button>
          </form>
        </Panel>
        <aside className="intake-aside">
          <Building2 size={38} className="accent" />
          <h2>
            Many people.
            <br />
            One shared direction.
          </h2>
          <p className="muted">
            Add your members, match guides, and create circles that balance experience and shared
            interests.
          </p>
          <div className="clean-list">
            <p>
              <Check size={16} />
              Every person belongs to one circle
            </p>
            <p>
              <Check size={16} />
              Every circle gets a suitable guide
            </p>
            <p>
              <Check size={16} />
              Every outcome stays visible
            </p>
          </div>
        </aside>
      </div>
    </>
  )
}
export function OrgPeople() {
  const { data, act, busy } = useApp()
  const members = data!.organization.members
  const [search, setSearch] = useState('')
  const [dialog, setDialog] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const [form, setForm] = useState({ ...blankMember })
  const [importOpen, setImportOpen] = useState(false)
  const [text, setText] = useState('')
  const [remove, setRemove] = useState<Member | null>(null)
  const filtered = members.filter((m) =>
    `${m.name} ${m.email} ${m.interests}`.toLowerCase().includes(search.toLowerCase()),
  )
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const saved = await act(
      () => (editing ? api.updateMember(editing, form) : api.saveMembers([form])),
      editing ? 'Member updated.' : 'Member added.',
    )
    if (saved) setDialog(false)
  }
  const edit = (m?: Member) => {
    setEditing(m?.id ?? null)
    setForm(
      m
        ? {
            name: m.name,
            email: m.email,
            level: m.level,
            interests: m.interests,
            availability: [...m.availability],
          }
        : { ...blankMember, availability: [...blankMember.availability] },
    )
    setDialog(true)
  }
  return (
    <>
      <PageTitle
        eyebrow="EVERY PERSON BRINGS SOMETHING"
        title="Meet your collective."
        description={`${data?.organization.name} · ${members.length} people, each with a different starting point.`}
        action={<ArrowLink to="/org/match">Find our guides</ArrowLink>}
      />
      <div className="people-toolbar">
        <div className="search-bar">
          <Users size={18} />
          <input
            aria-label="Search members"
            placeholder="Find a person or an interest…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="row">
          <Button variant="outline" onClick={() => setImportOpen(true)}>
            Paste a list
          </Button>
          <Button onClick={() => edit()}>
            <Plus size={16} />
            Add member
          </Button>
        </div>
      </div>
      {members.length ? (
        <Panel className="table-panel">
          <div className="table-scroll">
            <table>
              <caption className="sr-only">Organization members</caption>
              <thead>
                <tr>
                  <th scope="col">Person</th>
                  <th scope="col">Starting point</th>
                  <th scope="col">Interests</th>
                  <th scope="col">Availability</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((m, i) => (
                  <tr key={m.id}>
                    <td>
                      <div className="row">
                        <Avatar name={m.name} color={i % 6} />
                        <div>
                          <strong>{m.name}</strong>
                          <small className="muted">{m.email}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <Pill>{m.level}</Pill>
                    </td>
                    <td>{m.interests}</td>
                    <td>{m.availability.join(', ')}</td>
                    <td>
                      <div className="row">
                        <button
                          className="icon-button"
                          aria-label={`Edit ${m.name}`}
                          onClick={() => edit(m)}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          className="icon-button"
                          aria-label={`Remove ${m.name}`}
                          onClick={() => setRemove(m)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!filtered.length && (
            <Empty title="No one by that name." text="Try another name, email or interest." />
          )}
        </Panel>
      ) : (
        <Empty
          title="A collective starts with one person."
          text="Add members one by one, or paste a list to bring everyone along."
          action={<Button onClick={() => edit()}>Add your first member</Button>}
        />
      )}
      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent className="dialog">
          <DialogHeader>
            <DialogTitle>
              {editing ? 'A new starting point' : 'One more person, more possibility'}
            </DialogTitle>
            <DialogDescription>
              Help us understand this person’s experience and schedule.
            </DialogDescription>
          </DialogHeader>
          <form className="form-stack" onSubmit={submit}>
            <Field label="Full name">
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </Field>
            <Field label="Email">
              <input
                required
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </Field>
            <div className="grid two">
              <Field label="Level">
                <select
                  value={form.level}
                  onChange={(e) => setForm({ ...form, level: e.target.value as Level })}
                >
                  {LEVELS.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </Field>
              <Field label="Interests">
                <input
                  required
                  value={form.interests}
                  onChange={(e) => setForm({ ...form, interests: e.target.value })}
                />
              </Field>
            </div>
            <MultiSelect
              label="Availability (IST)"
              options={SLOTS}
              value={form.availability}
              onChange={(availability) => setForm({ ...form, availability })}
            />
            <Button type="submit" disabled={busy}>
              Save member
              <Check size={16} />
            </Button>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="dialog">
          <DialogHeader>
            <DialogTitle>Bring everyone along.</DialogTitle>
            <DialogDescription>
              Paste CSV or tab-separated rows with five columns. Separate available times with
              semicolons. Quote values containing commas.
            </DialogDescription>
          </DialogHeader>
          <p className="small muted preserve-lines">
            name, email, level, interests, availability
            <br />
            Ira Soni, ira@example.com, Beginner, Python, Sat morning;Sun morning
          </p>
          <Field label="Member list">
            <textarea
              rows={9}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste your rows here…"
            />
          </Field>
          <p className="small muted">
            Accepted levels: Beginner, Intermediate, Advanced. The whole list is checked before
            anyone is added.
          </p>
          <Button
            disabled={busy || !text.trim()}
            onClick={async () => {
              const result = await act(() => api.importMembers(text), 'Your people are added.')
              if (result) {
                setImportOpen(false)
                setText('')
              }
            }}
          >
            Import members
            <ArrowRight size={16} />
          </Button>
        </DialogContent>
      </Dialog>
      <Dialog
        open={Boolean(remove)}
        onOpenChange={(open) => {
          if (!open) setRemove(null)
        }}
      >
        <DialogContent className="dialog">
          <DialogHeader>
            <DialogTitle>Remove {remove?.name}?</DialogTitle>
            <DialogDescription>
              This removes the member from this organization and their current learning circle.
            </DialogDescription>
          </DialogHeader>
          <div className="row">
            <Button variant="outline" onClick={() => setRemove(null)}>
              Keep member
            </Button>
            <Button
              variant="destructive"
              disabled={busy}
              onClick={async () => {
                if (remove) {
                  const result = await act(() => api.removeMember(remove.id), 'Member removed.')
                  if (result) setRemove(null)
                }
              }}
            >
              Remove member
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
export function OrgGroups() {
  const { data, act, busy } = useApp()
  const o = data!.organization
  const [mode, setMode] = useState('size')
  const [size, setSize] = useState(5)
  const [count, setCount] = useState(6)
  const [draft, setDraft] = useState<AgentData | null>(null)
  const [reviewed, setReviewed] = useState(false)
  const reduced = useReducedMotion()
  const groups = draft?.groups ?? o.groups
  const members = draft?.members ?? o.members
  const create = async () => {
    setDraft(null)
    await act(
      () => api.createGroups(mode === 'size' ? Math.ceil(o.members.length / size) : count),
      'Your learning circles are ready.',
    )
  }
  return (
    <>
      <PageTitle
        eyebrow="THE RIGHT MIX MAKES A DIFFERENCE"
        title="Better in good company."
        description="Mix experience levels, connect shared interests, and give every person a place to grow."
        action={
          <ArrowLink to="/org/dashboard" secondary>
            View group results
          </ArrowLink>
        }
      />
      <AgentPane
        agent="group"
        context={{
          cohort: {
            goal: o.goal,
            members: o.members,
            selectedGuideIds: o.selectedGuideIds,
            count: mode === 'size' ? Math.max(1, Math.ceil(o.members.length / size)) : count,
          },
        }}
        greeting="Describe your cohort or paste member rows with names, emails, levels, interests and free times. I’ll find guides, draft balanced groups and flag decisions for you. Your current member list is available to me."
        placeholder="Make 6 balanced groups from our current Python cohort. Mix experience levels and flag any schedule conflicts."
        example="Make 6 balanced groups from our current cohort. Mix levels, use shared free time, and flag anything I need to decide."
        onResult={(result) => {
          if (result.data.groups?.length) {
            setDraft(result.data)
            setReviewed(false)
          }
        }}
      />
      {draft && (
        <Panel className="review-decisions">
          <Pill good>Draft groups · not created yet</Pill>
          <h2>Needs your decision</h2>
          <p className="small muted">
            Review the draft below. Move people using their menus. Confirming saves these groups and
            this {members.length}-person member list.
          </p>
          <ul>
            {(draft.issues?.length
              ? draft.issues
              : ['No schedule issues detected. Please check the proposed split.']
            ).map((issue, i) => (
              <li key={i}>{issue}</li>
            ))}
          </ul>
          {members
            .filter((m) => !m.availability.length)
            .map((member) => (
              <MultiSelect
                key={member.id}
                label={`Confirm free time for ${member.name}`}
                options={SLOTS}
                value={member.availability}
                onChange={(availability) =>
                  setDraft((d) => ({
                    ...d,
                    members: members.map((m) => (m.id === member.id ? { ...m, availability } : m)),
                  }))
                }
              />
            ))}
          <label className="row small">
            <input
              type="checkbox"
              checked={reviewed}
              onChange={(e) => setReviewed(e.target.checked)}
            />
            I reviewed the decisions, schedules and consent requirements.
          </label>
          <div className="agent-confirm">
            <Button
              disabled={busy || !reviewed || members.some((m) => !m.availability.length)}
              onClick={async () => {
                const saved = await act(
                  () => api.confirmGroupDraft({ members, groups }),
                  'Your reviewed learning circles are ready.',
                )
                if (saved) {
                  setDraft(null)
                  setReviewed(false)
                }
              }}
            >
              Confirm and create groups <Check size={16} />
            </Button>
            <Button variant="outline" onClick={() => setDraft(null)}>
              Discard draft
            </Button>
          </div>
        </Panel>
      )}
      <Panel className="group-controls">
        <div>
          <Pill good>
            <Sparkles size={13} />
            THE GROUP MAKER
          </Pill>
          <h3>
            {o.members.length} people. {o.selectedGuideIds.length} selected guides.
          </h3>
          <p className="small muted">
            Each person is placed once. Group sizes differ by at most one before manual changes.
          </p>
        </div>
        <div className="group-controls-input">
          <Field label="Build circles by">
            <select value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="size">People per group</option>
              <option value="count">Number of groups</option>
            </select>
          </Field>
          <Field label={mode === 'size' ? 'Target size' : 'Group count'}>
            <input
              type="number"
              min="1"
              max={o.members.length || 1}
              value={mode === 'size' ? size : count}
              onChange={(e) =>
                mode === 'size' ? setSize(Number(e.target.value)) : setCount(Number(e.target.value))
              }
            />
          </Field>
          <Button
            disabled={
              busy || !o.members.length || !o.selectedGuideIds.length || !(size > 0 && count > 0)
            }
            onClick={() => void create()}
          >
            <WandSparkles size={16} />
            {busy ? 'Finding the balance…' : groups.length ? 'Recreate groups' : 'Create groups'}
          </Button>
        </div>
      </Panel>
      {!o.selectedGuideIds.length && (
        <Panel className="inline-note">
          <Sparkles />
          <p>Select your guides before creating learning circles.</p>
          <ArrowLink to="/org/match">Match guides</ArrowLink>
        </Panel>
      )}
      <LayoutGroup id="people-groups">
        <AnimatePresence>
          {!groups.length ? (
            <Panel key="pool">
              <div className="section-heading">
                <h2>Your people, ready to connect.</h2>
                <Pill>{o.members.length} in the pool</Pill>
              </div>
              <div className="people-pool">
                {o.members.map((m, i) => (
                  <motion.div
                    layout={!reduced}
                    layoutId={reduced ? undefined : `person-${m.id}`}
                    key={m.id}
                    className="pool-person"
                  >
                    <Avatar name={m.name} color={i % 6} />
                    <div>
                      <strong>{m.name}</strong>
                      <small className="muted">{m.level}</small>
                    </div>
                  </motion.div>
                ))}
              </div>
              {!o.members.length && (
                <Empty
                  title="Let’s bring some people in."
                  text="Add your members before building circles."
                  action={<ArrowLink to="/org/people">Add people</ArrowLink>}
                />
              )}
            </Panel>
          ) : (
            <div className="grid groups-grid" key="groups">
              {groups.map((g) => {
                const guide = data?.guides.find((x) => x.id === g.guideId)
                return (
                  <motion.section layout={!reduced} key={g.id} className="panel group-card">
                    <div className="row between">
                      <Pill>{g.memberIds.length} people</Pill>
                      <Users size={18} className="muted" />
                    </div>
                    <h2>{g.name}</h2>
                    <div className="assigned-guide">
                      <Avatar name={guide?.name ?? 'Guide'} color={guide?.color} />
                      <div>
                        <small className="muted">YOUR GUIDE</small>
                        <Link to={`/guides/${g.guideId}`}>
                          <strong>{guide?.name}</strong>
                        </Link>
                      </div>
                      <Check className="accent" size={18} />
                    </div>
                    <div className="group-members">
                      {g.memberIds.map((id, i) => {
                        const m = members.find((x) => x.id === id)!
                        return (
                          <motion.div
                            layout={!reduced}
                            layoutId={reduced ? undefined : `person-${m.id}`}
                            key={m.id}
                            className="group-person"
                          >
                            <Avatar name={m.name} color={i % 6} />
                            <div>
                              <strong>{m.name}</strong>
                              <small className="muted">{m.level}</small>
                            </div>
                            <select
                              value={g.id}
                              aria-label={`Move ${m.name} to group`}
                              disabled={busy}
                              onChange={(e) => {
                                if (draft) {
                                  const target = e.target.value
                                  setDraft((d) => ({
                                    ...d,
                                    groups: groups.map((group) => ({
                                      ...group,
                                      memberIds: [
                                        ...group.memberIds.filter((id) => id !== m.id),
                                        ...(group.id === target ? [m.id] : []),
                                      ],
                                      explanation:
                                        'Manually adjusted by your organization. Review shared availability before scheduling.',
                                    })),
                                  }))
                                  setReviewed(false)
                                } else
                                  void act(
                                    () => api.moveMember(m.id, e.target.value),
                                    'Member moved.',
                                  )
                              }}
                            >
                              <option value={g.id}>Move…</option>
                              {groups
                                .filter((x) => x.id !== g.id)
                                .map((x) => (
                                  <option value={x.id} key={x.id}>
                                    {x.name}
                                  </option>
                                ))}
                            </select>
                          </motion.div>
                        )
                      })}
                    </div>
                    <details className="group-explanation" open>
                      <summary>
                        <Sparkles size={14} />
                        Why this split
                      </summary>
                      <p className="small muted">{g.explanation}</p>
                    </details>
                    <Button
                      variant="outline"
                      disabled={busy || Boolean(draft) || !g.memberIds.length}
                      onClick={() =>
                        void act(() => api.scheduleGroup(g.id), 'Group session scheduled.')
                      }
                    >
                      <CalendarPlus size={15} />
                      Schedule a session
                    </Button>
                  </motion.section>
                )
              })}
            </div>
          )}
        </AnimatePresence>
      </LayoutGroup>
    </>
  )
}
function downloadCSV(content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8;' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'sevasetu-learning-outcomes.csv'
  anchor.click()
  URL.revokeObjectURL(url)
}
export function OrgDashboard() {
  const { data, act, busy } = useApp()
  const o = data!.organization
  const sessions = data!.sessions
  const certificates = useQuery(
    () => api.organizationCertificates(),
    [sessions.filter((s) => s.status === 'completed').length],
  )
  const [attendanceSession, setAttendanceSession] = useState<Session | null>(null)
  const [attendance, setAttendance] = useState<string[]>([])
  const completed = sessions.filter((s) => s.status === 'completed')
  const upcoming = sessions.filter((s) => ['accepted', 'active'].includes(s.status))
  const average = o.groups.length
    ? Math.round(
        o.groups.reduce(
          (sum, g) =>
            sum +
            Math.max(0, ...completed.filter((s) => s.groupId === g.id).map((s) => s.progress)),
          0,
        ) / o.groups.length,
      )
    : 0
  return (
    <>
      <PageTitle
        eyebrow="MANY SMALL STEPS. ONE BIG IMPACT."
        title="Your collective, moving forward."
        description={`${o.name} · ${o.goal}`}
        action={
          <Button
            variant="outline"
            disabled={busy || !o.groups.length}
            onClick={async () => {
              const csv = await act(() => api.exportOrganization())
              if (csv !== undefined) downloadCSV(csv)
            }}
          >
            <Download size={16} />
            Export outcomes
          </Button>
        }
      />
      <div className="grid four metrics">
        <Panel>
          <p className="small muted">People in your collective</p>
          <strong className="metric-value">{o.members.length}</strong>
          <Link className="small text-link" to="/org/people">
            Meet your people
            <ArrowUpRight size={13} />
          </Link>
        </Panel>
        <Panel>
          <p className="small muted">Learning circles</p>
          <strong className="metric-value">{o.groups.length}</strong>
          <Link className="small text-link" to="/org/groups">
            See the mix
            <ArrowUpRight size={13} />
          </Link>
        </Panel>
        <Panel>
          <p className="small muted">Overall progress</p>
          <strong className="metric-value">{average}%</strong>
          <progress value={average} max="100" aria-label="Organization progress" />
        </Panel>
        <Panel>
          <p className="small muted">Certificates issued</p>
          <strong className="metric-value">{certificates.value?.length ?? 0}</strong>
          <p className="small muted">For recorded attendees</p>
        </Panel>
      </div>
      {!o.groups.length ? (
        <Panel>
          <Empty
            title="Your next step: bring the circle together."
            text="Add your people, choose guides and create balanced groups. Your progress will take shape here."
            action={
              <div className="row wrap">
                <ArrowLink to="/org/people">Manage people</ArrowLink>
                <ArrowLink to="/org/match" secondary>
                  Find guides
                </ArrowLink>
              </div>
            }
          />
        </Panel>
      ) : (
        <>
          <div className="section-heading">
            <h2>Each circle, a story.</h2>
            <ArrowLink to="/org/groups" secondary>
              Manage circles
            </ArrowLink>
          </div>
          <div className="grid groups-grid">
            {o.groups.map((g) => {
              const groupSessions = sessions.filter((s) => s.groupId === g.id)
              const past = groupSessions.filter((s) => s.status === 'completed')
              const progress = Math.max(0, ...past.map((s) => s.progress))
              const guide = data!.guides.find((x) => x.id === g.guideId)
              const groupCertificates =
                certificates.value?.filter((c) =>
                  groupSessions.some((s) => s.id === c.sessionId),
                ) ?? []
              return (
                <Panel key={g.id}>
                  <div className="row between">
                    <Pill>{g.memberIds.length} learners</Pill>
                    <span className="accent">{progress}%</span>
                  </div>
                  <h3>{g.name}</h3>
                  <p className="small muted">With {guide?.name}</p>
                  <progress max="100" value={progress} aria-label={`${g.name} progress`} />
                  <div className="row between small muted">
                    <span>{past.length} sessions completed</span>
                    <span>{groupCertificates.length} certificates</span>
                  </div>
                  {past[0] && (
                    <div className="group-outcomes">
                      <strong className="small">Latest outcome</strong>
                      <p className="small muted">{past[0].summary}</p>
                      <p className="small">
                        Attendance: {past[0].attendance.length}/{g.memberIds.length}
                      </p>
                    </div>
                  )}
                  <Button
                    disabled={busy || !g.memberIds.length}
                    variant="outline"
                    className="mt-5"
                    onClick={() =>
                      void act(() => api.scheduleGroup(g.id), 'Group session scheduled.')
                    }
                  >
                    <CalendarPlus size={15} />
                    Schedule session
                  </Button>
                </Panel>
              )
            })}
          </div>
          <div className="section-heading">
            <h2>Coming together</h2>
            <Pill>{upcoming.length} upcoming</Pill>
          </div>
          {upcoming.length ? (
            upcoming.map((s) => (
              <Panel key={s.id} className="org-session-row">
                <div>
                  <h3>{o.groups.find((g) => g.id === s.groupId)?.name}</h3>
                  <p className="small muted">
                    {s.goal} · <FormatDate value={s.scheduledAt} /> · {s.attendance.length}{' '}
                    attending
                  </p>
                </div>
                <div className="row wrap">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setAttendanceSession(s)
                      setAttendance(s.attendance)
                    }}
                  >
                    <Users size={15} />
                    Attendance
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/session/${s.id}`}>
                      <Play size={14} />
                      Open room
                    </Link>
                  </Button>
                  <Button
                    size="sm"
                    disabled={busy || !s.attendance.length}
                    onClick={() =>
                      void act(
                        () => api.completeGroupDemo(s.id),
                        'Demo session complete. Attendance certificates issued.',
                      )
                    }
                  >
                    <Check size={15} />
                    Complete demo session
                  </Button>
                </div>
              </Panel>
            ))
          ) : (
            <p className="muted empty-line">
              Schedule a session for a circle to start tracking outcomes.
            </p>
          )}
          <p className="small muted">
            “Complete demo session” simulates a guided exercise and summary. Record attendance
            first; only attendees receive certificates.
          </p>
          <div className="section-heading">
            <h2>Conversations, complete.</h2>
            <Pill>{completed.length}</Pill>
          </div>
          {completed.map((s) => (
            <Panel key={s.id} className="session-row">
              <div className="small-success">
                <Check size={18} />
              </div>
              <div>
                <strong>
                  {s.learnerName} · {s.goal}
                </strong>
                <p className="small muted">
                  {s.attendance.length} attendees · {s.progress}% progress
                </p>
              </div>
              <Link className="text-link small" to={`/results/${s.id}`}>
                Outcomes
                <ArrowRight size={14} />
              </Link>
            </Panel>
          ))}
          <div className="section-heading">
            <h2>Progress, recognized.</h2>
            <Award size={21} />
          </div>
          {certificates.loading ? (
            <Loading label="Loading participation certificates…" />
          ) : certificates.error ? (
            <ErrorState message={certificates.error} retry={certificates.reload} />
          ) : certificates.value?.length ? (
            <Panel className="table-panel">
              <div className="table-scroll">
                <table>
                  <caption className="sr-only">Issued certificates</caption>
                  <thead>
                    <tr>
                      <th scope="col">Learner</th>
                      <th scope="col">Learning goal</th>
                      <th scope="col">Issued</th>
                      <th scope="col">Verification</th>
                    </tr>
                  </thead>
                  <tbody>
                    {certificates.value.map((c) => (
                      <tr key={c.id}>
                        <td>
                          <strong>{c.recipient}</strong>
                        </td>
                        <td>{c.subject}</td>
                        <td>
                          <FormatDate value={c.issuedAt} />
                        </td>
                        <td>
                          <Link className="text-link" to={`/verify/${c.id}`}>
                            Verify
                            <ArrowUpRight size={15} />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          ) : (
            <p className="muted empty-line">
              Participation certificates appear after a session with recorded attendance is
              completed.
            </p>
          )}
        </>
      )}
      <Dialog
        open={Boolean(attendanceSession)}
        onOpenChange={(open) => {
          if (!open) setAttendanceSession(null)
        }}
      >
        <DialogContent className="dialog">
          <DialogHeader>
            <DialogTitle>Who’s here to learn?</DialogTitle>
            <DialogDescription>
              Record attendance for {attendanceSession?.learnerName}. Certificates are issued only
              to the people checked here.
            </DialogDescription>
          </DialogHeader>
          <div className="attendance-list">
            {o.groups
              .find((g) => g.id === attendanceSession?.groupId)
              ?.memberIds.map((id) => {
                const m = o.members.find((m) => m.id === id)!
                return (
                  <label key={id}>
                    <input
                      type="checkbox"
                      checked={attendance.includes(id)}
                      onChange={() =>
                        setAttendance((ids) =>
                          ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id],
                        )
                      }
                    />
                    <Avatar name={m.name} />
                    <span>
                      {m.name}
                      <small className="muted">{m.level}</small>
                    </span>
                  </label>
                )
              })}
          </div>
          <div className="row">
            <Button
              variant="outline"
              onClick={() =>
                setAttendance(
                  o.groups.find((g) => g.id === attendanceSession?.groupId)?.memberIds ?? [],
                )
              }
            >
              Mark all present
            </Button>
            <Button
              disabled={busy}
              onClick={async () => {
                if (attendanceSession) {
                  const saved = await act(
                    () => api.recordAttendance(attendanceSession.id, attendance),
                    'Attendance saved.',
                  )
                  if (saved) setAttendanceSession(null)
                }
              }}
            >
              Save attendance
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

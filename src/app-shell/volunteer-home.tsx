import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import {
  Award,
  CalendarCheck,
  Check,
  Heart,
  IdCard,
  MapPin,
  Search,
  SlidersHorizontal,
  ThumbsDown,
} from 'lucide-react'
import { toast } from 'sonner'
import { useCommunity } from '../community/store'
import { useVolunteer } from '../community/volunteer'
import { scoreProjects } from '../community/engine'
import type { ProjectMatch } from '../community/engine'
import { respondToInvite } from '../community/actions'
import type { Project } from '../community/types'
import { Carousel, CertificateArt, FriendsArt, SaathiArt } from './carousel'
import {
  completion,
  firstName,
  headlineOf,
  matchWhy,
  niceDate,
  openPlaces,
  postedHours,
  postedLabel,
  shiftOf,
} from './ext'
import type { VolunteerX } from './ext'
import { useShell } from './shell-context'
import { Banner, Card, CountUp, EmptyNote, Initials, ProgressBar, Tabs } from './ui'

type TabId = 'best' | 'recent' | 'saved' | 'invites'
interface BannerDef {
  id: string
  tone: 'info' | 'warn' | 'good'
  text: string
  action?: ReactNode
}

function useVolunteerX() {
  const { update } = useCommunity()
  const v = useVolunteer() as VolunteerX
  const mutate = (fn: (row: VolunteerX) => void) =>
    update((s) => fn(s.volunteers.find((x) => x.id === v.id) as VolunteerX))
  return { v, mutate }
}

function toggle(list: string[] | undefined, id: string, on: boolean) {
  const rest = (list ?? []).filter((x) => x !== id)
  return on ? [...rest, id] : rest
}

export function ProjectRow({
  p,
  match,
  saved,
  onSave,
  onHide,
}: {
  p: Project
  match?: ProjectMatch
  saved: boolean
  onSave: () => void
  onHide?: () => void
}) {
  const { state } = useCommunity()
  const org = state.organisations.find((o) => o.id === p.organisationId)
  const skills = [...new Set(p.roles.flatMap((r) => r.skills))]
  const next = p.shifts[0]
  const open = openPlaces(state, p)
  return (
    <motion.article
      className="sv-job"
      layout="position"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -2 }}
      transition={{ duration: 0.2 }}
    >
      <div className="sv-job-top">
        <p className="sv-job-meta">
          {postedLabel(p)}
          <span aria-hidden="true"> · </span>
          {open} open {open === 1 ? 'place' : 'places'}
        </p>
        <div className="sv-job-actions">
          {onHide && (
            <button
              className="sv-icon-btn"
              onClick={onHide}
              aria-label={`Not interested in ${p.title}`}
              title="Not interested"
            >
              <ThumbsDown size={20} />
            </button>
          )}
          <button
            className="sv-icon-btn"
            onClick={onSave}
            aria-pressed={saved}
            aria-label={`${saved ? 'Unsave' : 'Save'} ${p.title}`}
            title={saved ? 'Saved' : 'Save'}
            data-saved={saved}
          >
            <Heart size={20} fill={saved ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>
      <h3 className="sv-job-title">
        <Link to={`/projects/${p.id}`}>{p.title}</Link>
      </h3>
      {match && (
        <p className="sv-match">
          <span className="sv-match-badge">{match.score}% match</span>
          <span className="sv-match-why">{matchWhy(match)}</span>
        </p>
      )}
      <p className="sv-job-facts">
        <span>{p.cause}</span>
        <span>
          <MapPin size={15} aria-hidden="true" /> {p.district}, {p.locality}
        </span>
        <span>{p.mode === 'online' ? 'Online' : 'On-site'}</span>
        <span>{org?.name}</span>
      </p>
      <p className="sv-job-desc">{p.description}</p>
      <ul className="sv-chips" aria-label="Roles and skills">
        {p.roles.map((r) => (
          <li key={r.id} className="sv-tag sv-tag-role">
            {r.name}
          </li>
        ))}
        {skills.map((s) => (
          <li key={s} className="sv-tag">
            {s}
          </li>
        ))}
      </ul>
      <p className="sv-job-next">
        <CalendarCheck size={16} aria-hidden="true" /> Next shift {niceDate(next.date)},{' '}
        {next.start}
        {' to '}
        {next.end} · {p.expectedHours} hours in total
      </p>
    </motion.article>
  )
}

export function VolunteerHome() {
  const { state, update } = useCommunity()
  const shell = useShell()
  const { v, mutate } = useVolunteerX()
  const [tab, setTab] = useState<TabId>('best')
  const [q, setQ] = useState('')
  const [limit, setLimit] = useState(5)

  const saved = v.savedProjectIds ?? []
  const hidden = v.dismissedProjectIds ?? []
  const mine = state.assignments.filter((a) => a.volunteerId === v.id)
  const invites = mine.filter((a) => a.status === 'invited')
  const pending = mine.filter((a) => a.status === 'applied')
  const upcoming = mine
    .filter((a) => a.status === 'accepted')
    .sort((a, b) =>
      (shiftOf(state, a.projectId, a.shiftId)?.date ?? '').localeCompare(
        shiftOf(state, b.projectId, b.shiftId)?.date ?? '',
      ),
    )
  const certs = state.certificates.filter((c) => c.volunteerId === v.id)
  const helpTasks = state.help.filter((h) => h.volunteerId === v.id && h.status === 'requested')
  const done = completion(v)

  const matches = useMemo(() => scoreProjects(v, state.projects), [v, state.projects])
  const matchOf = (id: string) => matches.find((m) => m.projectId === id)

  const haystack = (p: Project) =>
    [
      p.title,
      p.cause,
      p.district,
      p.locality,
      p.mode,
      state.organisations.find((o) => o.id === p.organisationId)?.name,
      ...p.roles.flatMap((r) => [r.name, ...r.skills]),
    ]
      .join(' ')
      .toLowerCase()
  const text = q.trim().toLowerCase()
  const fits = (p: Project) => !text || text.split(/\s+/).every((w) => haystack(p).includes(w))

  const lists: Record<Exclude<TabId, 'invites'>, Project[]> = {
    best: matches
      .map((m) => state.projects.find((p) => p.id === m.projectId)!)
      .filter((p) => !hidden.includes(p.id) && fits(p)),
    recent: state.projects
      .filter((p) => p.status === 'recruiting' && !hidden.includes(p.id) && fits(p))
      .sort((a, b) => postedHours(a) - postedHours(b)),
    saved: state.projects.filter((p) => saved.includes(p.id) && fits(p)),
  }
  const rows = tab === 'invites' ? [] : lists[tab]

  const dismissed = v.dismissedBanners ?? []
  const banners = (
    [
      !v.verified && {
        id: 'verify',
        tone: 'warn' as const,
        text: 'Add your college ID to get the Verified badge. Organisations can only confirm verified volunteers.',
        action: (
          <Link className="sv-link" to="/volunteer/onboarding">
            Verify now
          </Link>
        ),
      },
      invites.length > 0 && {
        id: `invites-${invites.length}`,
        tone: 'good' as const,
        text: `You have ${invites.length} invitation${invites.length === 1 ? '' : 's'} waiting for your reply.`,
        action: (
          <button className="sv-link sv-link-btn" onClick={() => switchTab('invites')}>
            Review invites
          </button>
        ),
      },
      pending.length > 0 && {
        id: `pending-${pending.length}`,
        tone: 'info' as const,
        text: `${pending.length} application${pending.length === 1 ? ' is' : 's are'} waiting for an organisation to confirm.`,
      },
      done.percent < 100 && {
        id: 'profile',
        tone: 'info' as const,
        text: `Your profile is ${done.percent}% complete. A fuller profile helps us suggest better projects.`,
        action: (
          <Link className="sv-link" to="/volunteer/onboarding">
            Complete profile
          </Link>
        ),
      },
      v.age < 18 && {
        id: 'youth',
        tone: 'info' as const,
        text: 'You are under 18, so we only show youth-safe projects with guardian consent on record.',
      },
    ] as (BannerDef | false)[]
  )
    .filter((b): b is BannerDef => !!b && !dismissed.includes(b.id))
    .slice(0, 3)

  function switchTab(t: TabId) {
    setTab(t)
    setLimit(5)
  }

  function save(p: Project) {
    const on = !saved.includes(p.id)
    mutate((row) => {
      row.savedProjectIds = toggle(row.savedProjectIds, p.id, on)
    })
    toast.success(on ? 'Saved to your list' : 'Removed from saved')
  }

  function hide(p: Project) {
    mutate((row) => {
      row.dismissedProjectIds = toggle(row.dismissedProjectIds, p.id, true)
    })
    toast('Hidden from your suggestions', {
      action: {
        label: 'Undo',
        onClick: () =>
          mutate((row) => {
            row.dismissedProjectIds = toggle(row.dismissedProjectIds, p.id, false)
          }),
      },
    })
  }

  const slides = [
    {
      eyebrow: 'Your record',
      title: 'Verified hours you can show anywhere',
      cta: (
        <Link className="sv-btn-light" to="/volunteer/certificates">
          See my certificates
        </Link>
      ),
      art: <CertificateArt />,
    },
    {
      eyebrow: 'Better together',
      title: 'Bring a friend to your next shift',
      cta: (
        <button
          className="sv-btn-light"
          onClick={() => {
            const msg = 'Join me on SevaSetu and volunteer with a local project near you.'
            void navigator.clipboard?.writeText(msg).catch(() => {})
            toast.success('Invite message copied. Paste it in your group chat.')
          }}
        >
          Copy invite message
        </button>
      ),
      art: <FriendsArt />,
    },
    {
      eyebrow: 'Saathi, your assistant',
      title: 'Ask Saathi to plan your week',
      cta: (
        <button className="sv-btn-light" onClick={() => shell.open('saathi')}>
          Open Saathi
        </button>
      ),
      art: <SaathiArt />,
    },
  ]

  const nextUp = upcoming.slice(0, 3)

  return (
    <div className="sv-home">
      <div className="sv-home-main">
        <header className="sv-greet">
          <h1>Namaste, {firstName(v.name)}</h1>
          <p>Projects near {v.district} that fit your skills and free dates.</p>
        </header>

        <AnimatePresence initial={false}>
          {banners.map((b) => (
            <Banner
              key={b.id}
              tone={b.tone}
              action={b.action}
              onDismiss={() =>
                mutate((row) => {
                  row.dismissedBanners = toggle(row.dismissedBanners, b.id, true)
                })
              }
            >
              {b.text}
            </Banner>
          ))}
        </AnimatePresence>

        <Carousel label="Tips for volunteers" slides={slides} />

        <form
          className="sv-searchbar"
          role="search"
          onSubmit={(e) => {
            e.preventDefault()
            if (tab === 'invites') switchTab('best')
          }}
        >
          <Search size={20} aria-hidden="true" />
          <input
            type="search"
            aria-label="Search for projects"
            placeholder="Search for projects"
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setLimit(5)
              if (tab === 'invites') setTab('best')
            }}
          />
          <Link className="sv-icon-btn sv-filter" to="/projects" aria-label="More filters">
            <SlidersHorizontal size={20} />
          </Link>
        </form>

        <Tabs
          idPrefix="home"
          label="Project lists"
          value={tab}
          onChange={switchTab}
          tabs={[
            { id: 'best', label: 'Best matches' },
            { id: 'recent', label: 'Most recent' },
            { id: 'saved', label: 'Saved', count: saved.length },
            { id: 'invites', label: 'Invites', count: invites.length + helpTasks.length },
          ]}
        />

        <div
          role="tabpanel"
          id="home-panel"
          aria-labelledby={`home-tab-${tab}`}
          className="sv-list"
        >
          {tab === 'invites' ? (
            <InvitesPanel
              invites={invites.map((a) => a.id)}
              helpIds={helpTasks.map((h) => h.id)}
              onRespond={(id, accept) => {
                try {
                  update((s) => respondToInvite(s, id, v.id, accept))
                  toast.success(accept ? 'Invitation accepted' : 'Invitation declined')
                } catch (e) {
                  toast.error((e as Error).message)
                }
              }}
              onAcceptHelp={(id) => {
                update((s) => {
                  s.help.find((x) => x.id === id)!.status = 'accepted'
                })
                toast.success('Help task accepted. Keep support public or online.')
              }}
            />
          ) : (
            <>
              <>
                {rows.slice(0, limit).map((p) => (
                  <ProjectRow
                    key={`${tab}-${p.id}`}
                    p={p}
                    match={matchOf(p.id)}
                    saved={saved.includes(p.id)}
                    onSave={() => save(p)}
                    onHide={tab === 'saved' ? undefined : () => hide(p)}
                  />
                ))}
              </>
              {rows.length > limit && (
                <button className="sv-btn-outline sv-more" onClick={() => setLimit(limit + 5)}>
                  Show more projects ({rows.length - limit} more)
                </button>
              )}
              {!rows.length && <Empty tab={tab} q={text} verified={v.verified} />}
            </>
          )}
        </div>
      </div>

      <aside className="sv-home-side" aria-label="Your profile and service">
        <Card className="sv-profile" as="div">
          <div className="sv-profile-head">
            <Initials name={v.name} size={64} photo={v.photo} />
            <div>
              <h2>
                <Link className="sv-name-link" to="/volunteer/onboarding">
                  {v.name}
                </Link>
              </h2>
              <p className="sv-muted">{headlineOf(v)}</p>
            </div>
          </div>
          <p className="sv-profile-line">
            <MapPin size={16} aria-hidden="true" /> {v.district} · up to {v.travelKm} km
          </p>
          <Link className="sv-link" to="/volunteer/onboarding">
            Complete your profile
          </Link>
          <div className="sv-complete">
            <ProgressBar percent={done.percent} label="Profile completion" />
            <span>{done.percent}%</span>
          </div>
          {done.missing[0] && <p className="sv-muted sv-small">Next: {done.missing[0]}</p>}
        </Card>

        <Card
          title={
            <>
              <IdCard size={22} aria-hidden="true" /> Verification
            </>
          }
        >
          <ul className="sv-checks">
            <li data-ok={v.verified}>
              <Check size={18} aria-hidden="true" />{' '}
              {v.verified ? `ID on file, ending ${v.maskedId.slice(-4)}` : 'ID not verified yet'}
            </li>
            <li data-ok={v.collegeId}>
              <Check size={18} aria-hidden="true" /> College ID{' '}
              {v.collegeId ? 'added' : 'not added yet'}
            </li>
          </ul>
          {v.verified && v.collegeId ? (
            <p className="sv-verified">Verified badge earned</p>
          ) : (
            <Link className="sv-btn-outline" to="/volunteer/onboarding">
              Get the Verified badge
            </Link>
          )}
        </Card>

        <Card title="Your service">
          <dl className="sv-stats">
            <div>
              <dt>confirmed hours</dt>
              <dd>
                <CountUp value={v.confirmedHours} />
              </dd>
            </div>
            <div>
              <dt>certificates</dt>
              <dd>
                <CountUp value={certs.length} />
              </dd>
            </div>
            <div>
              <dt>projects</dt>
              <dd>
                <CountUp value={new Set(upcoming.map((a) => a.projectId)).size} />
              </dd>
            </div>
          </dl>
          {certs.slice(0, 2).map((c) => (
            <Link key={c.id} className="sv-row-link" to={`/verify/${c.id}`}>
              <Award size={18} aria-hidden="true" />
              {state.projects.find((p) => p.id === c.projectId)?.title} · {c.hours} hours
            </Link>
          ))}
        </Card>

        <Card
          title="Upcoming shifts"
          action={
            upcoming.length > 3 ? (
              <Link className="sv-link" to="/volunteer/commitments">
                See all
              </Link>
            ) : undefined
          }
        >
          {nextUp.length ? (
            <ul className="sv-shifts">
              {nextUp.map((a) => {
                const p = state.projects.find((x) => x.id === a.projectId)!
                const s = shiftOf(state, a.projectId, a.shiftId)
                return (
                  <li key={a.id}>
                    <strong>{p.title}</strong>
                    <span className="sv-muted">
                      {s && niceDate(s.date)} · {p.roles.find((r) => r.id === a.roleId)?.name}
                      {a.checkedIn ? ' · checked in' : ''}
                    </span>
                    <Link className="sv-link" to={`/check-in/${p.id}`}>
                      Shift check-in
                    </Link>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="sv-muted">
              No confirmed shifts yet. Apply to a project or accept an invitation.
            </p>
          )}
        </Card>

        <Link className="sv-btn" to="/volunteer/match">
          Find my project with Saathi
        </Link>
      </aside>
    </div>
  )
}

function Empty({ tab, q, verified }: { tab: TabId; q: string; verified: boolean }) {
  if (q)
    return (
      <EmptyNote
        title="No projects match that search"
        text="Try a cause, a district or a skill, like Teaching or Lucknow."
      />
    )
  if (tab === 'saved')
    return (
      <EmptyNote
        title="Nothing saved yet"
        text="Tap the heart on a project to keep it here for later."
        to="/projects"
        cta="Browse opportunities"
      />
    )
  if (!verified)
    return (
      <EmptyNote
        title="Verify to see your best matches"
        text="Matches only include projects where you meet the safety and skill rules. Add your IDs first."
        to="/volunteer/onboarding"
        cta="Start verification"
      />
    )
  return (
    <EmptyNote
      title="No matching projects right now"
      text="Check Most recent, widen your travel radius, or ask Saathi to look for online projects."
      to="/volunteer/match"
      cta="Find my project"
    />
  )
}

function InvitesPanel({
  invites,
  helpIds,
  onRespond,
  onAcceptHelp,
}: {
  invites: string[]
  helpIds: string[]
  onRespond: (id: string, accept: boolean) => void
  onAcceptHelp: (id: string) => void
}) {
  const { state } = useCommunity()
  if (!invites.length && !helpIds.length)
    return (
      <EmptyNote
        title="No invitations right now"
        text="When an organisation invites you to a shift, it will show up here."
      />
    )
  return (
    <>
      {invites.map((id) => {
        const a = state.assignments.find((x) => x.id === id)!
        const p = state.projects.find((x) => x.id === a.projectId)!
        const s = shiftOf(state, a.projectId, a.shiftId)
        return (
          <article className="sv-job sv-invite" key={id}>
            <p className="sv-job-meta">
              Invitation from {state.organisations.find((o) => o.id === p.organisationId)?.name}
            </p>
            <h3 className="sv-job-title">
              <Link to={`/projects/${p.id}`}>{p.title}</Link>
            </h3>
            <p className="sv-job-facts">
              <span>{p.roles.find((r) => r.id === a.roleId)?.name}</span>
              <span>{s && `${niceDate(s.date)}, ${s.start} to ${s.end}`}</span>
              <span>{p.district}</span>
            </p>
            <div className="sv-invite-actions">
              <button className="sv-btn" onClick={() => onRespond(id, true)}>
                Accept invite
              </button>
              <button className="sv-btn-outline" onClick={() => onRespond(id, false)}>
                Decline invite
              </button>
            </div>
          </article>
        )
      })}
      {helpIds.map((id) => {
        const h = state.help.find((x) => x.id === id)!
        return (
          <article className="sv-job sv-invite" key={id}>
            <p className="sv-job-meta">Community help request</p>
            <h3 className="sv-job-title">{h.what}</h3>
            <p className="sv-job-facts">
              <span>
                {h.locality}, {h.district}
              </span>
              <span>{h.when}</span>
            </p>
            <p className="sv-job-desc">{h.safety}</p>
            <div className="sv-invite-actions">
              <button className="sv-btn" onClick={() => onAcceptHelp(id)}>
                Accept safe task
              </button>
            </div>
          </article>
        )
      })}
    </>
  )
}

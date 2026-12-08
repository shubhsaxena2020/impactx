import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { Dialog } from 'radix-ui'
import { Search, X } from 'lucide-react'
import { AgentPane } from '../components/agent-pane'
import type { ProjectMatch } from '../community/engine'
import { useAgentContext } from '../community/organisation'
import { useCommunity } from '../community/store'
import { useVolunteer } from '../community/volunteer'
import type { PanelId } from './shell-context'
import { activeOrgId, completion, firstName, niceDate, shiftOf } from './ext'
import type { VolunteerX } from './ext'

export function useNotices() {
  const { state } = useCommunity()
  const v = useVolunteer()
  const to = state.account === 'org' ? 'org' : state.account === 'community' ? '' : v.id
  return state.notices.filter((n) => n.recipient === to).reverse()
}

export interface Reminder {
  id: string
  text: string
  href: string
}

export function useReminders(): Reminder[] {
  const { state } = useCommunity()
  const v = useVolunteer() as VolunteerX
  if (state.account === 'org') {
    const mine = new Set(state.projects.filter((p) => p.organisationId === activeOrgId(state)).map((p) => p.id))
    const applied = state.assignments.filter(
      (a) => mine.has(a.projectId) && a.status === 'applied',
    ).length
    return applied
      ? [
          {
            id: 'apps',
            text: `${applied} application${applied === 1 ? '' : 's'} to review`,
            href: '/org/dashboard',
          },
        ]
      : []
  }
  if (state.account === 'community') {
    return state.help
      .filter((h) => h.status === 'accepted')
      .map((h) => ({ id: h.id, text: `A volunteer accepted: ${h.what}`, href: '/community' }))
  }
  const out: Reminder[] = []
  const mine = state.assignments.filter((a) => a.volunteerId === v.id)
  const invites = mine.filter((a) => a.status === 'invited').length
  if (invites)
    out.push({
      id: 'inv',
      text: `${invites} invitation${invites === 1 ? '' : 's'} waiting for you`,
      href: '/volunteer/dashboard',
    })
  const next = mine
    .filter((a) => a.status === 'accepted' && !a.checkedIn)
    .sort((a, b) =>
      (shiftOf(state, a.projectId, a.shiftId)?.date ?? '').localeCompare(
        shiftOf(state, b.projectId, b.shiftId)?.date ?? '',
      ),
    )[0]
  if (next) {
    const p = state.projects.find((x) => x.id === next.projectId)!
    out.push({
      id: 'next',
      text: `Next shift: ${p.title}, ${niceDate(shiftOf(state, next.projectId, next.shiftId)!.date)}`,
      href: '/volunteer/commitments',
    })
  }
  const done = completion(v)
  if (done.percent < 100)
    out.push({
      id: 'profile',
      text: `Profile ${done.percent}% complete. ${done.missing[0]}`,
      href: '/volunteer/onboarding',
    })
  return out
}

function Sheet({
  title,
  description,
  onClose,
  container,
  returnFocus,
  wide,
  children,
}: {
  title: string
  description: string
  onClose: () => void
  container: HTMLElement | null
  returnFocus: HTMLElement | null
  wide?: boolean
  children: ReactNode
}) {
  return (
    <Dialog.Root open onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal container={container}>
        <Dialog.Overlay className="sv-overlay" />
        <Dialog.Content
          className={`sv-sheet ${wide ? 'sv-sheet-wide' : ''}`}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            returnFocus?.focus()
          }}
        >
          <header className="sv-sheet-head">
            <div>
              <Dialog.Title>{title}</Dialog.Title>
              <Dialog.Description>{description}</Dialog.Description>
            </div>
            <Dialog.Close className="sv-icon-btn" aria-label="Close panel">
              <X size={22} />
            </Dialog.Close>
          </header>
          <div className="sv-sheet-body">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function SaathiBody({ close }: { close: () => void }) {
  const { state } = useCommunity()
  const v = useVolunteer()
  const context = useAgentContext()
  const [matches, setMatches] = useState<ProjectMatch[]>([])
  const org = state.account === 'org'
  const community = state.account === 'community'
  return (
    <>
      <AgentPane
        agent={org ? 'project' : community ? 'help' : 'match'}
        context={context}
        greeting={
          org
            ? 'Tell me about a project you want to run. I will outline roles and shifts. To review and publish a draft, open Post a project.'
            : community
              ? 'What do you need help with, and where? I will draft a small, safe task.'
              : `Hi ${firstName(v.name)}. Tell me your free days and what you enjoy, and I will find projects that fit.`
        }
        example={
          org
            ? 'We want a one-day tree plantation in Lucknow next month. Hindi, 10 volunteers.'
            : community
              ? 'Help my mother apply for her pension at the Aminabad public library on Sunday.'
              : 'I am free on Sunday mornings in Lucknow and can teach digital literacy in Hindi.'
        }
        onResult={(r) => setMatches(r.data.matches ?? [])}
      />
      {matches.length > 0 && (
        <section className="sv-saathi-results" aria-label="Projects Saathi found">
          <h3>Projects Saathi found</h3>
          <ul>
            {matches.slice(0, 4).map((m) => (
              <li key={m.projectId}>
                <Link to={`/projects/${m.projectId}`} onClick={close}>
                  {m.projectTitle}
                </Link>
                <span className="sv-match-badge">{m.score}% match</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {org && (
        <Link className="sv-btn-outline" to="/org/post" onClick={close}>
          Open Post a project
        </Link>
      )}
    </>
  )
}

const FAQ = [
  [
    'How do I get the Verified badge?',
    'Add your ID and college ID in your profile. Organisations can only confirm verified volunteers.',
  ],
  [
    'How do service hours work?',
    'After a shift, the organisation confirms who attended. Confirmed hours are added to your record and a certificate is issued.',
  ],
  [
    'Is my information safe?',
    'Your ID number stays masked. Support is always online or at a public place, and we never ask for money or OTPs.',
  ],
  [
    'Who decides what Saathi suggests?',
    'Saathi only suggests. Nothing is published, sent or confirmed until you choose.',
  ],
]

export function Panels({
  panel,
  onClose,
  container,
  returnFocus,
}: {
  panel: PanelId | null
  onClose: () => void
  container: HTMLElement | null
  returnFocus: HTMLElement | null
}) {
  const notices = useNotices()
  const reminders = useReminders()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  if (!panel) return null
  const common = { onClose, container, returnFocus }
  if (panel === 'saathi')
    return (
      <Sheet
        {...common}
        wide
        title="Saathi"
        description="Your SevaSetu assistant. It suggests, you decide."
      >
        <SaathiBody close={onClose} />
      </Sheet>
    )
  if (panel === 'messages')
    return (
      <Sheet {...common} title="Messages" description="Updates from organisations and volunteers.">
        {notices.length ? (
          <ul className="sv-notice-list">
            {notices.map((n) => (
              <li key={n.id}>
                <Link to={n.href} onClick={onClose}>
                  {n.text}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="sv-muted">
            No messages yet. Invitations and confirmations will appear here.
          </p>
        )}
      </Sheet>
    )
  if (panel === 'notifications')
    return (
      <Sheet {...common} title="Notifications" description="Things that need your attention.">
        {reminders.length ? (
          <ul className="sv-notice-list">
            {reminders.map((n) => (
              <li key={n.id}>
                <Link to={n.href} onClick={onClose}>
                  {n.text}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="sv-muted">You are all caught up.</p>
        )}
      </Sheet>
    )
  if (panel === 'help')
    return (
      <Sheet {...common} title="Help" description="Quick answers about SevaSetu.">
        <div className="sv-faq">
          {FAQ.map(([t, b]) => (
            <details key={t}>
              <summary>{t}</summary>
              <p>{b}</p>
            </details>
          ))}
        </div>
      </Sheet>
    )
  const go = (e: FormEvent) => {
    e.preventDefault()
    onClose()
    navigate(`/projects${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`)
  }
  return (
    <Sheet {...common} title="Search" description="Search every community project.">
      <form className="sv-searchbar" role="search" onSubmit={go}>
        <Search size={20} aria-hidden="true" />
        <input
          autoFocus
          type="search"
          aria-label="Search for projects"
          placeholder="Search for projects"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <button className="sv-btn" type="submit">
          Search
        </button>
      </form>
    </Sheet>
  )
}

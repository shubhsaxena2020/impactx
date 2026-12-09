import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { DropdownMenu } from 'radix-ui'
import { Bell, CircleHelp, LogOut, Mic, Search, UserRoundCog } from 'lucide-react'
import { Toaster } from 'sonner'
import { LanguageToggle } from '../i18n'
import { useCommunity } from '../community/store'
import { clearSavedChats } from '../components/chat-store'
import { useVolunteer } from '../community/volunteer'
import { activeOrgId, COMMUNITY_MEMBER, ORG_ADMIN } from './ext'
import { isActive, navFor } from './nav'
import type { NavItem } from './nav'
import { Panels, useNotices, useReminders } from './panels'
import { ShellContext, useShell } from './shell-context'
import type { PanelId } from './shell-context'
import { Initials } from './ui'
import './app-shell.css'

const ROLE_LABEL = {
  volunteer: 'Volunteer',
  new: 'New volunteer',
  org: 'Organisation admin',
  community: 'Community member',
} as const

function Badge({ n }: { n: number }) {
  return n > 0 ? (
    <span className="sv-badge" aria-label={`${n} new`}>
      {n > 9 ? '9+' : n}
    </span>
  ) : null
}

function AccountMenu({ mobile = false }: { mobile?: boolean }) {
  const { state, update } = useCommunity()
  const v = useVolunteer()
  const navigate = useNavigate()
  const role = state.account!
  const { root } = useShell()
  const orgContact = state.organisations.find((o) => o.id === activeOrgId(state))?.contactName
  const name = role === 'org' ? orgContact || ORG_ADMIN : role === 'community' ? COMMUNITY_MEMBER : v.name
  const isVol = role === 'volunteer' || role === 'new'
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger className="sv-avatar-btn" aria-label={`Account menu for ${name}`}>
        <Initials name={name} size={mobile ? 40 : 46} />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal container={root}>
        <DropdownMenu.Content
          className="sv-menu"
          side={mobile ? 'bottom' : 'right'}
          align="start"
          sideOffset={10}
        >
          <div className="sv-menu-head">
            <strong>{name}</strong>
            <span>{ROLE_LABEL[role]}</span>
          </div>
          {isVol && (
            <>
              <DropdownMenu.Item
                className="sv-menu-item"
                onSelect={() => navigate('/volunteer/onboarding')}
              >
                <UserRoundCog size={18} aria-hidden="true" /> Edit profile
              </DropdownMenu.Item>
              <DropdownMenu.Item
                className="sv-menu-item"
                onSelect={() => navigate('/volunteer/certificates')}
              >
                Certificates
              </DropdownMenu.Item>
            </>
          )}
          <DropdownMenu.Item className="sv-menu-item" onSelect={() => navigate('/login')}>
            Switch account
          </DropdownMenu.Item>
          <DropdownMenu.Separator className="sv-menu-sep" />
          <DropdownMenu.Item
            className="sv-menu-item"
            onSelect={() => {
              update((s) => {
                s.account = null
              })
              clearSavedChats()
              navigate('/login')
            }}
          >
            <LogOut size={18} aria-hidden="true" /> Log out
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

function RailItem({
  item,
  badge,
  open,
}: {
  item: NavItem
  badge?: number
  open: (p: PanelId) => void
}) {
  const { pathname } = useLocation()
  const Icon = item.icon
  const inner = (
    <>
      <span className="sv-rail-icon">
        <Icon size={24} aria-hidden="true" />
        <Badge n={badge ?? 0} />
      </span>
      <span className="sv-rail-label">{item.label}</span>
    </>
  )
  if (item.to)
    return (
      <NavLink
        to={item.to}
        className="sv-rail-item"
        data-active={isActive(item, pathname)}
        aria-current={isActive(item, pathname) ? 'page' : undefined}
      >
        {inner}
      </NavLink>
    )
  return (
    <button className="sv-rail-item" onClick={() => open(item.panel!)}>
      {inner}
    </button>
  )
}

export function AppShell() {
  const { state, update } = useCommunity()
  const location = useLocation()
  const [panel, setPanel] = useState<PanelId | null>(null)
  const panelOpener = useRef<HTMLElement | null>(null)
  const [root, setRoot] = useState<HTMLElement | null>(null)
  const notices = useNotices()
  const reminders = useReminders()
  const owner = `${state.account}:${state.activeOrgId ?? ''}:${state.activeVolunteerIndex ?? ''}`
  const reminderKey = (r: { id: string; text: string }) => `${owner}|${r.id}|${r.text}`
  const seen = new Set(state.seenReminders ?? [])
  const unreadNotices = notices.filter((n) => !n.read)
  const newReminders = reminders.filter((r) => !seen.has(reminderKey(r)))
  const openPanel = (next: PanelId) => {
    panelOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setPanel(next)
    // Opening a panel is reading it: clear that badge.
    if (next === 'messages' && unreadNotices.length) {
      const ids = new Set(unreadNotices.map((n) => n.id))
      update((s) => {
        for (const n of s.notices) if (ids.has(n.id)) n.read = true
      })
    }
    if (next === 'notifications' && newReminders.length)
      update((s) => {
        s.seenReminders = [...(s.seenReminders ?? []), ...newReminders.map(reminderKey)].slice(-60)
      })
  }
  const role = state.account && location.pathname !== '/login' ? state.account : null
  useEffect(() => {
    window.scrollTo(0, 0)
    document.title = 'SevaSetu · Community volunteering'
    setPanel(null)
  }, [location.pathname])
  const items = role ? navFor(role) : []
  const badge = (id: string) => (id === 'messages' ? unreadNotices.length : 0)
  return (
    <ShellContext.Provider value={{ open: openPanel, root }}>
      <div className="sv-light sv-app" data-signed-in={!!role} ref={setRoot}>
        <a className="skip-link" href="#main" inert={panel !== null}>
          Skip to content
        </a>
        {role ? (
          <>
            <nav className="sv-rail" aria-label="Main" inert={panel !== null}>
              <Link to="/" className="sv-rail-logo" aria-label="SevaSetu intro">
                <img src="/logo-icon.png" alt="" width="40" height="40" />
              </Link>
              <AccountMenu />
              <div className="sv-rail-main">
                {items.map((item) => (
                  <RailItem key={item.id} item={item} badge={badge(item.id)} open={openPanel} />
                ))}
              </div>
              <div className="sv-rail-foot">
                <button className="sv-rail-item" onClick={() => openPanel('notifications')}>
                  <span className="sv-rail-icon">
                    <Bell size={24} aria-hidden="true" />
                    <Badge n={newReminders.length} />
                  </span>
                  <span className="sv-rail-label">Notifications</span>
                </button>
                <button className="sv-rail-item" onClick={() => openPanel('help')}>
                  <span className="sv-rail-icon">
                    <CircleHelp size={24} aria-hidden="true" />
                  </span>
                  <span className="sv-rail-label">Help</span>
                </button>
              </div>
            </nav>
            <header className="sv-topbar" inert={panel !== null}>
              <Link to="/" aria-label="SevaSetu intro">
                <img src="/logo-dark.png" alt="SevaSetu" height="30" />
              </Link>
              <div className="sv-topbar-actions">
                <LanguageToggle className="sv-lang-top" />
                {role !== 'community' && (
                  <button
                    className="sv-icon-btn"
                    onClick={() => openPanel('search')}
                    aria-label="Search"
                  >
                    <Search size={22} />
                  </button>
                )}
                <button
                  className="sv-icon-btn sv-bell"
                  onClick={() => openPanel('notifications')}
                  aria-label="Notifications"
                >
                  <Bell size={22} />
                  <Badge n={newReminders.length} />
                </button>
                <AccountMenu mobile />
              </div>
            </header>
          </>
        ) : (
          <header className="sv-public" inert={panel !== null}>
            <Link to="/" aria-label="SevaSetu intro">
              <img src="/logo-dark.png" alt="SevaSetu" height="34" />
            </Link>
            <nav aria-label="Public">
              <LanguageToggle />
              <Link to="/projects">Projects</Link>
              <Link className="sv-btn" to="/login">
                Log in
              </Link>
            </nav>
          </header>
        )}
        <main id="main" className="sv-main" inert={panel !== null}>
          {role && (
            <div className="sv-langbar">
              <LanguageToggle />
            </div>
          )}
          <Outlet />
        </main>
        {role && (
          <nav className="sv-tabbar" aria-label="Main" inert={panel !== null}>
            {items
              .filter((i) => i.mobile)
              .map((item) => (
                <RailItem key={item.id} item={item} badge={badge(item.id)} open={openPanel} />
              ))}
          </nav>
        )}
        {(role === 'volunteer' || role === 'org') && location.pathname !== '/saathi' && (
          <Link to="/saathi?voice=1" className="sv-voice-fab" inert={panel !== null} aria-label="Talk to Saathi, hands-free">
            <Mic size={22} aria-hidden="true" />
            <span>Talk to Saathi</span>
          </Link>
        )}
        <Panels panel={panel} onClose={() => setPanel(null)} container={root} returnFocus={panelOpener.current} />
        <Toaster theme="light" richColors position="bottom-right" mobileOffset={{ bottom: 88 }} />
      </div>
    </ShellContext.Provider>
  )
}

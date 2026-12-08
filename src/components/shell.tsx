import { useState } from 'react'
import { NavLink, Link, Outlet, Navigate, useLocation } from 'react-router'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import {
  Bell,
  LayoutDashboard,
  Users,
  Sparkles,
  GraduationCap,
  Compass,
  Settings,
  ArrowUpRight,
  Menu,
  X,
  Building2,
  ListChecks,
  Radio,
  LogOut,
} from 'lucide-react'
import { api } from '@/api'
import { useApp } from '@/store'
import { Logo, Avatar, ArrowLink, Button, Empty, Loading, ErrorState, Pill } from './shared'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog'
export function Shell() {
  const { data, loading, error, refresh, act } = useApp()
  const [menu, setMenu] = useState(false)
  const [notifications, setNotifications] = useState(false)
  const location = useLocation()
  const reduced = useReducedMotion()
  if (loading)
    return (
      <main className="container">
        <Loading />
      </main>
    )
  if (error)
    return (
      <main className="container">
        <ErrorState message={error} retry={() => void refresh()} />
      </main>
    )
  const a = data?.account
  const isPublic =
    ['/', '/login', '/guides'].includes(location.pathname) ||
    location.pathname.startsWith('/guides/') ||
    location.pathname.startsWith('/verify/')
  const nav =
    a?.role === 'guide'
      ? [
          { to: '/guide/dashboard', label: 'Overview', icon: LayoutDashboard },
          { to: '/guide/listing', label: 'My listing', icon: Radio },
          { to: '/guide/onboarding', label: 'Guide profile', icon: ListChecks },
        ]
      : a?.role === 'org'
        ? [
            { to: '/org/dashboard', label: 'Overview', icon: LayoutDashboard },
            { to: '/org/start', label: 'Organization', icon: Building2 },
            { to: '/org/people', label: 'People', icon: Users },
            { to: '/org/match', label: 'Find guides', icon: Sparkles },
            { to: '/org/groups', label: 'Learning circles', icon: Compass },
          ]
        : [
            { to: '/learn/start', label: 'My learning goal', icon: Compass },
            { to: '/learn/match', label: 'My matches', icon: Sparkles },
            { to: '/learn/results', label: 'Learning journal', icon: GraduationCap },
          ]
  const notificationButton = (
    <button
      className="icon-button notification-button"
      aria-label="Open notifications"
      onClick={() => {
        setNotifications(true)
        void act(() => api.readNotifications())
      }}
    >
      <Bell size={19} />
      {data?.notifications.some((n) => !n.read) && <span />}
    </button>
  )
  return (
    <div className={isPublic ? 'public-app' : 'workspace'}>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      {isPublic ? (
        <header className="public-header container">
          <Logo />
          <nav aria-label="Main navigation">
            <Link to="/guides">Explore guides</Link>
            <a href="/#how-it-works">How it works</a>
            <Link to="/login?role=org">For organizations</Link>
          </nav>
          <div className="row">
            {a ? (
              notificationButton
            ) : (
              <Link to="/login" className="desktop-only small">
                Log in
              </Link>
            )}
            <Button asChild size="sm">
              <Link to={a ? nav[0].to : '/learn/start'}>
                {a ? 'My workspace' : 'Find your guide'}
                <ArrowUpRight size={15} />
              </Link>
            </Button>
            <button
              className="icon-button mobile-only"
              aria-label="Open navigation"
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
          {menu && (
            <nav className="mobile-nav">
              <Link to="/guides" onClick={() => setMenu(false)}>
                Explore guides
              </Link>
              <Link to="/login" onClick={() => setMenu(false)}>
                Demo accounts
              </Link>
              <Link to="/login?role=org" onClick={() => setMenu(false)}>
                For organizations
              </Link>
            </nav>
          )}
        </header>
      ) : (
        <>
          <aside className={`sidebar ${menu ? 'sidebar-open' : ''}`}>
            <Logo />
            <div className="sidebar-label">
              YOUR {a?.role === 'org' ? 'ORGANIZATION' : a?.role === 'guide' ? 'GUIDE' : 'LEARNING'}{' '}
              SPACE
            </div>
            <nav aria-label="Workspace navigation">
              {nav.map(({ to, label, icon: Icon }) => (
                <NavLink to={to} key={to} onClick={() => setMenu(false)}>
                  <Icon size={19} />
                  {label}
                </NavLink>
              ))}
              <NavLink to="/guides">
                <Users size={19} />
                Explore guides
              </NavLink>
            </nav>
            <div className="sidebar-bottom">
              <div className="sidebar-note">
                <Sparkles size={20} />
                <h4>
                  A little guidance.
                  <br />A lot of possibility.
                </h4>
                <p className="small muted">Your next chapter starts with a conversation.</p>
              </div>
              <NavLink to="/settings">
                <Settings size={18} />
                Settings
              </NavLink>
              <Link to="/login">
                <LogOut size={18} />
                Switch account
              </Link>
              {a && (
                <div className="account-card">
                  <Avatar name={a.name} />
                  <div>
                    <strong>{a.name}</strong>
                    <small className="muted">
                      {a.role === 'org'
                        ? 'Organization admin'
                        : a.role === 'guide'
                          ? 'Guide account'
                          : 'Learner account'}
                    </small>
                  </div>
                </div>
              )}
            </div>
          </aside>
          <div className="workspace-header">
            <button
              className="icon-button mobile-only"
              aria-label="Open navigation"
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
            <div className="breadcrumb">
              Your space <span>/</span>{' '}
              <strong>{location.pathname.split('/').at(-1)?.replaceAll('-', ' ')}</strong>
            </div>
            <div className="row">
              <Pill>Browser demo</Pill>
              {notificationButton}
            </div>
          </div>
        </>
      )}
      <main id="main" className={isPublic ? 'public-main' : 'workspace-main'}>
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={reduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0 }}
            transition={{ duration: 0.18 }}
          >
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </main>
      <Dialog open={notifications} onOpenChange={setNotifications}>
        <DialogContent className="dialog">
          <DialogHeader>
            <DialogTitle>Notifications</DialogTitle>
            <DialogDescription>Requests, session updates and your next steps.</DialogDescription>
          </DialogHeader>
          {data?.notifications.length ? (
            data.notifications.map((n) => (
              <Link
                className="notification-item"
                key={n.id}
                to={n.href}
                onClick={() => setNotifications(false)}
              >
                <Bell size={17} />
                <div>
                  <strong>{n.title}</strong>
                  <p className="small muted">{n.body}</p>
                </div>
                <ArrowUpRight size={16} />
              </Link>
            ))
          ) : (
            <p className="muted">You’re all caught up. Session updates will appear here.</p>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
export function Protected({ role }: { role?: 'guide' | 'learner' | 'org' }) {
  const { data, busy } = useApp()
  const location = useLocation()
  const login = `/login?${role ? `role=${role}&` : ''}next=${encodeURIComponent(location.pathname)}`
  if (!data?.account) return <Navigate to={login} replace />
  if (role && data.account.role !== role)
    return busy ? (
      <Loading label="Switching your workspace…" />
    ) : (
      <Empty
        title={`${role === 'org' ? 'An organization admin' : `A ${role}`} account opens this space.`}
        text="Choose the matching account to continue this journey. Your activity is saved."
        action={<ArrowLink to={login}>Choose an account</ArrowLink>}
      />
    )
  return <Outlet />
}

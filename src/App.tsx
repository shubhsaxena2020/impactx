import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router'
import { MotionConfig } from 'motion/react'
import { Toaster } from 'sonner'
import { CommunityProvider, useCommunity } from './community/store'
import { Accounts, Landing, Marketplace, ProjectDetail } from './community/pages'
import { CommunityHelp } from './community/help'
import { ProjectDashboard, ShiftCheckIn, VerifyCertificate } from './community/impact'
import { VolunteerMatch, VolunteerOnboarding } from './community/volunteer'
import type { AccountRole } from './community/types'
import { OrgPost, OrgTeam } from './community/organisation'
import { AppShell } from './app-shell/AppShell'
import { VolunteerHome } from './app-shell/volunteer-home'
import { OrgHome } from './app-shell/org-home'
import {
  Certificates,
  CommunityHome,
  Commitments,
  OrgProjects,
  OrgTeamIndex,
} from './app-shell/extra-pages'
import { Logo, PageTitle } from './components/shared'
const IntroPage = lazy(() => import('./intro/IntroPage'))
function PublicShell() {
  const { state } = useCommunity()
  const location = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
    document.title = 'SevaSetu · Community volunteering'
  }, [location.pathname])
  return (
    <div className="public-app">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="community-header container">
        <Logo />
        <nav aria-label="Main navigation">
          <Link to="/projects">Projects</Link>
          <Link to="/volunteer/match">Find my project</Link>
          <Link to="/org/post">Post a project</Link>
          <Link to="/org/dashboard">Organisation</Link>
          <Link to="/volunteer/dashboard">My service</Link>
          <Link to="/help">Ask for help</Link>
          <Link to="/login">{state.account ? 'Switch account' : 'Demo accounts'}</Link>
        </nav>
      </header>
      <main
        id="main"
        className={location.pathname === '/start' ? 'public-main' : 'container community-main'}
      >
        <Outlet />
      </main>
      <footer className="container community-footer">
        SevaSetu · Team Strangers · AI Kaushal UC16{' '}
        <span>Local demo · AI suggests, you decide</span>
      </footer>
      <Toaster theme="dark" richColors />
    </div>
  )
}
function Gate({ roles }: { roles: AccountRole[] }) {
  const { state } = useCommunity()
  const location = useLocation()
  return state.account && roles.includes(state.account) ? (
    <Outlet />
  ) : (
    <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />
  )
}
export default function App() {
  return (
    <BrowserRouter>
      <MotionConfig reducedMotion="user">
        <CommunityProvider>
          <Routes>
            <Route
              index
              element={
                <Suspense fallback={null}>
                  <IntroPage />
                </Suspense>
              }
            />
            <Route element={<PublicShell />}>
              <Route path="start" element={<Landing />} />
              <Route path="intro" element={<Navigate to="/" replace />} />
            </Route>
            <Route element={<AppShell />}>
              <Route path="login" element={<Accounts />} />
              <Route path="projects" element={<Marketplace />} />
              <Route path="projects/:id" element={<ProjectDetail />} />
              <Route path="verify/:id" element={<VerifyCertificate />} />
              <Route element={<Gate roles={['org']} />}>
                {' '}
                <Route path="org/post" element={<OrgPost />} />
                <Route path="org/dashboard" element={<OrgHome />} />
                <Route path="org/projects" element={<OrgProjects />} />
                <Route path="org/team" element={<OrgTeamIndex />} />
                <Route path="org/team/:id" element={<OrgTeam />} />
                <Route path="org/project/:id" element={<ProjectDashboard />} />
              </Route>
              <Route element={<Gate roles={['volunteer', 'new']} />}>
                {' '}
                <Route path="volunteer/match" element={<VolunteerMatch />} />
                <Route path="volunteer/onboarding" element={<VolunteerOnboarding />} />
                <Route path="volunteer/dashboard" element={<VolunteerHome />} />
                <Route path="volunteer/commitments" element={<Commitments />} />
                <Route path="volunteer/certificates" element={<Certificates />} />
                <Route path="check-in/:id" element={<ShiftCheckIn />} />
              </Route>
              <Route element={<Gate roles={['community']} />}>
                {' '}
                <Route path="community" element={<CommunityHome />} />
                <Route path="help" element={<CommunityHelp />} />
              </Route>
              <Route
                path="*"
                element={
                  <>
                    <PageTitle title="Page not found" />
                    <Link to="/">Back home</Link>
                  </>
                }
              />
            </Route>
          </Routes>
        </CommunityProvider>
      </MotionConfig>
    </BrowserRouter>
  )
}

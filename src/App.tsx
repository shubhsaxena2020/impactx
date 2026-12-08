import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router'
import { MotionConfig } from 'motion/react'
import { Toaster } from 'sonner'
import { CommunityProvider, useCommunity } from './community/store'
import { Marketplace, ProjectDetail } from './community/pages'
import { CommunityHelp } from './community/help'
import { ProjectDashboard, ShiftCheckIn, VerifyCertificate } from './community/impact'
import { VolunteerDashboard, VolunteerMatch, VolunteerOnboarding } from './community/volunteer'
import type { AccountRole } from './community/types'
import { OrgPost, OrgTeam, OrgDashboard } from './community/organisation'
import { Logo, PageTitle } from './components/shared'
import OnboardingLayout from './onboarding/layout'
import { Login, RolePicker, SignUp } from './onboarding/auth'
import { OrgSetupRoute } from './onboarding/org'
import { VolunteerWizardRoute } from './onboarding/wizard'
const IntroPage = lazy(() => import('./intro/IntroPage'))
function Shell() {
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
            <Route element={<OnboardingLayout />}>
              <Route path="start" element={<Navigate to="/signup" replace />} />
              <Route path="signup" element={<RolePicker />} />
              <Route path="signup/volunteer" element={<SignUp kind="volunteer" />} />
              <Route path="signup/organisation" element={<SignUp kind="organisation" />} />
              <Route path="login" element={<Login />} />
              <Route path="create-profile" element={<Navigate to="/create-profile/start" replace />} />
              <Route path="create-profile/:step" element={<VolunteerWizardRoute />} />
              <Route path="org/setup" element={<OrgSetupRoute />} />
              <Route path="org/setup/:step" element={<OrgSetupRoute />} />
            </Route>
            <Route element={<Shell />}>
              <Route path="intro" element={<Navigate to="/" replace />} />
              <Route path="projects" element={<Marketplace />} />
              <Route path="projects/:id" element={<ProjectDetail />} />
              <Route path="verify/:id" element={<VerifyCertificate />} />
              <Route element={<Gate roles={['org']} />}>
                {' '}
                <Route path="org/post" element={<OrgPost />} />
                <Route path="org/dashboard" element={<OrgDashboard />} />
                <Route path="org/team/:id" element={<OrgTeam />} />
                <Route path="org/project/:id" element={<ProjectDashboard />} />
              </Route>
              <Route element={<Gate roles={['volunteer', 'new']} />}>
                {' '}
                <Route path="volunteer/match" element={<VolunteerMatch />} />
                <Route path="volunteer/onboarding" element={<VolunteerOnboarding />} />
                <Route path="volunteer/dashboard" element={<VolunteerDashboard />} />
                <Route path="check-in/:id" element={<ShiftCheckIn />} />
              </Route>
              <Route element={<Gate roles={['community']} />}>
                {' '}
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

import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router'
import { MotionConfig } from 'motion/react'
import { LanguageProvider } from './i18n'
import { toast } from 'sonner'
import { CommunityProvider, useCommunity } from './community/store'
import { Marketplace, ProjectDetail } from './community/pages'
import { CommunityHelp } from './community/help'
import { ProjectDashboard, ShiftCheckIn, VerifyCertificate } from './community/impact'
import { VolunteerMatch, VolunteerOnboarding } from './community/volunteer'
import type { AccountRole } from './community/types'
import { HOME_FOR, ROLE_NAME } from './community/active'
import { OrgPost, OrgTeam } from './community/organisation'
import { AppShell } from './app-shell/AppShell'
import { VolunteerHome } from './app-shell/volunteer-home'
import { OrgHome } from './app-shell/org-home'
import { SaathiPage } from './app-shell/saathi-page'
import {
  Certificates,
  CommunityHome,
  Commitments,
  OrgProjects,
  OrgTeamIndex,
} from './app-shell/extra-pages'
import { PageTitle } from './components/shared'
import OnboardingLayout from './onboarding/layout'
import { Login, RolePicker, SignUp } from './onboarding/auth'
import { OrgSetupRoute } from './onboarding/org'
import { VolunteerWizardRoute } from './onboarding/wizard'
const IntroPage = lazy(() => import('./intro/IntroPage'))
/** Signed in with another role: go to your own home and say why, instead of the login page. */
function WrongRole({ role }: { role: AccountRole }) {
  useEffect(() => {
    toast.info(`You are signed in as ${ROLE_NAME[role]}. Log out to use another account.`, {
      id: 'wrong-role',
    })
  }, [role])
  return <Navigate to={HOME_FOR[role]} replace />
}
function Gate({ roles }: { roles: AccountRole[] }) {
  const { state } = useCommunity()
  const location = useLocation()
  if (state.account && roles.includes(state.account)) return <Outlet />
  if (state.account) return <WrongRole role={state.account} />
  return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />
}
export default function App() {
  return (
    <BrowserRouter>
      <LanguageProvider>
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
            <Route element={<AppShell />}>
              <Route path="intro" element={<Navigate to="/" replace />} />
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
              <Route element={<Gate roles={['org', 'volunteer', 'new']} />}>
                <Route path="saathi" element={<SaathiPage />} />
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
    </LanguageProvider>
    </BrowserRouter>
  )
}

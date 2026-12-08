import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router'
import { MotionConfig } from 'motion/react'
import { Toaster } from 'sonner'
import { AppProvider, useApp } from './store'
import { Protected, Shell } from './components/shell'
import { ArrowLink, PageTitle } from './components/shared'
import Landing from './pages/landing'
import { Login, Settings } from './pages/accounts'
import { Marketplace, GuideProfile } from './pages/marketplace'
import { GuideDashboard, GuideListing, GuideOnboarding } from './pages/guide'
import { LearnerStart, MatchExplorer } from './pages/learner'
import { SessionRoom } from './pages/session'
import { LearningResults, SessionResults, VerifyCertificate } from './pages/results'
const IntroPage = lazy(() => import('./intro/IntroPage'))
import { OrgDashboard, OrgGroups, OrgPeople, OrgStart } from './pages/organization'
function RouteEffects() {
  const location = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
    const path = location.pathname.split('/').filter(Boolean).at(-1) ?? 'Potential, connected'
    document.title = `SevaSetu — ${path.charAt(0).toUpperCase() + path.slice(1)}`
  }, [location.pathname])
  return null
}
function Notifications() {
  const { data } = useApp()
  return <Toaster richColors theme={data?.theme ?? 'dark'} position="bottom-right" closeButton />
}
function NotFound() {
  return (
    <div className="container not-found">
      <p className="eyebrow">404 · A DIFFERENT DIRECTION</p>
      <PageTitle
        title="A little off the beaten path."
        description="This page isn’t here. Your next possibility still is."
      />
      <div className="row wrap">
        <ArrowLink to="/">Back to the beginning</ArrowLink>
        <Link className="text-link" to="/guides">
          Explore guides ↗
        </Link>
      </div>
    </div>
  )
}
export default function App() {
  return (
    <BrowserRouter>
      <MotionConfig reducedMotion="user">
        <AppProvider>
          <RouteEffects />
          <Routes>
            <Route
              path="intro"
              element={
                <Suspense fallback={null}>
                  <IntroPage />
                </Suspense>
              }
            />
            <Route element={<Shell />}>
              <Route index element={<Landing />} />
              <Route path="login" element={<Login />} />
              <Route path="guides" element={<Marketplace />} />
              <Route path="guides/:id" element={<GuideProfile />} />
              <Route path="verify/:id" element={<VerifyCertificate />} />
              <Route element={<Protected />}>
                <Route path="settings" element={<Settings />} />
                <Route path="session/:id" element={<SessionRoom />} />
                <Route path="results/:sessionId" element={<SessionResults />} />
              </Route>
              <Route element={<Protected role="guide" />}>
                <Route path="guide/onboarding" element={<GuideOnboarding />} />
                <Route path="guide/listing" element={<GuideListing />} />
                <Route path="guide/dashboard" element={<GuideDashboard />} />
              </Route>
              <Route element={<Protected role="learner" />}>
                <Route path="learn/start" element={<LearnerStart />} />
                <Route path="learn/match" element={<MatchExplorer />} />
                <Route path="learn/results" element={<LearningResults />} />
              </Route>
              <Route element={<Protected role="org" />}>
                <Route path="org/start" element={<OrgStart />} />
                <Route path="org/people" element={<OrgPeople />} />
                <Route path="org/match" element={<MatchExplorer organization />} />
                <Route path="org/groups" element={<OrgGroups />} />
                <Route path="org/dashboard" element={<OrgDashboard />} />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
          <Notifications />
        </AppProvider>
      </MotionConfig>
    </BrowserRouter>
  )
}

import { useEffect } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import { Toaster } from 'sonner'
import { LanguageToggle } from '../i18n'
import './onboarding.css'

function HeaderLink() {
  const { pathname } = useLocation()
  if (pathname === '/signup/volunteer')
    return (
      <p className="ob-header-link">
        <span>Here to post projects?</span>{' '}
        <Link to="/signup/organisation">Join as an organisation</Link>
      </p>
    )
  if (pathname === '/signup/organisation')
    return (
      <p className="ob-header-link">
        <span>Looking to volunteer?</span> <Link to="/signup/volunteer">Join as a volunteer</Link>
      </p>
    )
  if (pathname === '/login')
    return (
      <p className="ob-header-link">
        <span>New to SevaSetu?</span> <Link to="/signup">Sign up</Link>
      </p>
    )
  if (pathname === '/signup')
    return (
      <p className="ob-header-link">
        <Link to="/login">Log in</Link>
      </p>
    )
  return null
}

/** Light-theme wrapper and public header/footer for sign-up, log-in and the profile wizards. Sits outside the dark Shell. */
export default function OnboardingLayout() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
    document.title = 'SevaSetu · Volunteering for Uttar Pradesh'
  }, [pathname])
  return (
    <div className="sv-light ob-page">
      <a className="ob-skip" href="#main">
        Skip to content
      </a>
      <header className="ob-header">
        <Link to="/" className="ob-logo" aria-label="SevaSetu home">
          <img src="/logo-dark.png" alt="" width="138" height="29" />
        </Link>
        <div className="ob-header-end">
          <HeaderLink />
          <LanguageToggle />
        </div>
      </header>
      <main id="main" className="ob-main">
        <Outlet />
      </main>
      <footer className="ob-footer">
        <span>© 2026 SevaSetu · Team Strangers · AI Kaushal UC16</span>
        <span>Demo profiles are saved on this device. Messages you send to Saathi are processed by the AI service. AI suggests, you decide.</span>
      </footer>
      <Toaster theme="light" richColors />
    </div>
  )
}

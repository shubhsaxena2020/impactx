import { Link } from 'react-router'
import { ArrowUpRight } from 'lucide-react'
import { useCommunity } from '../community/store'
import { HOME_FOR } from '../community/active'
import { LanguageToggle } from '../i18n'

export default function Nav() {
  const { state } = useCommunity()
  return (
    <header className="ix-nav">
      <div className="ix-wrap">
        <Link to="/" className="ix-brand" aria-label="SevaSetu home">
          <img src="/logo.png" alt="SevaSetu" className="ix-brand-logo" width="163" height="34" />
        </Link>
        <nav aria-label="Primary">
          <a href="#bridge-story">The idea</a>
          <a href="#projects">Projects</a>
          <a href="#agents">Agents at work</a>
          <a href="#how-it-works">How it works</a>
        </nav>
        <LanguageToggle variant="dark" className="ix-lang" />
        {/* Signed in already: go straight back in instead of to the log-in page. */}
        <Link className="ix-nav-cta" to={state.account ? HOME_FOR[state.account] : '/login'}>
          {state.account ? 'Open my dashboard' : 'Enter the demo'} <ArrowUpRight size={15} />
        </Link>
      </div>
    </header>
  )
}

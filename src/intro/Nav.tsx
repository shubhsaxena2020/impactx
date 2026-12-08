import { Link } from 'react-router'
import { ArrowUpRight } from 'lucide-react'

export default function Nav() {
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
        <Link className="ix-nav-cta" to="/login">
          Enter the demo <ArrowUpRight size={15} />
        </Link>
      </div>
    </header>
  )
}

import { Link } from 'react-router'
import { ArrowUpRight } from 'lucide-react'

export default function Nav() {
  return (
    <header className="ix-nav">
      <div className="ix-wrap">
        <Link to="/" className="ix-brand" aria-label="SevaSetu home">
          <svg width="36" height="27" viewBox="0 0 36 27" fill="none" aria-hidden="true">
            <path
              d="M2 23H34M7 23V5M29 23V5M7 8C13 21 23 21 29 8M12 16V23M18 19V23M24 16V23"
              stroke="currentColor"
              strokeWidth="1.6"
            />
            <path d="M15 3L18 0L21 3L18 6Z" fill="#91c9be" />
          </svg>
          <span>SevaSetu</span>
        </Link>
        <nav aria-label="Primary">
          <a href="#service-kit">The idea</a>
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

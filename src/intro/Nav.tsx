import { Link } from 'react-router'

export default function Nav() {
  return (
    <header className="ix-nav">
      <Link to="/" aria-label="SevaSetu home">
        <img src="/logo.png" alt="SevaSetu" />
      </Link>
      <nav className="ix-nav-links" aria-label="Primary">
        <Link to="/projects">Projects</Link>
        <Link to="/org/post">Post a project</Link>
        <Link to="/help">Ask for help</Link>
      </nav>
      <span className="ix-tag">AI Kaushal 2026</span>
    </header>
  )
}

import { StrictMode, Component } from 'react'
import type { ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/poppins/latin-400.css'
import '@fontsource/poppins/latin-500.css'
import '@fontsource/poppins/latin-600.css'
import '@fontsource/poppins/latin-700.css'
import '@fontsource/poppins/latin-800.css'
import '@fontsource/poppins/devanagari-400.css'
import '@fontsource/poppins/devanagari-500.css'
import '@fontsource/poppins/devanagari-600.css'
import '@fontsource/poppins/devanagari-700.css'
import '@fontsource/poppins/devanagari-800.css'
import './index.css'
import './styles/light.css'
import App from './App'
// After a new deploy, an open tab can ask for chunk files that no longer exist.
// Reload once to pick up the new build instead of showing a blank screen.
const CHUNK_RELOAD = 'sevasetu-chunk-reload'
// Forget the guard once this load has run cleanly for a while, so a later deploy can reload again.
setTimeout(() => sessionStorage.removeItem(CHUNK_RELOAD), 15_000)
window.addEventListener('vite:preloadError', (event) => {
  if (sessionStorage.getItem(CHUNK_RELOAD) === location.pathname) return
  sessionStorage.setItem(CHUNK_RELOAD, location.pathname)
  event.preventDefault()
  location.reload()
})
class ErrorBoundary extends Component<{ children: ReactNode }, { error: string }> {
  state = { error: '' }
  static getDerivedStateFromError(error: Error) {
    return { error: error.message }
  }
  render() {
    return this.state.error ? (
      <main className="container not-found" role="alert">
        <h1>Let’s get you back on track.</h1>
        <p>{this.state.error}</p>
        <button className="chip" onClick={() => window.location.reload()}>
          Reload SevaSetu
        </button>
      </main>
    ) : (
      this.props.children
    )
  }
}
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)

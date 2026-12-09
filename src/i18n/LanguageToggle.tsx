import { useLang } from './lang'
import type { Lang } from './lang'
import './i18n.css'

const OPTIONS: Array<{ id: Lang; label: string; short: string; name: string }> = [
  { id: 'en', label: 'English', short: 'EN', name: 'English' },
  { id: 'hi', label: 'हिंदी', short: 'हिं', name: 'हिंदी (Hindi)' },
]

/** Segmented English | हिंदी switch. Never translated itself. */
export function LanguageToggle({
  variant = 'light',
  className = '',
}: {
  variant?: 'light' | 'dark'
  className?: string
}) {
  const { lang, setLang } = useLang()
  return (
    <div
      className={`lang-toggle lang-toggle-${variant} ${className}`.trim()}
      role="group"
      aria-label="Language / भाषा"
      data-no-translate
    >
      {OPTIONS.map((o) => (
        <button
          key={o.id}
          type="button"
          lang={o.id}
          aria-pressed={lang === o.id}
          aria-label={o.name}
          className="lang-toggle-btn"
          onClick={() => setLang(o.id)}
        >
          <span className="lt-full">{o.label}</span>
          <span className="lt-short" aria-hidden="true">{o.short}</span>
        </button>
      ))}
    </div>
  )
}

import { createContext, useContext, useEffect, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { createTranslator } from './translator'
import type { Dict, Translator } from './translator'

export type Lang = 'en' | 'hi'
export const LANG_KEY = 'sevasetu-lang'

const readStored = (): Lang => {
  try {
    return localStorage.getItem(LANG_KEY) === 'hi' ? 'hi' : 'en'
  } catch {
    return 'en'
  }
}

let current: Lang = typeof window === 'undefined' ? 'en' : readStored()
const listeners = new Set<() => void>()
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}
const syncHtml = () => {
  if (typeof document !== 'undefined') document.documentElement.lang = current
}
syncHtml()

export const getLang = () => current
export function setLang(next: Lang) {
  if (next === current) return
  current = next
  try {
    localStorage.setItem(LANG_KEY, next)
  } catch {
    // Private mode: the choice still applies for this visit.
  }
  syncHtml()
  listeners.forEach((l) => l())
}

const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: 'en', setLang })
export const useLang = () => useContext(Ctx)

let dictPromise: Promise<Dict> | null = null
const loadDict = () => (dictPromise ??= import('./hi.json').then((m) => m.default as Dict))
if (current === 'hi') void loadDict()

/** Applies the Hindi dictionary to the whole document while Hindi is selected. */
function useDomTranslation(lang: Lang) {
  useEffect(() => {
    if (lang !== 'hi') return
    let cancelled = false
    let t: Translator | null = null
    void loadDict().then((dict) => {
      if (cancelled) return
      t = createTranslator(dict)
      t.start()
    })
    return () => {
      cancelled = true
      t?.stop()
    }
  }, [lang])
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const lang = useSyncExternalStore(subscribe, getLang, () => 'en' as Lang)
  useDomTranslation(lang)
  return <Ctx.Provider value={{ lang, setLang }}>{children}</Ctx.Provider>
}

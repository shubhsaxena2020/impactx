import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import type { ReactNode, DependencyList } from 'react'
import { api } from '@/api'
import type { Snapshot } from '@/api'
import { toast } from 'sonner'
interface AppContext {
  data: Snapshot | null
  loading: boolean
  error: string
  refresh: () => Promise<void>
  act: <T>(fn: () => Promise<T>, message?: string) => Promise<T | undefined>
  busy: boolean
}
const Context = createContext<AppContext | null>(null)
export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Snapshot | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const refresh = useCallback(async () => {
    try {
      setData(await api.bootstrap())
      setError('')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => {
    void refresh()
  }, [refresh])
  useEffect(() => {
    document.documentElement.classList.toggle('dark', data?.theme !== 'light')
  }, [data?.theme])
  useEffect(() => {
    const refreshOnFocus = () => {
      void refresh()
    }
    window.addEventListener('focus', refreshOnFocus)
    window.addEventListener('storage', refreshOnFocus)
    return () => {
      window.removeEventListener('focus', refreshOnFocus)
      window.removeEventListener('storage', refreshOnFocus)
    }
  }, [refresh])
  const act = useCallback(
    async <T,>(fn: () => Promise<T>, message?: string) => {
      setBusy(true)
      try {
        const value = await fn()
        await refresh()
        if (message) toast.success(message)
        return value
      } catch (e) {
        toast.error((e as Error).message)
        return undefined
      } finally {
        setBusy(false)
      }
    },
    [refresh],
  )
  return (
    <Context.Provider value={{ data, loading, error, refresh, act, busy }}>
      {children}
    </Context.Provider>
  )
}
export function useApp() {
  const c = useContext(Context)
  if (!c) throw new Error('AppProvider is required')
  return c
}
export function useQuery<T>(load: () => Promise<T>, deps: DependencyList = []) {
  const [value, setValue] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    load()
      .then((v) => {
        if (active) setValue(v)
      })
      .catch((e) => {
        if (active) setError((e as Error).message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
    // The caller declares the primitive dependencies of its API request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, revision])
  return { value, loading, error, reload: () => setRevision((n) => n + 1) }
}

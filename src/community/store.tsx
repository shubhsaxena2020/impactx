import { createContext, useContext, useState } from 'react'
import type { ReactNode } from 'react'
import { toast } from 'sonner'
import { freshState } from './seed'
import { clearSavedChats } from '../components/chat-store'
import type { CommunityState } from './types'
const KEY = 'sevasetu-community-v4'
const Context = createContext<{
  state: CommunityState
  update: (fn: (s: CommunityState) => void) => void
  reset: () => void
}>(null!)
export function CommunityProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<CommunityState>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null')
      return saved?.version === 4 ? saved : freshState()
    } catch {
      return freshState()
    }
  })
  function update(fn: (s: CommunityState) => void) {
    const next = structuredClone(state)
    fn(next)
    setState(next)
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      // Storage full or blocked: keep working in memory instead of crashing the screen.
      toast.error('Browser storage is full, so this change could not be saved after you leave.')
    }
  }
  return (
    <Context.Provider
      value={{
        state,
        update,
        reset: () => {
          localStorage.removeItem(KEY)
          clearSavedChats()
          setState(freshState())
        },
      }}
    >
      {children}
    </Context.Provider>
  )
}
export const useCommunity = () => useContext(Context)

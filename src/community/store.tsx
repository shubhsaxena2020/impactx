import { createContext, useContext, useState } from 'react'
import type { ReactNode } from 'react'
import { freshState } from './seed'
import type { CommunityState } from './types'
const KEY = 'sevasetu-community-v3'
const Context = createContext<{
  state: CommunityState
  update: (fn: (s: CommunityState) => void) => void
  reset: () => void
}>(null!)
export function CommunityProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<CommunityState>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null')
      return saved?.version === 3 ? saved : freshState()
    } catch {
      return freshState()
    }
  })
  function update(fn: (s: CommunityState) => void) {
    const next = structuredClone(state)
    fn(next)
    localStorage.setItem(KEY, JSON.stringify(next))
    setState(next)
  }
  return (
    <Context.Provider
      value={{
        state,
        update,
        reset: () => {
          localStorage.removeItem(KEY)
          setState(freshState())
        },
      }}
    >
      {children}
    </Context.Provider>
  )
}
export const useCommunity = () => useContext(Context)

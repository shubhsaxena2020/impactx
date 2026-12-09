import { createContext, useContext } from 'react'

export type PanelId = 'messages' | 'notifications' | 'help' | 'search'

export const ShellContext = createContext<{
  open: (panel: PanelId) => void
  root: HTMLElement | null
}>({
  open: () => {},
  root: null,
})
export const useShell = () => useContext(ShellContext)

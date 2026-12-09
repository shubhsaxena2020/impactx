import { freshState } from '../community/seed'
import type { CommunityState } from '../community/types'
import type { HarnessRole, ToolCtx } from './tools'

/** A fake ctx: update applies to a structuredClone, like the real store does. */
export function make(role: HarnessRole, tweak?: (s: CommunityState) => void) {
  const box = { state: freshState() }
  box.state.account = role === 'org' ? 'org' : 'volunteer'
  tweak?.(box.state)
  const navigated: string[] = []
  const ctx: ToolCtx = {
    role,
    get state() {
      return box.state
    },
    update(fn) {
      const next = structuredClone(box.state)
      fn(next)
      box.state = next
    },
    navigate: (p) => navigated.push(p),
  }
  return { box, ctx, navigated }
}

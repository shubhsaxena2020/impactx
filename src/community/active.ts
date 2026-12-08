import type { CommunityState } from './types'

/** The seeded "New volunteer" demo record. Signed-up volunteers get their own record. */
export const DEMO_NEW_VOLUNTEER = 59

/** Index of the volunteer record the current account acts as. */
export function volunteerIndex(s: Pick<CommunityState, 'account' | 'activeVolunteerIndex' | 'volunteers'>) {
  if (s.account !== 'new') return 0
  const i = s.activeVolunteerIndex
  return i !== undefined && s.volunteers[i] ? i : DEMO_NEW_VOLUNTEER
}

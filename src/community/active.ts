import type { CommunityState } from './types'

/** The seeded "New volunteer" demo record. Signed-up volunteers get their own record. */
export const DEMO_NEW_VOLUNTEER = 59

/** Index of the volunteer record the current account acts as. */
export function volunteerIndex(s: Pick<CommunityState, 'account' | 'activeVolunteerIndex' | 'volunteers'>) {
  if (s.account !== 'new') return 0
  const i = s.activeVolunteerIndex
  return i !== undefined && s.volunteers[i] ? i : DEMO_NEW_VOLUNTEER
}

/** Where each signed-in role lands. */
export const HOME_FOR: Record<NonNullable<CommunityState['account']>, string> = {
  org: '/org/dashboard',
  volunteer: '/volunteer/dashboard',
  new: '/volunteer/dashboard',
  community: '/help',
}
export const ROLE_NAME: Record<NonNullable<CommunityState['account']>, string> = {
  org: 'an organisation',
  volunteer: 'a volunteer',
  new: 'a volunteer',
  community: 'a community member',
}

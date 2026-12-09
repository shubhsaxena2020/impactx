import { eligible } from './engine'
import type { Assignment, CommunityState } from './types'
export function validatePlace(
  s: CommunityState,
  a: Pick<Assignment, 'projectId' | 'volunteerId' | 'roleId' | 'shiftId'>,
  ignoreId?: string,
) {
  const p = s.projects.find((p) => p.id === a.projectId),
    v = s.volunteers.find((v) => v.id === a.volunteerId),
    r = p?.roles.find((r) => r.id === a.roleId),
    shift = p?.shifts.find((t) => t.id === a.shiftId)
  if (
    !p ||
    !v ||
    !r ||
    !shift ||
    !['recruiting', 'staffed', 'in progress'].includes(p.status) ||
    !eligible(v, p, r, shift).ok
  )
    throw new Error(
      'This role or shift does not meet your safety, skills or availability requirements.',
    )
  const active = s.assignments.filter(
    (x) => x.id !== ignoreId && ['accepted', 'invited'].includes(x.status),
  )
  if (
    active.filter((x) => x.projectId === p.id && x.roleId === r.id && x.shiftId === shift.id)
      .length >= r.count
  )
    throw new Error('This role is full for that shift.')
  if (
    active.some((x) => {
      if (x.volunteerId !== v.id) return false
      const t = s.projects.find((p) => p.id === x.projectId)?.shifts.find((t) => t.id === x.shiftId)
      return t && t.date === shift.date && t.start < shift.end && shift.start < t.end
    })
  )
    throw new Error('This volunteer already has an overlapping shift.')
  return { p, v, r, shift }
}
export function refreshStatus(s: CommunityState, projectId: string) {
  const p = s.projects.find((p) => p.id === projectId)
  if (!p || ['completed', 'in progress'].includes(p.status)) return
  p.status = p.shifts.every((t) =>
    p.roles.every(
      (r) =>
        s.assignments.filter(
          (a) =>
            a.projectId === p.id &&
            a.shiftId === t.id &&
            a.roleId === r.id &&
            a.status === 'accepted',
        ).length >= r.count,
    ),
  )
    ? 'staffed'
    : 'recruiting'
}
export function applyForShift(
  s: CommunityState,
  projectId: string,
  volunteerId: string,
  roleId: string,
  shiftId: string,
) {
  validatePlace(s, { projectId, volunteerId, roleId, shiftId })
  if (
    s.assignments.some(
      (a) =>
        a.projectId === projectId &&
        a.volunteerId === volunteerId &&
        a.shiftId === shiftId &&
        a.status !== 'declined',
    )
  )
    throw new Error('You already applied or received an invite for this shift.')
  s.assignments.push({
    id: crypto.randomUUID(),
    projectId,
    volunteerId,
    roleId,
    shiftId,
    status: 'applied',
  })
  s.notices.push({
    id: crypto.randomUUID(),
    recipient: 'org',
    text: 'A volunteer applied to your project.',
    href: `/org/team/${projectId}`,
  })
}
export function confirmApplication(s: CommunityState, id: string) {
  const a = s.assignments.find((a) => a.id === id)
  if (!a || a.status !== 'applied') throw new Error('Application not awaiting confirmation.')
  validatePlace(s, a, a.id)
  a.status = 'accepted'
  refreshStatus(s, a.projectId)
  s.notices.push({
    id: crypto.randomUUID(),
    recipient: a.volunteerId,
    text: 'Your project application was confirmed.',
    href: '/volunteer/dashboard',
  })
}
export function declineApplication(s: CommunityState, id: string) {
  const a = s.assignments.find((a) => a.id === id)
  if (!a || a.status !== 'applied') throw new Error('Application not awaiting a reply.')
  a.status = 'declined'
  s.notices.push({
    id: crypto.randomUUID(),
    recipient: a.volunteerId,
    text: 'An organisation could not confirm your application this time.',
    href: '/volunteer/commitments',
  })
}
export function respondToInvite(
  s: CommunityState,
  id: string,
  volunteerId: string,
  accept: boolean,
) {
  const a = s.assignments.find((a) => a.id === id)
  if (!a || a.volunteerId !== volunteerId || a.status !== 'invited')
    throw new Error('This invitation is not awaiting your response.')
  if (accept) validatePlace(s, a, a.id)
  a.status = accept ? 'accepted' : 'declined'
  refreshStatus(s, a.projectId)
  s.notices.push({
    id: crypto.randomUUID(),
    recipient: 'org',
    text: `A volunteer ${accept ? 'accepted' : 'declined'} an invitation.`,
    href: `/org/team/${a.projectId}`,
  })
}
export function checkIn(s: CommunityState, id: string, volunteerId?: string) {
  const a = s.assignments.find((a) => a.id === id)
  if (!a || a.status !== 'accepted' || (volunteerId && a.volunteerId !== volunteerId))
    throw new Error('Only a confirmed volunteer can check in for this shift.')
  const p = s.projects.find((p) => p.id === a.projectId)!
  if (p.status === 'completed') throw new Error('Service hours are already finalised.')
  const shift = p.shifts.find((t) => t.id === a.shiftId)!
  const v = s.volunteers.find((v) => v.id === a.volunteerId)!
  const role = p.roles.find((r) => r.id === a.roleId)!
  if (!eligible(v, p, role, shift).ok)
    throw new Error('Safety requirements changed; organisation review required.')
  a.checkedIn = true
  a.attendedHours = shift.hours
  p.status = 'in progress'
}
export function confirmImpact(
  s: CommunityState,
  projectId: string,
  summary?: { peopleReached: number; notes: string; nextTime: string },
) {
  const p = s.projects.find((p) => p.id === projectId)
  if (!p) throw new Error('Project not found.')
  if (p.status === 'completed') return
  const seen = new Set<string>()
  const totals = new Map<string, number>()
  for (const a of s.assignments) {
    if (a.projectId !== projectId || a.status !== 'accepted' || !a.checkedIn) continue
    const shift = p.shifts.find((t) => t.id === a.shiftId)
    const key = a.volunteerId + ':' + a.shiftId
    if (!shift || seen.has(key)) continue
    seen.add(key)
    totals.set(
      a.volunteerId,
      (totals.get(a.volunteerId) ?? 0) +
        Math.max(0, Math.min(a.attendedHours ?? shift.hours, shift.hours)),
    )
  }
  if (![...totals.values()].some((n) => n > 0))
    throw new Error('Check in at least one confirmed volunteer before issuing service hours.')
  for (const [volunteerId, hours] of totals) {
    if (
      !hours ||
      s.certificates.some((c) => c.projectId === projectId && c.volunteerId === volunteerId)
    )
      continue
    const v = s.volunteers.find((v) => v.id === volunteerId)!
    v.confirmedHours += hours
    const id = `SS-${projectId.replace('project-', '')}-${volunteerId.replace('volunteer-', '')}`
    s.certificates.push({
      id,
      projectId,
      volunteerId,
      organisationId: p.organisationId,
      hours,
      issuedAt: new Date().toISOString().slice(0, 10),
    })
    s.notices.push({
      id: crypto.randomUUID(),
      recipient: volunteerId,
      text: `${hours} service hours confirmed. Certificate issued.`,
      href: `/verify/${id}`,
    })
  }
  if (summary)
    p.impact = {
      peopleReached: summary.peopleReached,
      notes: summary.notes,
      nextTime: summary.nextTime,
    }
  p.status = 'completed'
}
export function serviceCsv(s: CommunityState, projectId: string) {
  const quote = (value: string | number) => {
    let text = String(value)
    if (/^[=+@-]/.test(text)) text = "'" + text
    return '"' + text.replaceAll('"', '""') + '"'
  }
  const rows = [
    [
      'Certificate',
      'Volunteer',
      'Project',
      'Organisation',
      'Confirmed hours',
      'Issued on',
      'People reached (organiser-reported)',
      'Organiser notes',
      'Next time',
    ],
    ...s.certificates
      .filter((c) => c.projectId === projectId)
      .map((c) => [
        c.id,
        s.volunteers.find((v) => v.id === c.volunteerId)?.name ?? '',
        s.projects.find((p) => p.id === projectId)?.title ?? '',
        s.organisations.find((o) => o.id === c.organisationId)?.name ?? '',
        c.hours,
        c.issuedAt,
        s.projects.find((p) => p.id === projectId)?.impact?.peopleReached ?? 0,
        s.projects.find((p) => p.id === projectId)?.impact?.notes ?? '',
        s.projects.find((p) => p.id === projectId)?.impact?.nextTime ?? '',
      ]),
  ]
  return rows.map((row) => row.map(quote).join(',')).join('\r\n')
}
export function inviteVolunteer(
  s: CommunityState,
  projectId: string,
  volunteerId: string,
  roleId: string,
  shiftId: string,
) {
  const { p, shift } = validatePlace(s, { projectId, volunteerId, roleId, shiftId })
  if (
    s.assignments.some(
      (a) =>
        a.projectId === projectId &&
        a.volunteerId === volunteerId &&
        a.shiftId === shiftId &&
        a.status !== 'declined',
    )
  )
    throw new Error('This volunteer already has an application or invite for this shift.')
  s.assignments.push({
    id: crypto.randomUUID(),
    projectId,
    volunteerId,
    roleId,
    shiftId,
    status: 'invited',
  })
  s.notices.push({
    id: crypto.randomUUID(),
    recipient: volunteerId,
    text: `Invitation: ${p.title}, ${shift.date}`,
    href: '/volunteer/dashboard',
  })
}

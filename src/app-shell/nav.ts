import {
  Award,
  BriefcaseBusiness,
  CalendarCheck,
  FolderKanban,
  HandHeart,
  House,
  MessageSquare,
  PlusCircle,
  Search,
  Sparkles,
  Users,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { AccountRole } from '../community/types'
import type { PanelId } from './shell-context'

export interface NavItem {
  id: string
  label: string
  icon: LucideIcon
  to?: string
  panel?: PanelId
  match?: string[]
  mobile?: boolean
}

const search: NavItem = { id: 'search', label: 'Search', icon: Search, panel: 'search' }
const saathi: NavItem = {
  id: 'saathi',
  label: 'Saathi',
  icon: Sparkles,
  panel: 'saathi',
  mobile: true,
}

export function navFor(role: AccountRole): NavItem[] {
  if (role === 'org')
    return [
      { id: 'home', label: 'Home', icon: House, to: '/org/dashboard', mobile: true },
      { id: 'post', label: 'Post a project', icon: PlusCircle, to: '/org/post', mobile: true },
      {
        id: 'projects',
        label: 'Projects',
        icon: FolderKanban,
        to: '/org/projects',
        match: ['/org/project'],
        mobile: true,
      },
      { id: 'team', label: 'Team', icon: Users, to: '/org/team', mobile: true },
      saathi,
    ]
  if (role === 'community')
    return [
      { id: 'home', label: 'Home', icon: House, to: '/community', mobile: true },
      { id: 'help', label: 'Ask for help', icon: HandHeart, to: '/help', mobile: true },
    ]
  return [
    search,
    { id: 'home', label: 'Home', icon: House, to: '/volunteer/dashboard', mobile: true },
    { id: 'messages', label: 'Messages', icon: MessageSquare, panel: 'messages', mobile: true },
    {
      id: 'opps',
      label: 'Opportunities',
      icon: BriefcaseBusiness,
      to: '/projects',
      match: ['/volunteer/match'],
      mobile: true,
    },
    {
      id: 'commit',
      label: 'Commitments',
      icon: CalendarCheck,
      to: '/volunteer/commitments',
      match: ['/check-in'],
      mobile: true,
    },
    {
      id: 'certs',
      label: 'Certificates',
      icon: Award,
      to: '/volunteer/certificates',
      match: ['/verify'],
    },
    saathi,
  ]
}

export function isActive(item: NavItem, pathname: string) {
  return [item.to, ...(item.match ?? [])].some(
    (p) => p && (pathname === p || pathname.startsWith(p + '/')),
  )
}

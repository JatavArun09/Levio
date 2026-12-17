import { Fragment, Suspense, useCallback, useEffect, useState } from 'react'
import type { ComponentType } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { getData } from '../api/client'
import type { LeaveRequest } from '../api/types'
import { useAuth } from '../auth/useAuth'
import {
  IconBuilding,
  IconCalendar,
  IconCheckSquare,
  IconClipboard,
  IconGift,
  IconHome,
  IconLogout,
  IconMenu,
  IconSend,
  IconShield,
  IconUser,
  IconUsers,
  IconWallet,
  IconX,
} from './Icons'
import type { CalendarSettings } from './useCalendar'
import { ErrorAlert } from '../lib/form'
import { LoadingPane } from './ui'
import { ThemeToggle } from './ThemeToggle'
import { initials } from './format'

type Role = 'Employee' | 'Manager' | 'HRAdmin'

interface NavItem {
  to: string
  label: string
  icon: ComponentType<{ size?: number; className?: string }>
  /** Roles that may see this item. Omitted = visible to every signed-in user. */
  roles?: Role[]
  end?: boolean
  badge?: number
}

interface NavSection {
  label: string
  items: NavItem[]
}

const MANAGER_ROLES: Role[] = ['Manager', 'HRAdmin']
const HR_ROLES: Role[] = ['HRAdmin']

// Navigation mirrors the route guards in App.tsx and the authorization
// policies on the API — an entry is only shown when the user can open it.
const NAV: NavSection[] = [
  {
    label: 'Workspace',
    items: [
      { to: '/', label: 'Dashboard', icon: IconHome, end: true },
      { to: '/requests', label: 'My Requests', icon: IconClipboard },
      { to: '/team', label: 'Team', icon: IconUsers, roles: MANAGER_ROLES },
      { to: '/approvals', label: 'Approvals', icon: IconCheckSquare, roles: MANAGER_ROLES },
      { to: '/settings/delegates', label: 'Delegates', icon: IconSend, roles: MANAGER_ROLES },
    ],
  },
  {
    label: 'Information',
    items: [
      { to: '/balances', label: 'Balances', icon: IconWallet },
      { to: '/holidays', label: 'Holidays', icon: IconGift },
      { to: '/profile', label: 'Profile', icon: IconUser },
    ],
  },
  {
    label: 'Administration',
    items: [
      { to: '/settings/org', label: 'Organization', icon: IconBuilding, roles: HR_ROLES },
      { to: '/settings/employees', label: 'Employees', icon: IconUsers, roles: HR_ROLES },
      { to: '/settings/approval-rules', label: 'Approval Rules', icon: IconShield, roles: HR_ROLES },
      { to: '/settings/leave-types', label: 'Leave Types', icon: IconCalendar, roles: HR_ROLES },
    ],
  },
]

const TITLES: Record<string, { title: string; sub: string }> = {
  '/': { title: 'Dashboard', sub: 'Your leave overview at a glance' },
  '/requests': { title: 'My Requests', sub: 'Create and track your leave applications' },
  '/team': { title: 'Team', sub: 'Balances and status for your team' },
  '/approvals': { title: 'Approvals', sub: 'Review your team’s pending requests' },
  '/balances': { title: 'Balances', sub: 'Allocated, used and available days' },
  '/holidays': { title: 'Holidays', sub: 'Company holiday calendar' },
  '/profile': { title: 'Profile', sub: 'Manage your personal information' },
  '/settings/org': { title: 'Organization', sub: 'Manage organization profile and departments' },
  '/settings/employees': { title: 'Employees', sub: 'Manage employee accounts and status' },
  '/settings/approval-rules': { title: 'Approval Rules', sub: 'Route requests by leave type and duration' },
  '/settings/leave-types': { title: 'Leave Types', sub: 'Configure the leave types employees can request' },
  '/settings/delegates': { title: 'Delegates', sub: 'Assign delegates for leave approvals' },
}

export function Layout() {
  const { user, isManager, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const needsCalendar = ['/', '/requests', '/team', '/balances', '/holidays', '/settings/delegates']
    .includes(location.pathname.toLowerCase().replace(/\/+$/, '') || '/')
  const [calendar, setCalendar] = useState<CalendarSettings>()
  const [calendarError, setCalendarError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let cancelled = false
    const load = () => getData<CalendarSettings>('/api/v1/leave-calendar')
      .then(({ data }) => {
        if (!data.today || !Number.isInteger(data.yearStartMonth) || data.yearStartMonth < 1 ||
            data.yearStartMonth > 12 || !Array.isArray(data.configuredHolidays)) {
          throw new Error('The leave calendar could not be read. Please try again.')
        }
        if (!cancelled) { setCalendar(data); setCalendarError('') }
      })
      .catch(err => { if (!cancelled) setCalendarError(err.message) })
    void load()
    const timer = window.setInterval(load, 15 * 60 * 1000)
    return () => { cancelled = true; window.clearInterval(timer) }
  }, [attempt])

  const [pendingApprovals, setPendingApprovals] = useState<number>(0)

  const refreshPendingCount = useCallback(() => {
    if (!isManager) return
    getData<LeaveRequest[]>('/api/v1/leave-requests/pending?pageNumber=1&pageSize=1')
      .then((res) => setPendingApprovals(res.meta?.totalCount ?? res.data.length))
      .catch(() => {})
  }, [isManager])

  useEffect(() => {
    refreshPendingCount()
  }, [refreshPendingCount])

  useEffect(() => {
    const handler = () => refreshPendingCount()
    window.addEventListener('levio:approvals-changed', handler)
    return () => window.removeEventListener('levio:approvals-changed', handler)
  }, [refreshPendingCount])

  useEffect(() => {
    if (!open) return
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', close)
    return () => document.removeEventListener('keydown', close)
  }, [open])

  const userRoles = user?.roles ?? []
  const canView = (item: NavItem) =>
    !item.roles || item.roles.some((role) => userRoles.includes(role))

  const meta =
    TITLES[location.pathname] ??
    (location.pathname.startsWith('/requests/')
      ? { title: 'Request Details', sub: 'Leave request overview and actions' }
      : { title: 'Levio', sub: '' })

  const handleLogout = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  const nav = (
    <>
      <div className="brand">
        <img src="/favicon.svg" width="39" height="39" alt="" />
        <div>
          <div className="brand-name">Levio</div>
          <div className="brand-tag">Leave management</div>
        </div>
        {open && <button className="icon-btn" onClick={() => setOpen(false)} aria-label="Close menu"><IconX /></button>}
      </div>
      <nav className="nav" aria-label="Main">
        {NAV.map((section) => {
          const items = section.items.filter(canView)
          if (items.length === 0) return null
          return (
            <Fragment key={section.label}>
              <div className="nav-label">{section.label}</div>
              {items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
                  onClick={() => setOpen(false)}
                >
                  <item.icon size={18} />
                  <span>{item.label}</span>
                  {item.to === '/approvals' && pendingApprovals > 0 && (
                    <span className="nav-badge" aria-label={`${pendingApprovals} pending approvals`}>
                      {pendingApprovals > 99 ? '99+' : pendingApprovals}
                    </span>
                  )}
                </NavLink>
              ))}
            </Fragment>
          )
        })}
      </nav>
      <div className="sidebar-user">
        <Link to="/profile" className="avatar" title="View profile" onClick={() => setOpen(false)}>
          {initials(user?.fullName || '?')}
        </Link>
        <Link to="/profile" className="meta" onClick={() => setOpen(false)}>
          <div className="name">{user?.fullName}</div>
          <div className="role">{userRoles.join(' · ') || 'Employee'}</div>
        </Link>
        <button className="icon-btn" onClick={handleLogout} title="Sign out" aria-label="Sign out">
          <IconLogout size={17} />
        </button>
      </div>
    </>
  )

  return (
    <div className="app-shell">
      {open && <div className="sidebar-overlay" onClick={() => setOpen(false)} />}
      <aside id="navigation" className={`sidebar${open ? ' open' : ''}`}>{nav}</aside>
      <div className="main">
        <header className="topbar">
          <button className="icon-btn menu-toggle" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open} aria-controls="navigation">
            <IconMenu size={19} />
          </button>
          <div>
            <div className="page-title">{meta.title}</div>
            <div className="page-sub">{meta.sub}</div>
          </div>
          <div className="spacer" />
          <div className="date-chip">
            <IconCalendar size={14} />
            {new Date().toLocaleDateString('en-GB', {
              weekday: 'short',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </div>
          <ThemeToggle />
          <Link
            to="/profile"
            className="avatar topbar-avatar"
            title={`${user?.fullName || ''} (${user?.email || ''})`}
          >
            {initials(user?.fullName || '?')}
          </Link>

        </header>
        <main className="content">
          {needsCalendar && calendarError && <ErrorAlert message={calendarError} onRetry={() => { setCalendarError(''); setAttempt(n => n + 1) }} />}
          {calendar || !needsCalendar
            ? <Suspense fallback={<LoadingPane />}><Outlet context={calendar} /></Suspense>
            : !calendarError && <LoadingPane label="Loading your workspace…" />}
        </main>
      </div>
    </div>
  )
}

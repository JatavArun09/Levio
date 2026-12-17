import { useCalendar } from '../components/useCalendar'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getData } from '../api/client'
import type { Holiday, LeaveBalance, LeaveRequest } from '../api/types'
import { useAuth } from '../auth/useAuth'
import {
  IconCheck,
  IconCheckSquare,
  IconClipboard,
  IconClock,
  IconGift,
  IconPlus,
  IconSend,
  IconSparkles,
  IconWallet,
} from '../components/Icons'
import { EmptyState, LoadingPane, StatusBadge } from '../components/ui'
import { ErrorAlert } from '../lib/form'
import { formatDate, formatRange, leaveCodeOf, pluralDays } from '../components/format'

interface DashboardData {
  balances: LeaveBalance[]
  recent: LeaveRequest[]
  pendingCount: number
  approvalQueue: LeaveRequest[]
  approvalTotalCount: number
  upcomingHolidays: Holiday[] | null
}

export function DashboardPage() {
  const { currentYear: year, today } = useCalendar()
  const { user, isManager } = useAuth()
  const [data, setData] = useState<DashboardData | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const [balances, recent, pending, queue, holidays] = await Promise.all([
          getData<LeaveBalance[]>(`/api/v1/leave-balances?year=${year}`),
          getData<LeaveRequest[]>('/api/v1/leave-requests?pageNumber=1&pageSize=5'),
          getData<LeaveRequest[]>(`/api/v1/leave-requests?pageNumber=1&pageSize=1&status=Pending`),
          isManager
            ? getData<LeaveRequest[]>('/api/v1/leave-requests/pending?pageNumber=1&pageSize=4')
            : Promise.resolve({ data: [] as LeaveRequest[], meta: null }),
          getData<Holiday[]>(`/api/v1/holidays?year=${year}`).catch(() => null),
        ])
        if (cancelled) return
        setData({
          balances: balances.data,
          recent: recent.data,
          pendingCount: pending.meta?.totalCount ?? 0,
          approvalQueue: queue.data,
          approvalTotalCount: queue.meta?.totalCount ?? queue.data.length,
          upcomingHolidays: holidays?.data.filter((h) => h.date >= today).slice(0, 3) ?? null,
        })
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load dashboard.')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [isManager, attempt, today, year])

  if (error) {
    return <ErrorAlert message={error} onRetry={() => { setError(null); setAttempt(n => n + 1) }} />
  }
  if (!data) return <LoadingPane label="Loading your dashboard…" />

  // Working from home uses its own allocation and is not time off.
  const timeOff = data.balances.filter(b => b.code !== 'WFH')
  const totalAvailable = timeOff.reduce((sum, b) => sum + b.availableDays, 0)
  const totalUsed = timeOff.reduce((sum, b) => sum + b.usedDays, 0)
  const totalAllocated = timeOff.reduce((sum, b) => sum + b.allocatedDays, 0)
  const pendingMine = data.pendingCount
  const totalReserved = timeOff.reduce((sum, b) => sum + b.pendingDays, 0)

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  const stats = [
    {
      tint: 'tint-indigo',
      icon: <IconWallet size={19} />,
      value: totalAvailable.toFixed(totalAvailable % 1 ? 1 : 0),
      label: 'Days available',
      note: `of ${totalAllocated} allocated this leave year`,
    },
    {
      tint: 'tint-emerald',
      icon: <IconCheck size={19} />,
      value: totalUsed.toFixed(totalUsed % 1 ? 1 : 0),
      label: 'Days used',
      note: pluralDays(totalReserved) + ' reserved',
    },
    {
      tint: 'tint-amber',
      icon: <IconClock size={19} />,
      value: pendingMine,
      label: 'Awaiting approval',
      note: pendingMine ? 'Pending review' : 'No pending requests',
    },
    ...(isManager
      ? [
          {
            tint: 'tint-violet',
            icon: <IconCheckSquare size={19} />,
            value: data.approvalTotalCount,
            label: 'Needs your decision',
            note: data.approvalTotalCount ? 'Oldest request shown first' : 'Your queue is clear',
          },
        ]
      : []),
  ]

  return (
    <>
      <div className="hero">
        <h1>
          {greeting}, {user?.preferredName || user?.fullName?.split(' ')[0]}.
        </h1>
        <p>
          You have <strong>{pluralDays(totalAvailable)}</strong> available this leave year and{' '}
          {pendingMine > 0
            ? `${pendingMine} request${pendingMine > 1 ? 's' : ''} waiting for approval.`
            : 'no requests waiting for approval.'}
        </p>
        <div className="hero-actions">
          <Link to="/requests?new" className="btn btn-glass">
            <IconPlus size={16} /> Request leave
          </Link>
          <Link to="/balances" className="btn btn-glass">
            <IconWallet size={16} /> View balances
          </Link>
        </div>
      </div>

      <div className="stats-grid">
        {stats.map((s, i) => (
          <div className="stat" key={s.label} style={{ animationDelay: `${i * 60}ms` }}>
            <div className={`stat-icon ${s.tint}`}>{s.icon}</div>
            <div className="stat-value">{s.value}</div>
            <div className="stat-label">{s.label}</div>
            <div className="stat-note">{s.note}</div>
          </div>
        ))}
      </div>

      <div className="grid-main">
        <div className="dashboard-column">
          <div className="card card-pad">
            <div className="section-head">
              <div className="card-title">
                <IconWallet size={17} /> Leave balance overview
              </div>
              <Link to="/balances" className="btn btn-ghost btn-sm">
                Details
              </Link>
            </div>
            {!data.balances.some(b => b.allocatedDays > 0) ? (
              <EmptyState
                icon={<IconWallet size={24} />}
                title="No allocations yet"
                message="HR has not allocated leave balances for you this year. Once allocated, your usage will appear here."
              />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                {data.balances.map((b) => {
                  const usedPct = b.allocatedDays ? ((b.usedDays + b.pendingDays) / b.allocatedDays) * 100 : 0
                  return (
                    <div key={b.leaveTypeId}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', marginBottom: 7, gap: 10 }}>
                        <span className="type-pill">
                          <span className={`type-dot dot-${b.code}`} />
                          {b.leaveType}
                        </span>
                        <span className="muted">
                          <b style={{ color: 'var(--text)' }}>{b.availableDays}</b> free · {b.usedDays} used ·{' '}
                          {b.pendingDays} pending
                        </span>
                      </div>
                      <div className="progress">
                        <i className={usedPct > 85 ? 'warn' : ''} style={{ width: `${Math.min(usedPct, 100)}%` }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
          <div className="card card-pad">
            <div className="section-head">
              <div className="card-title">
                <IconClipboard size={17} /> Recent activity
              </div>
              <Link to="/requests" className="btn btn-ghost btn-sm">
                All requests
              </Link>
            </div>
            {data.recent.length === 0 ? (
              <EmptyState
                icon={<IconSparkles size={24} />}
                title="No requests yet"
                message="Your leave applications will appear here once you create the first one."
                action={
                  <Link to="/requests?new" className="btn btn-primary btn-sm">
                    <IconSend size={14} /> Request leave
                  </Link>
                }
              />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {data.recent.map((r) => (
                  <Link
                    key={r.id}
                    to={`/requests/${r.id}`}
                    className="activity-row"
                  >
                    <span className={`type-dot dot-${leaveCodeOf(r)}`} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 650, fontSize: 13.5 }}>{r.leaveType}</div>
                      <div className="muted">{formatRange(r.startDate, r.endDate)}</div>
                    </div>
                    <span className="muted">{pluralDays(r.numberOfDays)}</span>
                    <StatusBadge status={r.status} />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="dashboard-column">
          {isManager && (
            <div className="card card-pad">
              <div className="section-head">
                <div className="card-title">
                  <IconCheckSquare size={17} /> Awaiting your decision
                </div>
                <Link to="/approvals" className="btn btn-ghost btn-sm">
                  Open queue
                </Link>
              </div>
              {data.approvalQueue.length === 0 ? (
                <div className="muted" style={{ padding: '6px 0 2px' }}>
                  All caught up — no pending requests in your queue.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {data.approvalQueue.map((r) => (
                    <Link
                      key={r.id}
                      to={`/requests/${r.id}`}
                      className="queue-row"
                    >
                      <span className={`type-dot dot-${leaveCodeOf(r)}`} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 650, fontSize: 13.5 }}>{r.employeeName || `Employee #${r.userId}`}</div>
                        <div className="muted">{formatRange(r.startDate, r.endDate)}</div>
                      </div>
                      <span className="muted">{pluralDays(r.numberOfDays)}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="card card-pad">
            <div className="section-head">
              <div className="card-title">
                <IconGift size={17} /> Upcoming holidays
              </div>
              <Link to="/holidays" className="btn btn-ghost btn-sm">
                Calendar
              </Link>
            </div>
            {!data.upcomingHolidays ? <div className="muted">Could not load holidays. Open the calendar to retry.</div> : data.upcomingHolidays.length === 0 ? (
              <div className="muted" style={{ padding: '4px 0' }}>
                No remaining holidays in this leave year.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {data.upcomingHolidays.map((h) => (
                  <div key={h.id} className="holiday-mini">
                    <span className="holiday-mini-date">{formatDate(h.date)}</span>
                    <span className="holiday-mini-name">{h.name}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  )
}

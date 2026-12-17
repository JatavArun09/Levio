import { useCalendar } from '../components/useCalendar'
import { useCallback, useEffect, useState } from 'react'
import { listTeamMembers, type TeamMember } from '../api/client'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/useAuth'
import { IconChevronLeft, IconChevronRight, IconSearch, IconUsers } from '../components/Icons'
import { EmptyState, LoadingPane } from '../components/ui'
import { ErrorAlert } from '../lib/form'
import { initials } from '../components/format'

export function TeamPage() {
  const { isManager } = useAuth()
  const { currentYear } = useCalendar()
  const [year, setYear] = useState(currentYear)
  const [members, setMembers] = useState<TeamMember[] | null>(null)
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setBusy(true)
    setError(null)
    try {
      const data = await listTeamMembers(year)
      setMembers(data)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load team members.')
    } finally {
      setBusy(false)
    }
  }, [year])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load()
  }, [load])

  if (!isManager) return null

  if (error) {
    return <ErrorAlert message={error} onRetry={load} />
  }
  if (busy && !members) return <LoadingPane label="Loading team…" />
  if (!members) return null

  const q = search.trim().toLowerCase()
  const filtered = q
    ? members.filter((m) =>
        m.fullName.toLowerCase().includes(q) ||
        m.employeeCode.toLowerCase().includes(q) ||
        m.departmentName.toLowerCase().includes(q),
      )
    : members

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Team</h1>
          <div className="sub">
            {members.length === 0
              ? 'No team members found.'
              : `${members.length} team member${members.length === 1 ? '' : 's'} in leave year ${year}`}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          {members.length > 0 && (
            <div className="search-box">
              <IconSearch size={15} />
              <input
                type="search"
                placeholder="Search name, code, dept…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          )}
          <div className="year-nav">
            <button className="icon-btn" onClick={() => setYear((y) => y - 1)} aria-label="Previous year">
              <IconChevronLeft size={16} />
            </button>
            <span className="y">{year}</span>
            <button className="icon-btn" onClick={() => setYear((y) => y + 1)} aria-label="Next year">
              <IconChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      <div className="card">
        {members.length === 0 ? (
          <EmptyState
            icon={<IconUsers size={24} />}
            title="No team members"
            message="No employees found in your department for this leave year."
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<IconSearch size={24} />}
            title="No matching team members"
            message="Try adjusting your search filter."
          />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Department</th>
                  <th>Status</th>
                  <th>Allocated</th>
                  <th>Used</th>
                  <th>Available</th>
                  <th>Breakdown</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((m) => {
                  const totalAllocated = m.balances.reduce((s, b) => s + b.allocated, 0)
                  const totalUsed = m.balances.reduce((s, b) => s + b.used, 0)
                  const totalAvailable = m.balances.reduce((s, b) => s + b.remaining, 0)
                  return (
                    <tr key={m.id}>
                      <td>
                        <div className="person-cell">
                          <div className="avatar avatar-sm">{initials(m.fullName)}</div>
                          <div>
                            <div style={{ fontWeight: 650 }}>{m.fullName}</div>
                            <div className="muted" style={{ fontSize: 12 }}>{m.employeeCode}</div>
                          </div>
                        </div>
                      </td>
                      <td>{m.departmentName || '—'}</td>
                      <td>
                        <span className={`badge ${m.isActive ? 'badge-approved' : 'badge-cancelled'}`}>
                          {m.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="num">{totalAllocated}</td>
                      <td className="num">{totalUsed}</td>
                      <td className="num">
                        <b style={{ color: totalAvailable < 0 ? 'var(--danger)' : 'var(--text)' }}>
                          {totalAvailable}
                        </b>
                      </td>
                      <td>
                        <div className="pill-row">
                          {m.balances.map((b) => (
                            <span key={b.leaveTypeId} className="mini-pill" title={`${b.leaveType}: ${b.remaining} remaining of ${b.allocated}`}>
                              <span className={`type-dot dot-${b.code}`} />
                              {b.code}: <b>{b.remaining}</b>
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  )
}

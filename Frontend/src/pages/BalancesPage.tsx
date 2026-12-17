import { useCalendar } from '../components/useCalendar'
import { useCallback, useEffect, useState } from 'react'
import { getData, putData } from '../api/client'
import { ApiError } from '../api/client'
import type { EmployeeOption, LeaveBalance, LeaveType } from '../api/types'
import { useAuth } from '../auth/useAuth'
import { useToast } from '../components/useToast'
import { IconChevronLeft, IconChevronRight, IconPlus, IconWallet } from '../components/Icons'
import { ConfirmDialog, EmptyState, LoadingPane, Modal } from '../components/ui'
import { ErrorAlert } from '../lib/form'

export function BalancesPage() {
  const { isHr } = useAuth()
  const toast = useToast()
  const { currentYear } = useCalendar()
  const [year, setYear] = useState(currentYear)
  const [balances, setBalances] = useState<LeaveBalance[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [allocOpen, setAllocOpen] = useState(false)
  const [allocType, setAllocType] = useState<LeaveBalance | null>(null)
  const [typeOptions, setTypeOptions] = useState<LeaveType[]>([])
  const [allocTypeId, setAllocTypeId] = useState<number | ''>('')
  const [employees, setEmployees] = useState<EmployeeOption[]>([])
  const [empId, setEmpId] = useState<number | ''>('')
  const [days, setDays] = useState<string>('0')
  const [review, setReview] = useState(false)
  const [checking, setChecking] = useState(false)
  const [selectedEmpBalance, setSelectedEmpBalance] = useState<LeaveBalance | null>(null)
  const [allocError, setAllocError] = useState<string[]>([])
  const [busy, setBusy] = useState(false)

  const fetchYear = useCallback(() => getData<LeaveBalance[]>(`/api/v1/leave-balances?year=${year}`), [year])

  const load = useCallback(async () => {
    setBalances(null)
    try {
      const res = await fetchYear()
      setBalances(res.data)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load balances.')
    }
  }, [fetchYear])

  useEffect(() => {
    let cancelled = false
    fetchYear()
      .then((res) => {
        if (!cancelled) {
          setBalances(res.data)
          setError(null)
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load balances.')
      })
    return () => {
      cancelled = true
    }
  }, [fetchYear])

  const openAlloc = async (b?: LeaveBalance) => {
    setAllocType(b ?? null)
    setEmployees([])
    setTypeOptions([])
    setChecking(false)
    setEmpId('')
    setDays('')
    setSelectedEmpBalance(null)
    setAllocTypeId('')
    setAllocError([])
    setAllocOpen(true)
    try {
      const [emps, types] = await Promise.all([
        getData<EmployeeOption[]>('/api/v1/employees'),
        getData<LeaveType[]>('/api/v1/leave-types'),
      ])
      setEmployees(emps.data.filter((e) => e.isActive))
      setTypeOptions(types.data)
      const typeId = b?.leaveTypeId ?? types.data[0]?.id ?? 0
      setAllocTypeId(typeId || '')
    } catch {
      setEmployees([])
      setAllocTypeId(b?.leaveTypeId ?? '')
      setAllocError(['Could not load the employee directory.'])
    }
  }

  const selectAllocation = (employee: number | '', type: number | '') => {
    setEmpId(employee)
    setAllocTypeId(type)
    setSelectedEmpBalance(null)
    setDays('')
    setAllocError([])
    setChecking(Boolean(employee && type))
  }

  useEffect(() => {
    if (!allocOpen || !empId || !allocTypeId) return
    let cancelled = false
    getData<LeaveBalance[]>('/api/v1/leave-balances/' + empId + '?year=' + year)
      .then(({ data }) => {
        if (cancelled) return
        const current = data.find(b => b.leaveTypeId === allocTypeId) ?? null
        setSelectedEmpBalance(current)
        setDays(String(current?.allocatedDays ?? 0))
      })
      .catch(() => {
        if (!cancelled) setAllocError(['Could not check the existing balance. Select the employee again to retry.'])
      })
      .finally(() => { if (!cancelled) setChecking(false) })
    return () => { cancelled = true }
  }, [allocOpen, empId, allocTypeId, year])

  const saveAllocation = async (confirmed = false) => {
    if (allocTypeId === '' || empId === '') {
      setAllocError(['Select an employee and a leave type.'])
      return
    }
    const value = Number(days)
    if (!days.trim() || !Number.isFinite(value) || value < 0 || value > 366) {
      setAllocError(['Allocated days must be between 0 and 366.'])
      return
    }
    if (selectedEmpBalance && value < selectedEmpBalance.usedDays + selectedEmpBalance.pendingDays) {
      setAllocError(['Allocation cannot be less than the total used and pending days.'])
      return
    }
    if (!confirmed) { setReview(true); return }
    const typeName = typeOptions.find((t) => t.id === allocTypeId)?.name ?? allocType?.leaveType ?? 'leave'
    setBusy(true)
    setAllocError([])
    try {
      await putData<LeaveBalance>('/api/v1/leave-balances', {
        userId: empId,
        leaveTypeId: allocTypeId,
        year,
        allocatedDays: value,
      })
      toast.success('Allocation saved', `${typeName}: ${value} days allocated for ${year}.`)
      setAllocOpen(false)
      await load()
    } catch (err) {
      if (err instanceof ApiError) setAllocError(err.errors.length ? err.errors : [err.message])
      else setAllocError(['Something went wrong. Please try again.'])
    } finally {
      setBusy(false)
    }
  }

  if (error) {
    return <ErrorAlert message={error} onRetry={load} />
  }
  if (!balances) return <LoadingPane label="Loading balances…" />

  const totalAllocated = balances.reduce((s, b) => s + b.allocatedDays, 0)
  const totalAvailable = balances.reduce((s, b) => s + b.availableDays, 0)

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Leave balances</h1>
          <div className="sub">Leave year {year} · {totalAvailable} of {totalAllocated} days still available</div>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <div className="year-nav">
            <button className="icon-btn" onClick={() => setYear((y) => y - 1)} aria-label="Previous year">
              <IconChevronLeft size={16} />
            </button>
            <span className="y">{year}</span>
            <button className="icon-btn" onClick={() => setYear((y) => y + 1)} aria-label="Next year">
              <IconChevronRight size={16} />
            </button>
          </div>
          {isHr && (
            <button className="btn btn-primary" onClick={() => void openAlloc()}>
              <IconPlus size={16} /> Allocate
            </button>
          )}
        </div>
      </div>

      {totalAllocated === 0 ? (
        <div className="card">
          <EmptyState
            icon={<IconWallet size={24} />}
            title={`No balances allocated for ${year}`}
            message={
              isHr
                ? 'Allocate leave days to an employee to get them started.'
                : 'HR has not allocated leave for this year yet. You will see your days here as soon as they do.'
            }
            action={
              isHr ? (
                <button className="btn btn-primary btn-sm" onClick={() => void openAlloc()}>
                  <IconPlus size={14} /> Allocate days
                </button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div className="grid-3">
          {balances.map((b, i) => {
            const usedPct = b.allocatedDays ? ((b.usedDays + b.pendingDays) / b.allocatedDays) * 100 : 0
            return (
              <div className="card balance-card card-hover" key={b.leaveTypeId} style={{ animationDelay: `${i * 50}ms` }}>
                <div className="balance-top">
                  <div className="balance-type">
                    <span className={`type-dot dot-${b.code}`} />
                    {b.leaveType}
                  </div>
                  <span className="balance-code">{b.code}</span>
                </div>
                <div>
                  <div className="balance-big">
                    {b.availableDays} <span>days free</span>
                  </div>
                </div>
                <div className="progress">
                  <i className={usedPct > 85 ? 'warn' : ''} style={{ width: `${Math.min(usedPct, 100)}%` }} />
                </div>
                <div className="balance-meta">
                  <span>
                    Allocated <b>{b.allocatedDays}</b>
                  </span>
                  <span>
                    Used <b>{b.usedDays}</b>
                  </span>
                  <span>
                    Pending <b>{b.pendingDays}</b>
                  </span>
                </div>
                {isHr && (
                  <button className="btn btn-secondary btn-sm" onClick={() => void openAlloc(b)}>
                    <IconPlus size={14} /> Manage allocation
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}

      {allocOpen && (
        <Modal
          title="Allocate leave"
          sub={`Leave year ${year}`}
          onClose={() => !busy && setAllocOpen(false)}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setAllocOpen(false)} disabled={busy}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={() => void saveAllocation()} disabled={busy || checking || !selectedEmpBalance || !days.trim()}>
                {busy ? 'Saving…' : 'Save allocation'}
              </button>
            </>
          }
        >
          {allocError.length > 0 && (
            <div className="form-error">
              <ul>
                {allocError.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="field">
            <label>
              Employee <span className="req">*</span>
            </label>
            <select className="select" value={empId} onChange={(e) => selectAllocation(Number(e.target.value), allocTypeId)}>
              <option value="" disabled>
                Select an employee…
              </option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.fullName} · {e.employeeCode} · {e.departmentName}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>
              Leave type <span className="req">*</span>
            </label>
            <select className="select" value={allocTypeId} onChange={(e) => selectAllocation(empId, Number(e.target.value))}>
              <option value="" disabled>
                Select a type…
              </option>
              {typeOptions.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.code})
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>
              Allocated days <span className="req">*</span>
            </label>
            <input
              className="input"
              type="number"
              min={0}
              max={366}
              step={0.5}
              disabled={busy || checking || !empId || !allocTypeId}
              placeholder={checking ? 'Loading balance…' : undefined}
              value={days}
              onChange={(e) => setDays(e.target.value)}
            />
            {selectedEmpBalance && (
              <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() =>
                setDays(String(typeOptions.find(t => t.id === allocTypeId)?.defaultDaysPerYear ?? 0))}>
                Use annual default ({typeOptions.find(t => t.id === allocTypeId)?.defaultDaysPerYear ?? 0})
              </button>
            )}
            {selectedEmpBalance && (
              <span className="muted">
                Current: {selectedEmpBalance.usedDays} used · {selectedEmpBalance.pendingDays} pending · {selectedEmpBalance.availableDays} available (minimum allocation: {selectedEmpBalance.usedDays + selectedEmpBalance.pendingDays}).
              </span>
            )}
            {!selectedEmpBalance && (
              <span className="muted">Used and already-reserved days cannot exceed this total.</span>
            )}
          </div>
        </Modal>
      )}
      {allocOpen && review && selectedEmpBalance && (
        <ConfirmDialog title="Update leave allocation?" confirmLabel="Save allocation"
          onClose={() => setReview(false)} onConfirm={() => saveAllocation(true)}>
          <p><strong>{employees.find(e => e.id === empId)?.fullName}</strong> · {selectedEmpBalance.leaveType} · {year}</p>
          <p>Change the annual total from {selectedEmpBalance.allocatedDays} to <strong>{days} days</strong>.
            This leaves {Number(days) - selectedEmpBalance.usedDays - selectedEmpBalance.pendingDays} days available.</p>
        </ConfirmDialog>
      )}
    </>
  )
}

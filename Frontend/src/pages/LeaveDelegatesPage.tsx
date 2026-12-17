import { useCalendar } from '../components/useCalendar'
import { useCallback, useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import {
  listDelegates, createDelegate, updateDelegate, deleteDelegate, getData,
  type LeaveDelegateDto
} from '../api/client'
import { ApiError } from '../api/client'
import type { EmployeeOption } from '../api/types'
import { useToast } from '../components/useToast'
import { IconPlus, IconSend, IconTrash } from '../components/Icons'
import { ErrorAlert } from '../lib/form'
import { ConfirmDialog, EmptyState, LoadingPane, Modal } from '../components/ui'
import { formatRange, initials } from '../components/format'

interface DelegateForm {
  userId: string
  delegateUserId: string
  startDate: string
  endDate: string
  reason: string
  isActive: boolean
}

export function LeaveDelegatesPage() {
  const { user, isHr, isManager } = useAuth()
  const { today } = useCalendar()
  const toast = useToast()
  const [delegates, setDelegates] = useState<LeaveDelegateDto[]>([])
  const [employees, setEmployees] = useState<EmployeeOption[]>([])
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [review, setReview] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<LeaveDelegateDto | null>(null)
  const [form, setForm] = useState<DelegateForm>({
    userId: '',
    delegateUserId: '',
    startDate: '',
    endDate: '',
    reason: '',
    isActive: true,
  })

  const load = useCallback(async () => {
    setBusy(true)
    try {
      const [ds, empsRes] = await Promise.all([
        listDelegates(),
        getData<EmployeeOption[]>('/api/v1/employees'),
      ])
      setDelegates(ds)
      setEmployees(empsRes.data.filter((e) => e.isActive && e.canApprove))
      setError(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load delegates')
    } finally {
      setBusy(false)
      setLoaded(true)
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load()
  }, [load])

  if (!user) return <Navigate to="/login" replace />
  if (!loaded) return <LoadingPane label="Loading delegations…" />

  const canView = isHr || isManager || delegates.some((d) => d.userId === user.id || d.delegateUserId === user.id)
  if (!canView) return <Navigate to="/" replace />

  const openCreate = () => {
    setEditingId(null)
    setForm({
      userId: String(user.id),
      delegateUserId: '',
      startDate: today,
      endDate: today,
      reason: '',
      isActive: true,
    })
    setFormError(null)
    setFormOpen(true)
  }

  const startEdit = (d: LeaveDelegateDto) => {
    setEditingId(d.id)
    setForm({
      userId: d.userId.toString(),
      delegateUserId: d.delegateUserId.toString(),
      startDate: d.startDate,
      endDate: d.endDate,
      reason: d.reason,
      isActive: d.isActive,
    })
    setFormError(null)
    setFormOpen(true)
  }

  const saveDelegate = async (confirmed = false) => {
    const userIdNum = isHr ? parseInt(form.userId, 10) : user.id
    const delegateNum = parseInt(form.delegateUserId, 10)
    if (!Number.isInteger(userIdNum) || !Number.isInteger(delegateNum)) {
      setFormError('Select both the manager and the delegate.')
      return
    }
    if (userIdNum === delegateNum) {
      setFormError('A manager cannot delegate to themselves.')
      return
    }
    if (!form.startDate || !form.endDate || form.endDate < form.startDate) {
      setFormError('End date must be on or after the start date.')
      return
    }
    const reason = form.reason.trim()
    if (reason.includes('<') || reason.includes('>')) {
      setFormError('Reason must be plain text.')
      return
    }

    setFormError(null)
    if (!confirmed) { setReview(true); return }
    setBusy(true)
    try {
      if (editingId) {
        await updateDelegate(editingId, {
          startDate: form.startDate,
          endDate: form.endDate,
          reason,
          isActive: form.isActive,
        })
        toast.success('Delegation updated', 'Approval coverage window saved.')
      } else {
        await createDelegate({
          userId: userIdNum,
          delegateUserId: delegateNum,
          startDate: form.startDate,
          endDate: form.endDate,
          reason: reason || undefined,
        })
        toast.success('Delegation created', 'Approval delegate assigned.')
      }
      setReview(false)
      setFormOpen(false)
      setEditingId(null)
      await load()
    } catch (err) {
      setFormError(err instanceof ApiError ? (err.errors[0] ?? err.message) : 'Failed to save delegation')
    } finally {
      setBusy(false)
    }
  }

  const confirmRemove = async () => {
    if (!confirmDelete) return
    setBusy(true)
    try {
      await deleteDelegate(confirmDelete.id)
      toast.success('Delegation removed', 'Approval delegation has been deleted.')
      setConfirmDelete(null)
      await load()
    } catch (err) {
      toast.error('Deletion failed', err instanceof ApiError ? err.message : 'Failed to delete delegate')
      setConfirmDelete(null)
    } finally {
      setBusy(false)
    }
  }

  const nameFor = (id: number, fallback?: string | null) =>
    fallback || employees.find((e) => e.id === id)?.fullName || `Employee #${id}`

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Leave Delegates</h1>
          <div className="sub">Assign delegates to cover leave approvals during absences.</div>
        </div>
        <button className="btn btn-primary" onClick={openCreate}>
          <IconPlus size={16} /> Add delegation
        </button>
      </div>

      {error && <ErrorAlert message={error} onRetry={load} />}

      <div className="card">
        {delegates.length === 0 ? (
          <EmptyState
            icon={<IconSend size={24} />}
            title="No delegations configured"
            message="Assign a colleague to approve your team's leave requests while you are away."
            action={
              <button className="btn btn-primary btn-sm" onClick={openCreate}>
                <IconPlus size={14} /> Add delegation
              </button>
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Manager</th>
                  <th>Delegate</th>
                  <th>Coverage Window</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {delegates.map((d) => {
                  const mgrName = nameFor(d.userId, d.userName)
                  const delName = nameFor(d.delegateUserId, d.delegateUserName)
                  const canManage = isHr || d.userId === user.id
                  return (
                    <tr key={d.id}>
                      <td>
                        <div className="person-cell">
                          <div className="avatar avatar-sm">{initials(mgrName)}</div>
                          <span style={{ fontWeight: 650 }}>{mgrName}</span>
                        </div>
                      </td>
                      <td>
                        <div className="person-cell">
                          <div className="avatar avatar-sm">{initials(delName)}</div>
                          <span style={{ fontWeight: 600 }}>{delName}</span>
                        </div>
                      </td>
                      <td>{formatRange(d.startDate, d.endDate)}</td>
                      <td className="muted">{d.reason || '—'}</td>
                      <td>
                        <span className={`badge ${d.isActive && d.startDate <= today && today <= d.endDate ? 'badge-approved' : d.endDate > today && d.isActive ? 'badge-pending' : 'badge-cancelled'}`}>
                          {!d.isActive ? 'Inactive' : d.endDate < today ? 'Expired' : d.startDate > today ? 'Scheduled' : 'Active'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        {canManage ? (
                          <>
                            <button className="btn btn-ghost btn-sm" onClick={() => startEdit(d)}>
                              Edit
                            </button>
                            <button
                              className="btn btn-ghost btn-sm"
                              style={{ color: 'var(--danger)' }}
                              onClick={() => setConfirmDelete(d)}
                            >
                              <IconTrash size={14} /> Delete
                            </button>
                          </>
                        ) : (
                          <span className="muted">Assigned to you</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {formOpen && (
        <Modal
          title={editingId ? 'Edit delegation' : 'Assign approval delegate'}
          sub="Delegate can approve or reject team requests during this date range"
          onClose={() => !busy && setFormOpen(false)}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setFormOpen(false)} disabled={busy}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={() => void saveDelegate()} disabled={busy}>
                {busy ? 'Saving…' : editingId ? 'Update delegation' : 'Create delegation'}
              </button>
            </>
          }
        >
          {formError && <div className="form-error">{formError}</div>}
          <div className="form-grid">
            <div className="field full">
              <label>Manager <span className="req">*</span></label>
              <select
                className="select"
                value={form.userId}
                disabled={!isHr || editingId !== null}
                onChange={(e) => setForm({ ...form, userId: e.target.value })}
              >
                <option value="" disabled>Select manager…</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.fullName} · {e.employeeCode} · {e.departmentName}
                  </option>
                ))}
              </select>
            </div>
            <div className="field full">
              <label>Delegate <span className="req">*</span></label>
              <select
                className="select"
                value={form.delegateUserId}
                disabled={editingId !== null}
                onChange={(e) => setForm({ ...form, delegateUserId: e.target.value })}
              >
                <option value="" disabled>Select delegate…</option>
                {employees
                  .filter((e) => String(e.id) !== form.userId)
                  .map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.fullName} · {e.employeeCode} · {e.departmentName}
                    </option>
                  ))}
              </select>
            </div>
            <div className="field">
              <label>Start Date <span className="req">*</span></label>
              <input
                className="input"
                type="date"
                value={form.startDate}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    startDate: e.target.value,
                    endDate: f.endDate && f.endDate < e.target.value ? e.target.value : f.endDate,
                  }))
                }
              />
            </div>
            <div className="field">
              <label>End Date <span className="req">*</span></label>
              <input
                className="input"
                type="date"
                value={form.endDate}
                min={form.startDate || undefined}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              />
            </div>
            <div className="field full">
              <label>Reason</label>
              <input
                className="input"
                placeholder="e.g. Annual leave coverage"
                maxLength={500}
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
              />
            </div>
            {editingId !== null && (
              <div className="field full">
                <label>Status</label>
                <div className="switch-row">
                  <button
                    type="button"
                    className={`switch ${form.isActive ? 'on' : ''}`}
                    onClick={() => setForm({ ...form, isActive: !form.isActive })}
                    aria-pressed={form.isActive}
                    aria-label="Toggle delegation active status"
                  />
                  <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-2)' }}>
                    {form.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}

      {formOpen && review && (
        <ConfirmDialog title={form.isActive ? 'Delegate approval authority?' : 'Disable delegation?'}
          confirmLabel={form.isActive ? 'Confirm delegation' : 'Disable delegation'} danger={!form.isActive}
          onConfirm={() => saveDelegate(true)} onClose={() => setReview(false)}>
          <p><strong>{nameFor(Number(form.delegateUserId))}</strong>
            {form.isActive ? ' will be able to approve or reject requests on behalf of ' : ' will lose delegated access for '}
            <strong>{nameFor(Number(form.userId))}</strong>.</p>
          <p>{formatRange(form.startDate, form.endDate)}</p>
        </ConfirmDialog>
      )}

      {confirmDelete && (
        <Modal
          title="Delete delegation?"
          sub={formatRange(confirmDelete.startDate, confirmDelete.endDate)}
          onClose={() => !busy && setConfirmDelete(null)}
          maxWidth={420}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setConfirmDelete(null)} disabled={busy}>
                Keep it
              </button>
              <button className="btn btn-danger" onClick={() => void confirmRemove()} disabled={busy}>
                <IconTrash size={15} /> {busy ? 'Deleting…' : 'Delete'}
              </button>
            </>
          }
        >
          <p style={{ fontSize: 14, color: 'var(--text-2)', margin: 0 }}>
            The assigned delegate will immediately lose permission to act on your pending approvals.
          </p>
        </Modal>
      )}
    </>
  )
}

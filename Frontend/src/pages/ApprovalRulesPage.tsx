import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../auth/useAuth'
import { getData } from '../api/client'
import {
  listApprovalRules, createApprovalRule, updateApprovalRule, deleteApprovalRule,
  type ApprovalRuleDto
} from '../api/client'
import { ApiError } from '../api/client'
import type { LeaveType } from '../api/types'
import { useToast } from '../components/useToast'
import { IconPlus, IconShield, IconTrash } from '../components/Icons'
import { ErrorAlert } from '../lib/form'
import { EmptyState, LoadingPane, Modal } from '../components/ui'

interface RuleForm {
  leaveTypeId: string
  minDays: string
  maxDays: string
  approverLevel: string
  approverRole: string
  isActive: boolean
}

const EMPTY_FORM: RuleForm = {
  leaveTypeId: '',
  minDays: '1',
  maxDays: '5',
  approverLevel: '1',
  approverRole: 'Manager',
  isActive: true,
}

export function ApprovalRulesPage() {
  const { isHr } = useAuth()
  const toast = useToast()
  const [rules, setRules] = useState<ApprovalRuleDto[]>([])
  const [typeOptions, setTypeOptions] = useState<LeaveType[]>([])
  const [busy, setBusy] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState<RuleForm>(EMPTY_FORM)
  const [formError, setFormError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<ApprovalRuleDto | null>(null)

  const load = useCallback(async () => {
    setBusy(true)
    try {
      const [rs, typesRes] = await Promise.all([
        listApprovalRules(),
        getData<LeaveType[]>('/api/v1/leave-types?includeInactive=true')
      ])
      setRules(rs)
      setTypeOptions(typesRes.data)
      setError(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load approval rules')
    } finally {
      setBusy(false)
      setLoaded(true)
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load()
  }, [load])

  if (!isHr) return null

  const openCreate = () => {
    setEditingId(null)
    setForm({ ...EMPTY_FORM, leaveTypeId: typeOptions[0]?.id.toString() ?? '' })
    setFormError(null)
    setFormOpen(true)
  }

  const startEdit = (rule: ApprovalRuleDto) => {
    setEditingId(rule.id)
    setForm({
      leaveTypeId: rule.leaveTypeId.toString(),
      minDays: rule.minDays.toString(),
      maxDays: rule.maxDays.toString(),
      approverLevel: rule.approverLevel.toString(),
      approverRole: rule.approverLevel >= 2 ? 'HRAdmin' : 'Manager',
      isActive: rule.isActive,
    })
    setFormError(null)
    setFormOpen(true)
  }

  const validateForm = (): string | null => {
    const leaveTypeId = parseInt(form.leaveTypeId, 10)
    const minDays = form.minDays === '' ? NaN : Number(form.minDays)
    const maxDays = form.maxDays === '' ? NaN : Number(form.maxDays)
    const approverLevel = parseInt(form.approverLevel, 10)
    if (!Number.isInteger(leaveTypeId)) return 'Choose a leave type.'
    if (!Number.isInteger(minDays) || minDays < 0) return 'Min days must be 0 or greater.'
    if (!Number.isInteger(maxDays) || maxDays < minDays) return 'Max days must be at least min days.'
    if (!Number.isInteger(approverLevel) || approverLevel < 1) return 'Approver level must be 1 or greater.'
    return null
  }

  const saveRule = async () => {
    const validationError = validateForm()
    if (validationError) {
      setFormError(validationError)
      return
    }
    setFormError(null)
    setBusy(true)
    try {
      if (editingId) {
        await updateApprovalRule(editingId, {
          minDays: form.minDays === '' ? NaN : Number(form.minDays),
          maxDays: form.maxDays === '' ? NaN : Number(form.maxDays),
          approverLevel: parseInt(form.approverLevel, 10),
          approverRole: form.approverRole,
          isAutoEscalate: false,
          escalateAfterHours: 24,
          isActive: form.isActive,
        })
        toast.success('Rule updated', 'Approval rule saved.')
      } else {
        await createApprovalRule({
          leaveTypeId: parseInt(form.leaveTypeId, 10),
          minDays: form.minDays === '' ? NaN : Number(form.minDays),
          maxDays: form.maxDays === '' ? NaN : Number(form.maxDays),
          approverLevel: parseInt(form.approverLevel, 10),
          approverRole: form.approverRole,
          isAutoEscalate: false,
          escalateAfterHours: 24,
        })
        toast.success('Rule created', 'New approval rule added.')
      }
      setFormOpen(false)
      setEditingId(null)
      await load()
    } catch (err) {
      setFormError(err instanceof ApiError ? (err.errors[0] ?? err.message) : 'Failed to save approval rule')
    } finally {
      setBusy(false)
    }
  }

  const confirmRemove = async () => {
    if (!confirmDelete) return
    setBusy(true)
    try {
      await deleteApprovalRule(confirmDelete.id)
      toast.success('Rule deleted', 'Approval rule removed.')
      setConfirmDelete(null)
      await load()
    } catch (err) {
      toast.error('Deletion failed', err instanceof ApiError ? err.message : 'Failed to delete approval rule')
      setConfirmDelete(null)
    } finally {
      setBusy(false)
    }
  }

  if (error) {
    return <ErrorAlert message={error} onRetry={load} />
  }
  if (!loaded) return <LoadingPane label="Loading approval rules…" />

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Approval Rules</h1>
          <div className="sub">Managers review requests by default. HR-only rules take priority when ranges overlap.</div>
        </div>
        <button className="btn btn-primary" onClick={openCreate}>
          <IconPlus size={16} /> Add rule
        </button>
      </div>



      <div className="card">
        {rules.length === 0 ? (
          <EmptyState
            icon={<IconShield size={24} />}
            title="No approval rules configured"
            message="Route requests to HR by leave type and duration."
            action={
              <button className="btn btn-primary btn-sm" onClick={openCreate}>
                <IconPlus size={14} /> Add rule
              </button>
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Leave Type</th>
                  <th>Duration Range</th>
                  <th>Level</th>
                  <th>Approver Role</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rules.map((r) => {
                  const lt = typeOptions.find((t) => t.id === r.leaveTypeId)
                  return (
                    <tr key={r.id}>
                      <td>
                        <span className="type-pill">
                          {lt && <span className={`type-dot dot-${lt.code}`} />}
                          {lt?.name ?? `Leave Type #${r.leaveTypeId}`}
                        </span>
                      </td>
                      <td className="num">{r.minDays} – {r.maxDays} days</td>
                      <td>
                        <span className="balance-code">Level {r.approverLevel}</span>
                      </td>
                      <td style={{ fontWeight: 600 }}>{r.approverRole === 'HRAdmin' ? 'HR Admin' : r.approverRole}</td>
                      <td>
                        <span className={`badge ${r.isActive ? 'badge-approved' : 'badge-cancelled'}`}>
                          {r.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => startEdit(r)}>
                          Edit
                        </button>
                        <button
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--danger)' }}
                          onClick={() => setConfirmDelete(r)}
                        >
                          <IconTrash size={14} /> Delete
                        </button>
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
          title={editingId ? 'Edit approval rule' : 'Add approval rule'}
          sub={editingId ? `Rule #${editingId}` : 'Define who approves requests matching this duration'}
          onClose={() => !busy && setFormOpen(false)}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setFormOpen(false)} disabled={busy}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={() => void saveRule()} disabled={busy}>
                {busy ? 'Saving…' : editingId ? 'Update rule' : 'Create rule'}
              </button>
            </>
          }
        >
          {formError && <div className="form-error">{formError}</div>}
          <div className="form-grid">
            <div className="field full">
              <label>Leave Type <span className="req">*</span></label>
              <select
                className="select"
                value={form.leaveTypeId}
                disabled={editingId !== null}
                onChange={(e) => setForm({ ...form, leaveTypeId: e.target.value })}
              >
                <option value="" disabled>Select a leave type…</option>
                {typeOptions.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.code})
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Min Days <span className="req">*</span></label>
              <input
                className="input"
                type="number"
                min={0}
                value={form.minDays}
                onChange={(e) => setForm({ ...form, minDays: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Max Days <span className="req">*</span></label>
              <input
                className="input"
                type="number"
                min={0}
                value={form.maxDays}
                onChange={(e) => setForm({ ...form, maxDays: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Approver Level <span className="req">*</span></label>
              <select
                className="select"
                value={form.approverLevel}
                onChange={(e) => {
                  const lvl = e.target.value
                  setForm({
                    ...form,
                    approverLevel: lvl,
                    approverRole: Number(lvl) >= 2 ? 'HRAdmin' : 'Manager',
                  })
                }}
              >
                <option value="1">Level 1 · Manager</option>
                <option value="2">Level 2 · HR Admin</option>
              </select>
            </div>
            {editingId !== null && (
              <div className="field full">
                <label>Rule Status</label>
                <div className="switch-row">
                  <button
                    type="button"
                    className={`switch ${form.isActive ? 'on' : ''}`}
                    onClick={() => setForm({ ...form, isActive: !form.isActive })}
                    aria-pressed={form.isActive}
                    aria-label="Toggle rule active status"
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

      {confirmDelete && (
        <Modal
          title="Delete approval rule?"
          sub={`Level ${confirmDelete.approverLevel} · ${confirmDelete.minDays}–${confirmDelete.maxDays} days`}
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
            Future leave requests will fall back to default manager approval if no other rule matches.
          </p>
        </Modal>
      )}
    </>
  )
}

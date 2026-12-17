import { useCallback, useEffect, useState } from 'react'
import {
  createEmployee, getData, listDepartments, toggleEmployeeActive,
  type DepartmentDto, type EmployeeDirectoryEntry,
} from '../api/client'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/useAuth'
import { useToast } from '../components/useToast'
import { IconCheck, IconPlus, IconSearch, IconUsers, IconX } from '../components/Icons'
import { ConfirmDialog, EmptyState, LoadingPane, Modal } from '../components/ui'
import { ErrorAlert } from '../lib/form'
import { initials } from '../components/format'

type StatusFilter = 'all' | 'active' | 'inactive'

const emptyForm = {
  firstName: '',
  lastName: '',
  email: '',
  employeeCode: '',
  departmentId: '',
  role: 'Employee',
  password: '',
  dateOfJoining: '',
}

export function EmployeeDirectoryPage() {
  const { isHr, user } = useAuth()
  const toast = useToast()
  const [employees, setEmployees] = useState<EmployeeDirectoryEntry[] | null>(null)
  const [departments, setDepartments] = useState<DepartmentDto[]>([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [statusChange, setStatusChange] = useState<EmployeeDirectoryEntry | null>(null)
  const [reviewRole, setReviewRole] = useState(false)
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [formErrors, setFormErrors] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setBusy(true)
    setError(null)
    try {
      const [res, ds] = await Promise.all([
        getData<EmployeeDirectoryEntry[]>('/api/v1/employees'),
        listDepartments(),
      ])
      setEmployees(res.data)
      setDepartments(ds)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load employees.')
    } finally {
      setBusy(false)
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load()
  }, [load])

  if (!isHr) return null

  if (error) {
    return <ErrorAlert message={error} onRetry={load} />
  }
  if (busy && !employees) return <LoadingPane label="Loading employees…" />


  const openAdd = () => {
    setForm(emptyForm)
    setFormErrors([])
    setShowAdd(true)
  }

  const handleCreate = async (confirmed = false) => {
    const errs: string[] = []
    const firstName = form.firstName.trim()
    const lastName = form.lastName.trim()
    const email = form.email.trim()
    const employeeCode = form.employeeCode.trim()
    if (firstName.length < 2 || firstName.length > 100) errs.push('First name must be 2 to 100 characters.')
    if (lastName.length < 2 || lastName.length > 100) errs.push('Last name must be 2 to 100 characters.')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errs.push('Enter a valid work email address.')
    if (employeeCode.length < 2 || employeeCode.length > 20) errs.push('Employee code must be 2 to 20 characters.')
    if (!form.departmentId) errs.push('Select a department.')
    if (form.password.length < 8 || !/[A-Z]/.test(form.password) || !/[a-z]/.test(form.password) || !/\d/.test(form.password))
      errs.push('Password must be at least 8 characters with an uppercase letter, a lowercase letter and a digit.')
    if (errs.length > 0) {
      setFormErrors(errs)
      return
    }
    setFormErrors([])
    if (form.role !== 'Employee' && !confirmed) { setReviewRole(true); return }
    setBusy(true)
    try {
      await createEmployee({
        firstName,
        lastName,
        email,
        employeeCode,
        departmentId: parseInt(form.departmentId, 10),
        role: form.role as 'Employee' | 'Manager' | 'HRAdmin',
        password: form.password,
        dateOfJoining: form.dateOfJoining || undefined,
      })
      toast.success('Employee created', `${firstName} ${lastName} added to the directory.`)
      setForm(emptyForm)
      setReviewRole(false)
      setShowAdd(false)
      await load()
    } catch (err) {
      setFormErrors(err instanceof ApiError ? (err.errors.length > 0 ? err.errors : [err.message]) : ['Failed to create employee.'])
    } finally {
      setBusy(false)
    }
  }

  const q = search.trim().toLowerCase()
  const filtered = (employees ?? []).filter((e) => {
    if (statusFilter === 'active' && !e.isActive) return false
    if (statusFilter === 'inactive' && e.isActive) return false
    if (!q) return true
    return (
      e.fullName.toLowerCase().includes(q) ||
      e.employeeCode.toLowerCase().includes(q) ||
      e.email.toLowerCase().includes(q) ||
      e.departmentName.toLowerCase().includes(q)
    )
  })

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Employee Directory</h1>
          <div className="sub">
            {!employees || employees.length === 0
              ? 'No employees found.'
              : `${employees.length} employee${employees.length === 1 ? '' : 's'} in the organization`}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          {employees && employees.length > 0 && (
            <div className="search-box">
              <IconSearch size={15} />
              <input
                type="search"
                placeholder="Search name, email, code…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          )}
          <button className="btn btn-primary btn-sm" onClick={openAdd} disabled={busy}>
            <IconPlus size={14} /> Add employee
          </button>
        </div>
      </div>

      {employees && employees.length > 0 && (
        <div style={{ display: 'flex', gap: 8, marginBottom: 18, flexWrap: 'wrap' }}>
          {(['all', 'active', 'inactive'] as StatusFilter[]).map((f) => (
            <button
              key={f}
              className={`chip${statusFilter === f ? ' active' : ''}`}
              onClick={() => setStatusFilter(f)}
            >
              {f === 'all' ? 'All' : f === 'active' ? 'Active' : 'Inactive'}
            </button>
          ))}
        </div>
      )}

      <div className="card">
        {!employees || employees.length === 0 ? (
          <EmptyState
            icon={<IconUsers size={24} />}
            title="No employees"
            message="No employees have been registered yet."
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<IconSearch size={24} />}
            title="No matching employees"
            message="Try adjusting your search query or status filter."
          />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Code</th>
                  <th>Email</th>
                  <th>Department</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((e) => (
                  <tr key={e.id}>
                    <td>
                      <div className="person-cell">
                        <div className="avatar avatar-sm">{initials(e.fullName)}</div>
                        <div style={{ fontWeight: 650 }}>{e.fullName}</div>
                      </div>
                    </td>
                    <td className="muted">{e.employeeCode}</td>
                    <td className="muted">{e.email}</td>
                    <td>{e.departmentName || '—'}</td>
                    <td>
                      <span className={`badge ${e.isActive ? 'badge-approved' : 'badge-cancelled'}`}>
                        {e.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {e.id === user?.id ? (
                        <span className="muted">You (self)</span>
                      ) : e.isActive ? (
                        <button
                          className="btn btn-secondary btn-sm"
                          style={{ color: 'var(--danger)' }}
                          disabled={busy}
                          onClick={() => setStatusChange(e)}
                        >
                          <IconX size={14} /> Deactivate
                        </button>
                      ) : (
                        <button
                          className="btn btn-success btn-sm"
                          disabled={busy}
                          onClick={() => setStatusChange(e)}
                        >
                          <IconCheck size={14} /> Activate
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showAdd && reviewRole && (
        <ConfirmDialog title={form.role === 'HRAdmin' ? 'Grant HR administrator access?' : 'Grant manager access?'}
          confirmLabel="Create account" onClose={() => setReviewRole(false)} onConfirm={() => handleCreate(true)}>
          <p><strong>{form.email.trim()}</strong> {form.role === 'HRAdmin'
            ? 'will be able to manage employee accounts, leave policies, balances and approvals across the organization.'
            : 'will have manager access and can review leave for assigned teams.'}</p>
        </ConfirmDialog>
      )}

      {statusChange && (
        <ConfirmDialog title={statusChange.isActive ? 'Deactivate employee?' : 'Activate employee?'}
          danger={statusChange.isActive} confirmLabel={statusChange.isActive ? 'Deactivate' : 'Activate'}
          onClose={() => setStatusChange(null)} onConfirm={async () => {
            await toggleEmployeeActive(statusChange.id, !statusChange.isActive)
            toast.success(statusChange.isActive ? 'Employee deactivated' : 'Employee activated', statusChange.fullName)
            setStatusChange(null)
            await load()
          }}>
          <p><strong>{statusChange.fullName}</strong> ({statusChange.employeeCode}) {statusChange.isActive
            ? 'will lose access to Levio until HR reactivates this account.'
            : 'will regain access with the roles assigned to this account.'}</p>
        </ConfirmDialog>
      )}

      {showAdd && (
        <Modal
          title="Add employee"
          sub="Create a new employee account and assign their role"
          onClose={() => !busy && setShowAdd(false)}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setShowAdd(false)} disabled={busy}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={() => void handleCreate()} disabled={busy}>
                {busy ? 'Creating…' : 'Create employee'}
              </button>
            </>
          }
        >
          {formErrors.length > 0 && (
            <div className="form-error">
              <ul>
                {formErrors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="form-grid">
            <div className="field">
              <label>
                First name <span className="req">*</span>
              </label>
              <input
                className="input"
                maxLength={100}
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                autoFocus
              />
            </div>
            <div className="field">
              <label>
                Last name <span className="req">*</span>
              </label>
              <input
                className="input"
                maxLength={100}
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
              />
            </div>
            <div className="field full">
              <label>
                Work email <span className="req">*</span>
              </label>
              <input
                className="input"
                type="email"
                maxLength={255}
                placeholder="name@company.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="field">
              <label>
                Employee code <span className="req">*</span>
              </label>
              <input
                className="input"
                maxLength={20}
                placeholder="e.g. EMP014"
                value={form.employeeCode}
                onChange={(e) => setForm({ ...form, employeeCode: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Date of joining</label>
              <input
                className="input"
                type="date"
                value={form.dateOfJoining}
                onChange={(e) => setForm({ ...form, dateOfJoining: e.target.value })}
              />
            </div>
            <div className="field">
              <label>
                Department <span className="req">*</span>
              </label>
              <select
                className="select"
                value={form.departmentId}
                onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
              >
                <option value="">Select department</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>
                Role <span className="req">*</span>
              </label>
              <select
                className="select"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              >
                <option value="Employee">Employee</option>
                <option value="Manager">Manager</option>
                <option value="HRAdmin">HR Admin</option>
              </select>
            </div>
            <div className="field full">
              <label>
                Initial password <span className="req">*</span>
              </label>
              <input
                className="input"
                type="password"
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
              <div style={{ fontSize: 12, color: 'var(--text-2)' }}>
                At least 8 characters with an uppercase letter, a lowercase letter and a digit. Share it securely with
                the employee — they can change it later.
              </div>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}

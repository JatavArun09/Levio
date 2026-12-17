import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../auth/useAuth'
import { useToast } from '../components/useToast'
import {
  getOrganization, updateOrganization, getData,
  listDepartments, createDepartment, updateDepartment, deleteDepartment,
  type DepartmentDto, type OrganizationDto
} from '../api/client'
import { ApiError } from '../api/client'
import type { EmployeeOption } from '../api/types'
import { IconBuilding, IconPlus, IconTrash, IconUsers } from '../components/Icons'
import { ErrorAlert } from '../lib/form'
import { EmptyState, LoadingPane, Modal } from '../components/ui'

export function OrganizationSettingsPage() {
  const { isHr } = useAuth()
  const toast = useToast()
  const [org, setOrg] = useState<OrganizationDto | null>(null)
  const [departments, setDepartments] = useState<DepartmentDto[]>([])
  const [employees, setEmployees] = useState<EmployeeOption[]>([])
  const [editDept, setEditDept] = useState<DepartmentDto | null>(null)
  const [deptModalOpen, setDeptModalOpen] = useState(false)
  const [confirmDeleteDept, setConfirmDeleteDept] = useState<DepartmentDto | null>(null)
  const [busy, setBusy] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [deptError, setDeptError] = useState<string | null>(null)
  const [orgForm, setOrgForm] = useState({
    contactEmail: '',
    contactPhone: '',
    city: '',
    country: '',
    address: '',
  })
  const [deptForm, setDeptForm] = useState({
    name: '',
    description: '',
    managerId: '',
  })

  const load = useCallback(async () => {
    setBusy(true)
    try {
      const [o, ds, emps] = await Promise.all([
        getOrganization(),
        listDepartments(),
        getData<EmployeeOption[]>('/api/v1/employees'),
      ])
      setOrg(o)
      setOrgForm({
        contactEmail: o.contactEmail ?? '',
        contactPhone: o.contactPhone ?? '',
        city: o.city ?? '',
        country: o.country ?? '',
        address: o.address ?? '',
      })
      setDepartments(ds)
      setEmployees(emps.data.filter((e) => e.isActive && e.canApprove))
      setError(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load settings')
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

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault()
    const email = orgForm.contactEmail.trim()
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Enter a valid contact email address.')
      return
    }
    setError(null)
    setBusy(true)
    try {
      await updateOrganization({
        contactEmail: email,
        contactPhone: orgForm.contactPhone.trim(),
        city: orgForm.city.trim(),
        country: orgForm.country.trim(),
        address: orgForm.address.trim(),
      })
      toast.success('Organization updated', 'Organization profile details saved.')
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? (err.errors[0] ?? err.message) : 'Failed to update organization')
    } finally {
      setBusy(false)
    }
  }

  const openAddDept = () => {
    setEditDept(null)
    setDeptForm({ name: '', description: '', managerId: '' })
    setDeptError(null)
    setDeptModalOpen(true)
  }

  const startEdit = (dept: DepartmentDto) => {
    setEditDept(dept)
    setDeptForm({
      name: dept.name,
      description: dept.description ?? '',
      managerId: dept.managerId?.toString() ?? '',
    })
    setDeptError(null)
    setDeptModalOpen(true)
  }

  const handleSaveDept = async () => {
    const name = deptForm.name.trim()
    if (name.length < 2 || name.length > 150) {
      setDeptError('Department name must be 2 to 150 characters.')
      return
    }
    if (name.includes('<') || name.includes('>')) {
      setDeptError('Department name must be plain text.')
      return
    }
    setDeptError(null)
    setBusy(true)
    try {
      const managerId = deptForm.managerId ? parseInt(deptForm.managerId, 10) : undefined
      if (editDept) {
        await updateDepartment(editDept.id, {
          name,
          description: deptForm.description.trim(),
          managerId,
          clearManager: !deptForm.managerId,
        })
        toast.success('Department updated', `${name} saved.`)
      } else {
        await createDepartment({
          name,
          description: deptForm.description.trim() || undefined,
          managerId,
        })
        toast.success('Department created', `${name} added.`)
      }
      setDeptModalOpen(false)
      setEditDept(null)
      await load()
    } catch (err) {
      setDeptError(err instanceof ApiError ? (err.errors[0] ?? err.message) : 'Failed to save department')
    } finally {
      setBusy(false)
    }
  }

  const handleDeleteDept = async () => {
    if (!confirmDeleteDept) return
    setBusy(true)
    try {
      await deleteDepartment(confirmDeleteDept.id)
      toast.success('Department deleted', `${confirmDeleteDept.name} removed.`)
      setConfirmDeleteDept(null)
      await load()
    } catch (err) {
      toast.error('Deletion failed', err instanceof ApiError ? (err.errors[0] ?? err.message) : 'Failed to delete department')
      setConfirmDeleteDept(null)
    } finally {
      setBusy(false)
    }
  }

  if (!loaded && !error) return <LoadingPane label="Loading organization settings…" />

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Organization Settings</h1>
          <div className="sub">Manage your organization profile and departments.</div>
        </div>
      </div>

      {error && <ErrorAlert message={error} onRetry={org ? undefined : load} onDismiss={org ? () => setError(null) : undefined} />}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        {org && (
          <section className="card card-pad">
            <div className="section-head">
              <div className="card-title">
                <IconBuilding size={17} /> Organization Profile
              </div>
              <span className={`badge ${org.isActive ? 'badge-approved' : 'badge-rejected'}`}>
                {org.isActive ? 'Active' : 'Inactive'}
              </span>
            </div>

            <div className="org-meta-strip">
              <div className="fact">
                <div className="f-label">Organization</div>
                <div className="f-value">{org.name}</div>
              </div>
              <div className="fact">
                <div className="f-label">Code</div>
                <div className="f-value">{org.code}</div>
              </div>
              <div className="fact">
                <div className="f-label">Plan</div>
                <div className="f-value">{org.plan}</div>
              </div>
              <div className="fact">
                <div className="f-label">Max Employees</div>
                <div className="f-value">{org.maxEmployees}</div>
              </div>
              <div className="fact">
                <div className="f-label">Time Zone</div>
                <div className="f-value">{org.timeZoneId}</div>
              </div>
            </div>

            <form onSubmit={handleSaveOrg} className="form-grid" style={{ marginTop: 18 }}>
              <div className="field">
                <label>Contact Email</label>
                <input
                  type="email"
                  className="input"
                  placeholder="hr@company.com"
                  value={orgForm.contactEmail}
                  onChange={(e) => setOrgForm({ ...orgForm, contactEmail: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Contact Phone</label>
                <input
                  type="text"
                  className="input"
                  placeholder="+91 98765 43210"
                  value={orgForm.contactPhone}
                  onChange={(e) => setOrgForm({ ...orgForm, contactPhone: e.target.value })}
                />
              </div>
              <div className="field">
                <label>City</label>
                <input
                  type="text"
                  className="input"
                  value={orgForm.city}
                  onChange={(e) => setOrgForm({ ...orgForm, city: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Country</label>
                <input
                  type="text"
                  className="input"
                  value={orgForm.country}
                  onChange={(e) => setOrgForm({ ...orgForm, country: e.target.value })}
                />
              </div>
              <div className="field full">
                <label>Address</label>
                <input
                  type="text"
                  className="input"
                  value={orgForm.address}
                  onChange={(e) => setOrgForm({ ...orgForm, address: e.target.value })}
                />
              </div>
              <div className="form-actions">
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {busy ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </form>
          </section>
        )}

        <section className="card">
          <div className="card-pad" style={{ paddingBottom: 14 }}>
            <div className="section-head" style={{ marginBottom: 0 }}>
              <div className="card-title">
                <IconUsers size={17} /> Departments <span className="hint">({departments.length})</span>
              </div>
              <button className="btn btn-primary btn-sm" onClick={openAddDept}>
                <IconPlus size={14} /> Add department
              </button>
            </div>
          </div>

          {departments.length === 0 ? (
            <EmptyState
              icon={<IconBuilding size={24} />}
              title="No departments configured"
              message="Add departments to organize your employees and assign approval managers."
              action={
                <button className="btn btn-primary btn-sm" onClick={openAddDept}>
                  <IconPlus size={14} /> Add department
                </button>
              }
            />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Description</th>
                    <th>Manager</th>
                    <th>Employees</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {departments.map((d) => (
                    <tr key={d.id}>
                      <td style={{ fontWeight: 650 }}>{d.name}</td>
                      <td className="muted">{d.description || '—'}</td>
                      <td>{d.managerName || <span className="muted">Unassigned</span>}</td>
                      <td className="num">{d.employeeCount}</td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => startEdit(d)}>
                          Edit
                        </button>
                        <button
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--danger)' }}
                          onClick={() => setConfirmDeleteDept(d)}
                        >
                          <IconTrash size={14} /> Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {deptModalOpen && (
        <Modal
          title={editDept ? 'Edit department' : 'Add department'}
          sub={editDept ? `Editing ${editDept.name}` : 'Create a department and optionally assign its manager'}
          onClose={() => !busy && setDeptModalOpen(false)}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setDeptModalOpen(false)} disabled={busy}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={() => void handleSaveDept()} disabled={busy}>
                {busy ? 'Saving…' : editDept ? 'Update department' : 'Create department'}
              </button>
            </>
          }
        >
          {deptError && <div className="form-error">{deptError}</div>}
          <div className="form-grid">
            <div className="field full">
              <label>Department Name <span className="req">*</span></label>
              <input
                className="input"
                placeholder="e.g. Engineering"
                maxLength={150}
                value={deptForm.name}
                onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                autoFocus
              />
            </div>
            <div className="field full">
              <label>Description</label>
              <input
                className="input"
                placeholder="Optional short description"
                maxLength={500}
                value={deptForm.description}
                onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })}
              />
            </div>
            <div className="field full">
              <label>Department Manager</label>
              <select
                className="select"
                value={deptForm.managerId}
                onChange={(e) => setDeptForm({ ...deptForm, managerId: e.target.value })}
              >
                <option value="">No manager assigned</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.fullName} · {e.employeeCode} ({e.departmentName || 'Unassigned'})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </Modal>
      )}

      {confirmDeleteDept && (
        <Modal
          title="Delete department?"
          sub={confirmDeleteDept.name}
          onClose={() => !busy && setConfirmDeleteDept(null)}
          maxWidth={420}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setConfirmDeleteDept(null)} disabled={busy}>
                Keep it
              </button>
              <button className="btn btn-danger" onClick={() => void handleDeleteDept()} disabled={busy}>
                <IconTrash size={15} /> {busy ? 'Deleting…' : 'Delete'}
              </button>
            </>
          }
        >
          <p style={{ fontSize: 14, color: 'var(--text-2)', margin: 0 }}>
            {confirmDeleteDept.employeeCount > 0
              ? `This department currently has ${confirmDeleteDept.employeeCount} employee(s) assigned. Reassign them before deleting.`
              : 'This department will be removed from the organization.'}
          </p>
        </Modal>
      )}
    </>
  )
}

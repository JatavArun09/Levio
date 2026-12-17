import { useEffect, useState } from 'react'
import { createLeaveType, getData, updateLeaveType, type LeaveType, type LeaveTypeInput } from '../api/client'
import { useToast } from '../components/useToast'
import { IconPlus, IconEdit, IconCalendar } from '../components/Icons'
import { ConfirmDialog, EmptyState, LoadingPane, Modal } from '../components/ui'
import { ErrorAlert } from '../lib/form'
import { pluralDays } from '../components/format'

const defaults: LeaveTypeInput = {
  name: '', code: '', defaultDaysPerYear: 0, isActive: true,
  allowHalfDay: false, countCalendarDays: false, maxDaysPerRequest: 30, noticeDays: 0,
}

export function LeaveTypeManagementPage() {
  const toast = useToast()
  const [types, setTypes] = useState<LeaveType[]>()
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [editor, setEditor] = useState<LeaveType | null>()
  const [changing, setChanging] = useState<LeaveType>()

  useEffect(() => {
    let cancelled = false
    getData<LeaveType[]>('/api/v1/leave-types?includeInactive=true')
      .then(res => { if (!cancelled) setTypes(res.data) })
      .catch(err => { if (!cancelled) setError(err.message) })
    return () => { cancelled = true }
  }, [attempt])

  if (error) return <ErrorAlert message={error} onRetry={() => { setError(''); setAttempt(n => n + 1) }} />
  if (!types) return <LoadingPane label="Loading leave types…" />

  const saved = (updated: LeaveType) => {
    setTypes(types.some(t => t.id === updated.id)
      ? types.map(t => t.id === updated.id ? updated : t)
      : [...types, updated])
    setEditor(undefined)
    toast.success('Leave policy saved', updated.name)
  }
  return (
    <>
      <div className="page-head">
        <div><h1>Leave types</h1><p className="sub">Set the rules for new requests. Manage individual allocations in Balances.</p></div>
        <button className="btn btn-primary" onClick={() => setEditor(null)}><IconPlus /> Add leave type</button>
      </div>
      {!types.length && <EmptyState icon={<IconCalendar />} title="No leave types yet" message="Add a policy before allocating leave to employees." />}
      <div className="grid-2">
        {types.map(t => (
          <section className="card card-pad" key={t.id}>
            <div className="section-head">
              <h2 className="card-title"><span className="balance-code">{t.code}</span>{t.name}</h2>
              <span className={'badge ' + (t.isActive ? 'badge-approved' : 'badge-draft')}>{t.isActive ? 'Active' : 'Inactive'}</span>
            </div>
            <dl className="employment">
              <div><dt>Annual default</dt><dd>{pluralDays(t.defaultDaysPerYear)}</dd></div>
              <div><dt>Per request</dt><dd>Up to {pluralDays(t.maxDaysPerRequest)}</dd></div>
              <div><dt>Advance notice</dt><dd>{t.noticeDays ? pluralDays(t.noticeDays) : 'None'}</dd></div>
              <div><dt>Counting</dt><dd>{t.countCalendarDays ? 'Calendar days' : 'Working days'}</dd></div>
              <div><dt>Half days</dt><dd>{t.allowHalfDay ? 'Allowed' : 'Unavailable'}</dd></div>
            </dl>
            <div className="profile-actions">
              <button className="btn btn-ghost" onClick={() => setChanging(t)}>{t.isActive ? 'Deactivate' : 'Activate'}</button>
              <button className="btn btn-secondary" onClick={() => setEditor(t)}><IconEdit size={15} /> Edit policy</button>
            </div>
          </section>
        ))}
      </div>
      {editor !== undefined && <PolicyEditor type={editor} onSave={saved} onClose={() => setEditor(undefined)} />}
      {changing && <ConfirmDialog title={(changing.isActive ? 'Deactivate ' : 'Activate ') + changing.name + '?'}
        danger={changing.isActive} confirmLabel={changing.isActive ? 'Deactivate' : 'Activate'}
        onClose={() => setChanging(undefined)}
        onConfirm={async () => saved(await updateLeaveType(changing.id, { ...changing, isActive: !changing.isActive }))}>
        <p>{changing.isActive ? 'Employees will no longer be able to submit this leave type. Existing requests and allocations are retained.'
          : 'Employees will be able to request this leave type if they have an allocation.'}</p>
      </ConfirmDialog>}
    </>
  )
}

function PolicyEditor({ type, onSave, onClose }: {
  type: LeaveType | null
  onSave: (type: LeaveType) => void
  onClose: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const initial = type ?? defaults
  const submit = async (form: HTMLFormElement) => {
    const fields = new FormData(form)
    const payload = {
      name: String(fields.get('name')).trim(),
      code: String(fields.get('code')).trim().toUpperCase(),
      isActive: initial.isActive,
      defaultDaysPerYear: Number(fields.get('defaultDaysPerYear')),
      maxDaysPerRequest: Number(fields.get('maxDaysPerRequest')),
      noticeDays: Number(fields.get('noticeDays')),
      allowHalfDay: fields.has('allowHalfDay'),
      countCalendarDays: fields.get('counting') === 'calendar',
    }
    setBusy(true)
    setError('')
    try {
      onSave(type ? await updateLeaveType(type.id, payload) : await createLeaveType(payload))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save this policy.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal title={type ? 'Edit leave policy' : 'Add leave type'} onClose={() => !busy && onClose()} footer={
      <>
        <button className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
        <button className="btn btn-primary" form="policy" disabled={busy}>{busy ? 'Saving…' : 'Save policy'}</button>
      </>
    }>
      <form id="policy" className="form-grid" onSubmit={event => { event.preventDefault(); void submit(event.currentTarget) }}>
        <div className="field"><label htmlFor="name">Leave name</label>
          <input className="input" name="name" id="name" defaultValue={initial.name} required minLength={2} maxLength={100} placeholder="Parental leave" /></div>
        <div className="field"><label htmlFor="code">Code</label>
          <input className="input" name="code" id="code" defaultValue={initial.code} required readOnly={!!type} maxLength={16} placeholder="PL" />
          <small className="muted">Permanent identifier</small></div>
        {([
          ['defaultDaysPerYear', 'Annual default', 0, 366],
          ['maxDaysPerRequest', 'Maximum days per request', 1, 366],
          ['noticeDays', 'Notice in calendar days', 0, 365],
        ] as const).map(([key, label, min, max]) => (
          <div className="field" key={key}><label htmlFor={key}>{label}</label>
            <input className="input" id={key} name={key} type="number" required min={min} max={max} defaultValue={initial[key]} />
          </div>
        ))}
        <div className="field"><label htmlFor="counting">Count</label>
          <select id="counting" className="select" name="counting" defaultValue={initial.countCalendarDays ? 'calendar' : 'working'}>
            <option value="working">Working days only</option>
            <option value="calendar">All calendar days</option>
          </select>
        </div>
        <label className="full"><input name="allowHalfDay" type="checkbox" defaultChecked={initial.allowHalfDay} /> Allow half-day requests</label>
        <p className="muted full">Working days exclude weekends and holidays. Changes apply to new submissions and leave existing balances unchanged.</p>
        {error && <div className="full"><ErrorAlert message={error} /></div>}
      </form>
    </Modal>
  )
}

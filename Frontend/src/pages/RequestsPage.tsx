import { useCalendar } from '../components/useCalendar'
import { useCallback, useEffect, useState } from 'react'
import { deleteData, getBalances, getData, postData, putData, type LeaveBalance } from '../api/client'
import { useNavigate, useSearchParams } from 'react-router-dom'
import type { HalfDayType, Holiday, LeaveRequest, LeaveRequestInput, LeaveStatus, LeaveType, PageMeta } from '../api/types'
import { ApiError } from '../api/client'
import { useToast } from '../components/useToast'
import { IconClipboard, IconPlus, IconSend, IconTrash, IconX } from '../components/Icons'
import {
  ConfirmDialog,
  EmptyState,
  LoadingPane,
  Modal,
  StatusBadge,
} from '../components/ui'
import { countLeaveDays, formatRange, leaveCodeOf, leaveYearOf, pluralDays } from '../components/format'
import { ErrorAlert } from '../lib/form'

const FILTERS: Array<{ label: string; value: LeaveStatus | '' }> = [
  { label: 'All', value: '' },
  { label: 'Pending', value: 'Pending' },
  { label: 'Approved', value: 'Approved' },
  { label: 'Draft', value: 'Draft' },
  { label: 'Rejected', value: 'Rejected' },
  { label: 'Cancelled', value: 'Cancelled' },
]

interface FormState {
  leaveTypeId: number
  startDate: string
  endDate: string
  isHalfDay: boolean
  halfDayType: HalfDayType
  reason: string
}

const EMPTY_FORM: FormState = {
  leaveTypeId: 0,
  startDate: '',
  endDate: '',
  isHalfDay: false,
  halfDayType: 'AM',
  reason: '',
}

export function RequestsPage() {
  const { today, yearStartMonth, currentYear, configuredHolidays } = useCalendar()
  const toast = useToast()
  const navigate = useNavigate()
  const [items, setItems] = useState<LeaveRequest[] | null>(null)
  const [meta, setMeta] = useState<PageMeta | null>(null)
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState<LeaveStatus | ''>('')
  const [error, setError] = useState<string | null>(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const [preview, setPreview] = useState<{
    year: number
    balances: LeaveBalance[]
    holidays: Set<string>
  } | null>(null)
  const [previewError, setPreviewError] = useState<number | null>(null)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<LeaveRequest | null>(null)
  const [typesError, setTypesError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [types, setTypes] = useState<LeaveType[]>([])
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const formYear = form.startDate ? leaveYearOf(form.startDate, yearStartMonth) : currentYear
  const [formError, setFormError] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [review, setReview] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState<LeaveRequest | null>(null)

  const fetchPage = useCallback(() => {
    const query = new URLSearchParams({ pageNumber: String(page), pageSize: '10' })
    if (status) query.set('status', status)
    return getData<LeaveRequest[]>(`/api/v1/leave-requests?${query.toString()}`)
  }, [page, status])

  const load = useCallback(async () => {
    try {
      const res = await fetchPage()
      setItems(res.data)
      setMeta(res.meta)
      setError(null)
      setPage((p) => (res.meta && p > res.meta.totalPages ? Math.max(1, res.meta.totalPages) : p))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load requests.')
    }
  }, [fetchPage])

  useEffect(() => {
    let cancelled = false
    fetchPage()
      .then((res) => {
        if (!cancelled) {
          setItems(res.data)
          setMeta(res.meta)
          setError(null)
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load requests.')
      })
    return () => {
      cancelled = true
    }
  }, [fetchPage])

  useEffect(() => {
    if (types.length) return
    let cancelled = false
    getData<LeaveType[]>('/api/v1/leave-types')
      .then(({ data }) => {
        if (cancelled) return
        if (!data.length) {
          setTypesError('No leave types are active. Contact HR to enable requests.')
          return
        }
        setTypesError('')
        setTypes(data)
        if (searchParams.has('new')) {
          setForm({ ...EMPTY_FORM, leaveTypeId: data[0]?.id ?? 0, startDate: today, endDate: today })
          setFormOpen(true)
          setSearchParams({}, { replace: true })
        }
      })
      .catch(() => { if (!cancelled) setTypesError('Could not load leave types. Please try again.') })
    return () => { cancelled = true }
  }, [searchParams, setSearchParams, today, attempt, types.length])

  useEffect(() => {
    if (!formOpen || formYear < 1900 || formYear > 9998) return
    let cancelled = false
    Promise.all([
      getBalances(formYear),
      getData<Holiday[]>('/api/v1/holidays?year=' + formYear),
    ]).then(([balances, holidays]) => {
      if (!cancelled) {
        setPreview({ year: formYear, balances, holidays: new Set([...configuredHolidays, ...holidays.data.map(h => h.date)]) })
        setPreviewError(null)
      }
    }).catch(() => {
      if (!cancelled) {
        setPreview(null)
        setPreviewError(formYear)
      }
    })
    return () => { cancelled = true }
  }, [formOpen, formYear, configuredHolidays])

  const openCreate = () => {
    setPreview(null)
    setPreviewError(null)
    setEditing(null)
    setForm({ ...EMPTY_FORM, leaveTypeId: types[0]?.id ?? 0, startDate: today, endDate: today })
    setFormError([])
    setFormOpen(true)
  }

  const openEdit = (r: LeaveRequest) => {
    setPreview(null)
    setPreviewError(null)
    setEditing(r)
    setForm({
      leaveTypeId: r.leaveTypeId,
      startDate: r.startDate,
      endDate: r.endDate,
      isHalfDay: r.isHalfDay,
      halfDayType: r.halfDayType ?? 'AM',
      reason: r.reason,
    })
    setFormError([])
    setFormOpen(true)
  }

  const validate = (): string[] => {
    const errs: string[] = []
    if (!form.startDate || !form.endDate) errs.push('Start and end dates are required.')
    if (form.startDate && form.endDate && form.endDate < form.startDate)
      errs.push('End date must be on or after the start date.')
    if (form.startDate && form.startDate < today) errs.push('Leave cannot start in the past.')
    if (crossesYear) errs.push('Split the dates into separate requests for each leave year.')
    if (form.isHalfDay && form.startDate !== form.endDate)
      errs.push('Half-day leave must start and end on the same day.')
    if (!selectedType) errs.push('Select an active leave type.')
    if (form.isHalfDay && !halfDayAllowed) errs.push('Choose a full day for this type.')
    if (daysRequested === 0) errs.push('Choose at least one eligible leave day.')
    if (selectedType && daysRequested !== null && daysRequested > selectedType.maxDaysPerRequest)
      errs.push('Maximum per request is ' + pluralDays(selectedType.maxDaysPerRequest) + '.')
    const reason = form.reason.trim()
    if (reason.length < 10 || reason.length > 500) errs.push('Reason must be 10 to 500 characters.')
    if (reason.includes('<') || reason.includes('>')) errs.push('Reason must be plain text.')
    return errs
  }

  const submitForm = async (saveAsDraft: boolean, confirmed = false) => {
    const errs = validate()
    if (!saveAsDraft && noticeShort) errs.push('The minimum notice period has not been met.')
    if (!saveAsDraft && myBalance && daysRequested !== null && daysRequested > myBalance.availableDays) errs.push('Insufficient balance. Choose fewer days or save a draft.')
    if (errs.length) {
      setFormError(errs)
      return
    }
    if (!saveAsDraft && !confirmed) { setReview(true); return }
    setBusy(true)
    setFormError([])
    const payload: LeaveRequestInput = {
      leaveTypeId: form.leaveTypeId,
      startDate: form.startDate,
      endDate: form.endDate,
      isHalfDay: form.isHalfDay,
      halfDayType: form.isHalfDay ? form.halfDayType : null,
      reason: form.reason.trim(),
      saveAsDraft,
    }
    try {
      if (editing) {
        await putData<LeaveRequest>(`/api/v1/leave-requests/${editing.id}`, payload)
        toast.success(saveAsDraft ? 'Draft updated' : 'Request submitted', saveAsDraft ? undefined : 'Your request is awaiting review.')
      } else {
        await postData<LeaveRequest>('/api/v1/leave-requests', payload)
        toast.success(saveAsDraft ? 'Draft saved' : 'Request submitted', saveAsDraft ? undefined : 'Your request is awaiting review.')
      }
      setReview(false)
      setFormOpen(false)
      await load()
    } catch (err) {
      if (err instanceof ApiError) setFormError(err.errors.length ? err.errors : [err.message])
      else setFormError(['Something went wrong. Please try again.'])
    } finally {
      setBusy(false)
    }
  }

  const doCancel = async () => {
    if (!confirmCancel || busy) return
    setBusy(true)
    try {
      await deleteData(`/api/v1/leave-requests/${confirmCancel.id}`)
      toast.success('Request cancelled', confirmCancel.status === 'Pending' ? 'Reserved days were returned to your balance.' : 'Draft discarded.')
      setConfirmCancel(null)
      await load()
    } catch (err) {
      toast.error('Cancellation failed', err instanceof ApiError ? err.message : undefined)
      setConfirmCancel(null)
    } finally {
      setBusy(false)
    }
  }

  if (error && !items) {
    return <ErrorAlert message={error} onRetry={load} />
  }
  if (!items) return <LoadingPane label="Loading your requests…" />

  const selectedType = types.find((t) => t.id === form.leaveTypeId)
  const halfDayAllowed = selectedType?.allowHalfDay
  const canCancel = (r: LeaveRequest) => r.status === 'Pending' || r.status === 'Draft'
  const canEdit = (r: LeaveRequest) => r.status === 'Draft'

  const crossesYear = Boolean(form.startDate && form.endDate &&
    leaveYearOf(form.endDate, yearStartMonth) !== formYear)
  const current = preview?.year === formYear ? preview : null
  const myBalance = current?.balances.find((b) => b.leaveTypeId === form.leaveTypeId)
  const daysRequested = !current || crossesYear ? null : countLeaveDays(
    form.startDate,
    form.endDate,
    selectedType?.countCalendarDays ?? false,
    form.isHalfDay,
    current.holidays,
  )
  const noticeShort = selectedType && form.startDate &&
    (Date.parse(form.startDate) - Date.parse(today)) / 86_400_000 < selectedType.noticeDays

  return (
    <>
      <div className="page-head">
        <div>
          <h1>My leave requests</h1>
          <div className="sub">
            {meta ? `${meta.totalCount} request${meta.totalCount === 1 ? '' : 's'} on file` : 'Loading…'}
          </div>
        </div>
        <button className="btn btn-primary" onClick={openCreate} disabled={!types.length}>
          <IconPlus size={16} /> New request
        </button>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 18, flexWrap: 'wrap' }}>
        {FILTERS.map((f) => (
          <button
            key={f.label}
            className={`chip${status === f.value ? ' active' : ''}`}
            onClick={() => {
              setPage(1)
              setStatus(f.value)
            }}
          >
            {f.label}
          </button>
        ))}
      </div>

      {typesError && <ErrorAlert message={typesError} onRetry={() => setAttempt(n => n + 1)} />}
      {error && <ErrorAlert message={error} onRetry={load} />}

      <div className="card">
        {items.length === 0 ? (
          <EmptyState
            icon={<IconClipboard size={24} />}
            title={status ? 'Nothing here yet' : 'No leave requests yet'}
            message={
              status
                ? 'No requests match the selected filter. Try another status.'
                : 'When you apply for leave it will show up here with live status updates.'
            }
            action={
              <button className="btn btn-primary btn-sm" onClick={openCreate} disabled={!types.length}>
                <IconPlus size={14} /> New request
              </button>
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Dates</th>
                  <th>Days</th>
                  <th>Status</th>
                  <th>Reason</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <span className="type-pill">
                        <span className={`type-dot dot-${leaveCodeOf(r)}`} />
                        {r.leaveType}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{formatRange(r.startDate, r.endDate)}</div>
                      {r.isHalfDay && <div className="muted">Half day · {r.halfDayType}</div>}
                    </td>
                    <td className="num">{r.numberOfDays}</td>
                    <td>
                      <StatusBadge status={r.status} />
                      {r.status === 'Rejected' && r.rejectionComment && (
                        <div className="muted truncate-2" style={{ marginTop: 4, maxWidth: 200 }}>
                          “{r.rejectionComment}”
                        </div>
                      )}
                    </td>
                    <td>
                      <div className="truncate-2">{r.reason}</div>
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {canEdit(r) && (
                        <button className="btn btn-ghost btn-sm" onClick={() => openEdit(r)} disabled={!types.length}>
                          Edit
                        </button>
                      )}
                      <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/requests/${r.id}`)}>
                        View
                      </button>
                      {canCancel(r) && (
                        <button className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }} onClick={() => setConfirmCancel(r)}>
                          <IconTrash size={14} /> Cancel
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

      {meta && meta.totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 18 }}>
          <button className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Previous
          </button>
          <span className="muted" style={{ alignSelf: 'center' }}>
            Page {meta.pageNumber} of {meta.totalPages}
          </span>
          <button
            className="btn btn-secondary btn-sm"
            disabled={page >= meta.totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </button>
        </div>
      )}

      {formOpen && (
        <Modal
          title={editing ? 'Edit draft' : 'Request leave'}
          sub={editing ? `Request #${editing.id}` : 'Days are reserved from your balance on submit'}
          onClose={() => !busy && setFormOpen(false)}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setFormOpen(false)} disabled={busy}>
                Cancel
              </button>
              <button className="btn btn-secondary" onClick={() => void submitForm(true)} disabled={busy}>
                Save draft
              </button>
              <button className="btn btn-primary" onClick={() => void submitForm(false)} disabled={busy}>
                <IconSend size={15} /> {busy ? 'Submitting…' : editing ? 'Submit' : 'Submit request'}
              </button>
            </>
          }
        >
          {formError.length > 0 && (
            <div className="form-error" role="alert" ref={node => node?.scrollIntoView({ block: 'nearest' })}>
              Please fix the following:
              <ul>
                {formError.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="form-grid">
            <div className="field full">
              <label>
                Leave type <span className="req">*</span>
              </label>
              <select
                className="select"
                aria-label="Leave type"
                value={form.leaveTypeId || ''}
                onChange={(e) => {
                  const nextId = Number(e.target.value)
                  const nextType = types.find((t) => t.id === nextId)
                  const allowHalf = nextType?.allowHalfDay
                  setForm((f) => ({
                    ...f,
                    leaveTypeId: nextId,
                    isHalfDay: allowHalf ? f.isHalfDay : false,
                  }))
                }}
              >
                <option value="" disabled>
                  Select a type…
                </option>
                {types.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.code})
                  </option>
                ))}
              </select>
              {selectedType && myBalance && (
                <div className="balance-info">
                  <span className="balance-label">{selectedType.name} ({selectedType.code} · {formYear}) balance:</span>
                  <span className={`balance-value ${myBalance.availableDays <= 0 ? 'balance-low' : ''}`}>
                    {myBalance.availableDays.toFixed(1)} days available
                  </span>
                  <span className="balance-detail">
                    {myBalance.allocatedDays.toFixed(1)} allocated · {myBalance.usedDays.toFixed(1)} used
                  </span>
                </div>
              )}
            </div>
            <div className="field">
              <label>
                Start date <span className="req">*</span>
              </label>
              <input
                className="input"
                type="date"
                aria-label="Start date"
                value={form.startDate}
                min={editing ? undefined : today}
                onChange={(e) => {
                  const val = e.target.value
                  setForm((f) => ({
                    ...f,
                    startDate: val,
                    endDate: f.isHalfDay || !f.endDate || f.endDate < val ? val : f.endDate,
                  }))
                }}
              />
            </div>
            <div className="field">
              <label>
                End date <span className="req">*</span>
              </label>
              <input
                className="input"
                type="date"
                aria-label="End date"
                value={form.endDate}
                min={form.startDate || (editing ? undefined : today)}
                disabled={form.isHalfDay}
                onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
              />
              {form.startDate && form.endDate && form.endDate >= form.startDate && (
                crossesYear ? (
                  <span className="field-error-inline">Choose dates in the same leave year.</span>
                ) : daysRequested === null ? (
                  <span className="muted">{previewError === formYear ? 'Preview unavailable. Dates will be checked when you save.' : 'Checking dates…'}</span>
                ) : daysRequested === 0 ? (
                  <span className="field-error-inline">
                    Selected dates fall only on weekends/holidays (0 eligible leave days).
                  </span>
                ) : myBalance && daysRequested > myBalance.availableDays ? (
                  <span className="field-error-inline">
                    {pluralDays(daysRequested)} requested — exceeds available balance by {(daysRequested - myBalance.availableDays).toFixed(1)} day(s).
                  </span>
                ) : (
                  <span className="field-success-inline">
                    {pluralDays(daysRequested)} requested{myBalance ? ' · within available balance' : ''}.
                  </span>
                )
              )}
              {noticeShort && (
                <span className="field-error-inline">
                  Apply at least {pluralDays(selectedType.noticeDays)} in advance. You can still save a draft.
                </span>
              )}
            </div>
            <div className="field full">
              <label>Options</label>
              <div className="switch-row">
                <button
                  type="button"
                  className={`switch${form.isHalfDay ? ' on' : ''}`}
                  disabled={!halfDayAllowed}
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      isHalfDay: !f.isHalfDay,
                      endDate: !f.isHalfDay ? f.startDate : f.endDate,
                    }))
                  }
                  role="switch" aria-checked={form.isHalfDay} aria-label="Half day"
                />
                <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-2)' }}>
                  {halfDayAllowed ? 'Half day' : 'Full days only'}
                </span>
                {form.isHalfDay && (
                  <div className="seg" style={{ marginLeft: 'auto' }}>
                    <button
                      type="button"
                      className={form.halfDayType === 'AM' ? 'active' : ''}
                      onClick={() => setForm((f) => ({ ...f, halfDayType: 'AM' }))}
                    >
                      Morning
                    </button>
                    <button
                      type="button"
                      className={form.halfDayType === 'PM' ? 'active' : ''}
                      onClick={() => setForm((f) => ({ ...f, halfDayType: 'PM' }))}
                    >
                      Afternoon
                    </button>
                  </div>
                )}
              </div>
              {selectedType && (
                <div className="type-tip">
                  {selectedType.countCalendarDays ? 'Includes weekends and holidays' : 'Excludes weekends and holidays'}
                  {' · Maximum '}{pluralDays(selectedType.maxDaysPerRequest)} per request
                  {selectedType.noticeDays > 0 && ' · Notice of ' + pluralDays(selectedType.noticeDays)}
                </div>
              )}
            </div>
            <div className="field full">
              <label>
                Reason <span className="req">*</span>
              </label>
              <textarea
                className="textarea"
                placeholder="Tell your manager why you need this leave (10–500 characters)…"
                aria-label="Reason"
                value={form.reason}
                maxLength={500}
                onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
              />
              <span className="muted" style={{ textAlign: 'right' }}>
                {form.reason.trim().length}/500
              </span>
            </div>
          </div>
        </Modal>
      )}

      {formOpen && review && selectedType && (
        <ConfirmDialog title="Submit leave for approval?" confirmLabel="Submit request"
          onConfirm={() => submitForm(false, true)} onClose={() => setReview(false)}>
          <p><strong>{selectedType.name}</strong> · {formatRange(form.startDate, form.endDate)}
            {form.isHalfDay && ' (' + form.halfDayType + ')'}</p>
          <p>{daysRequested === null ? 'The server will calculate and reserve eligible days.' :
            'Submitting reserves ' + pluralDays(daysRequested) + ' from your ' + formYear + ' balance.'}</p>
          {myBalance && daysRequested !== null && <p>Available after submission · <strong>{pluralDays(myBalance.availableDays - daysRequested)}</strong></p>}
        </ConfirmDialog>
      )}

      {confirmCancel && (
        <Modal
          title="Cancel this request?"
          sub={`${confirmCancel.leaveType} · ${formatRange(confirmCancel.startDate, confirmCancel.endDate)}`}
          onClose={() => !busy && setConfirmCancel(null)}
          maxWidth={440}
          footer={
            <>
              <button className="btn btn-ghost" disabled={busy} onClick={() => setConfirmCancel(null)}>
                Keep it
              </button>
              <button className="btn btn-danger" disabled={busy} onClick={() => void doCancel()}>
                <IconX size={15} /> Cancel request
              </button>
            </>
          }
        >
          <p style={{ fontSize: 14, color: 'var(--text-2)' }}>
            {confirmCancel.status === 'Pending'
              ? `This will withdraw the request and return ${pluralDays(confirmCancel.numberOfDays)} to your balance.`
              : 'This draft will be discarded.'}
          </p>
        </Modal>
      )}
    </>
  )
}

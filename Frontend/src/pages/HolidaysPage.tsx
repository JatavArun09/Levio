import { useCalendar } from '../components/useCalendar'
import { useCallback, useEffect, useState } from 'react'
import { deleteData, getData, postData } from '../api/client'
import { ApiError } from '../api/client'
import type { Holiday } from '../api/types'
import { useAuth } from '../auth/useAuth'
import { useToast } from '../components/useToast'
import { IconChevronLeft, IconChevronRight, IconGift, IconPlus, IconTrash } from '../components/Icons'
import { EmptyState, LoadingPane, Modal } from '../components/ui'
import { ErrorAlert } from '../lib/form'

import { leaveYearOf } from '../components/format'

function monthShort(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', { month: 'short' })
}
function dayNum(date: string): string {
  return new Date(`${date}T00:00:00`).getDate().toString()
}
function weekday(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'long' })
}

export function HolidaysPage() {
  const { isHr } = useAuth()
  const toast = useToast()
  const { currentYear, yearStartMonth } = useCalendar()
  const [year, setYear] = useState(currentYear)
  const [items, setItems] = useState<Holiday[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [addOpen, setAddOpen] = useState(false)
  const [date, setDate] = useState('')
  const [name, setName] = useState('')
  const [formError, setFormError] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<Holiday | null>(null)

  const fetchYear = useCallback(() => getData<Holiday[]>(`/api/v1/holidays?year=${year}`), [year])

  const load = useCallback(async () => {
    setItems(null)
    try {
      const res = await fetchYear()
      setItems(res.data)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load holidays.')
    }
  }, [fetchYear])

  useEffect(() => {
    let cancelled = false
    fetchYear()
      .then((res) => {
        if (!cancelled) {
          setItems(res.data)
          setError(null)
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load holidays.')
      })
    return () => {
      cancelled = true
    }
  }, [fetchYear])

  const openAdd = () => {
    setDate('')
    setName('')
    setFormError([])
    setAddOpen(true)
  }

  const save = async () => {
    const errs: string[] = []
    if (date && leaveYearOf(date, yearStartMonth) !== year) errs.push('Choose a date in the selected leave year.')
    if (!date) errs.push('Pick a date.')
    const trimmed = name.trim()
    if (trimmed.length < 2 || trimmed.length > 100) errs.push('Name must be 2 to 100 characters.')
    if (trimmed.includes('<') || trimmed.includes('>')) errs.push('Name must be plain text.')
    if (errs.length) {
      setFormError(errs)
      return
    }
    setBusy(true)
    setFormError([])
    try {
      await postData<Holiday>('/api/v1/holidays', { date, name: trimmed })
      toast.success('Holiday added', `${trimmed} · ${date}`)
      setAddOpen(false)
      await load()
    } catch (err) {
      if (err instanceof ApiError) setFormError(err.errors.length ? err.errors : [err.message])
      else setFormError(['Something went wrong. Please try again.'])
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!confirmDelete || busy) return
    setBusy(true)
    try {
      await deleteData(`/api/v1/holidays/${confirmDelete.id}`)
      toast.success('Holiday removed', confirmDelete.name)
      setConfirmDelete(null)
      await load()
    } catch (err) {
      toast.error('Removal failed', err instanceof ApiError ? err.message : undefined)
      setConfirmDelete(null)
    } finally {
      setBusy(false)
    }
  }

  if (error) {
    return <ErrorAlert message={error} onRetry={load} />
  }
  if (!items) return <LoadingPane label="Loading holidays…" />

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Holiday calendar</h1>
          <div className="sub">
            {items.length === 0
              ? `No holidays configured for ${year} yet.`
              : `${items.length} holiday${items.length === 1 ? '' : 's'} in leave year ${year}`}
          </div>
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
            <button className="btn btn-primary" onClick={openAdd}>
              <IconPlus size={16} /> Add holiday
            </button>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<IconGift size={24} />}
            title="The calendar is empty"
            message={
              isHr
                ? 'Add public holidays so leave day counts stay accurate for everyone.'
                : 'No holidays have been published for this leave year.'
            }
            action={
              isHr ? (
                <button className="btn btn-primary btn-sm" onClick={openAdd}>
                  <IconPlus size={14} /> Add holiday
                </button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div className="holiday-grid">
          {items.map((h) => (
            <div className="holiday-card" key={h.id}>
              <div className="h-date">
                <div className="d">{dayNum(h.date)}</div>
                <div className="m">{monthShort(h.date)}</div>
              </div>
              <div className="h-name">
                <div>{h.name}</div>
                <div className="muted">{weekday(h.date)}</div>
              </div>
              {isHr && (
                <button
                  className="icon-btn h-del"
                  onClick={() => setConfirmDelete(h)}
                  aria-label={`Remove ${h.name}`}
                  title="Remove holiday"
                >
                  <IconTrash size={16} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {addOpen && (
        <Modal
          title="Add holiday"
          sub={`Leave year ${year}`}
          onClose={() => !busy && setAddOpen(false)}
          maxWidth={440}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setAddOpen(false)} disabled={busy}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={() => void save()} disabled={busy}>
                {busy ? 'Saving…' : 'Add holiday'}
              </button>
            </>
          }
        >
          {formError.length > 0 && (
            <div className="form-error">
              <ul>
                {formError.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="field">
            <label>
              Date <span className="req">*</span>
            </label>
            <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} autoFocus />
          </div>
          <div className="field">
            <label>
              Holiday name <span className="req">*</span>
            </label>
            <input
              className="input"
              type="text"
              placeholder="e.g. Diwali"
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
        </Modal>
      )}

      {confirmDelete && (
        <Modal
          title="Remove holiday?"
          sub={`${confirmDelete.name} · ${confirmDelete.date}`}
          onClose={() => !busy && setConfirmDelete(null)}
          maxWidth={420}
          footer={
            <>
              <button className="btn btn-ghost" disabled={busy} onClick={() => setConfirmDelete(null)}>
                Keep it
              </button>
              <button className="btn btn-danger" disabled={busy} onClick={() => void remove()}>
                <IconTrash size={15} /> Remove
              </button>
            </>
          }
        >
          <p style={{ fontSize: 14, color: 'var(--text-2)', margin: 0 }}>
            Future leave requests will count this day as working time again. Existing requests keep
            their stored duration.
          </p>
        </Modal>
      )}
    </>
  )
}

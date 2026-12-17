import { ApproveDialog } from '../components/ApproveDialog'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getData, postData } from '../api/client'
import { ApiError } from '../api/client'
import type { LeaveRequest, PageMeta } from '../api/types'
import { useAuth } from '../auth/useAuth'
import { useToast } from '../components/useToast'
import { IconCheck, IconCheckSquare, IconSearch, IconX } from '../components/Icons'
import { EmptyState, LoadingPane, Modal } from '../components/ui'
import { ErrorAlert } from '../lib/form'
import { formatDateTime, formatRange, initials, leaveCodeOf, pluralDays } from '../components/format'

export function ApprovalsPage() {
  const { isHr } = useAuth()
  const [approving, setApproving] = useState<LeaveRequest>()
  const toast = useToast()
  const [items, setItems] = useState<LeaveRequest[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [rejecting, setRejecting] = useState<LeaveRequest | null>(null)
  const [comment, setComment] = useState('')
  const [commentError, setCommentError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const [page, setPage] = useState(1)
  const [meta, setMeta] = useState<PageMeta | null>(null)
  const [revision, setRevision] = useState(0)
  const [loading, setLoading] = useState(true)
  const reload = () => {
    setLoading(true)
    setError(null)
    setRevision(n => n + 1)
  }

  useEffect(() => {
    let cancelled = false
    const timer = window.setTimeout(async () => {
      const params = new URLSearchParams({ pageNumber: String(page), pageSize: '12' })
      if (search.trim()) params.set('search', search.trim())
      try {
        const res = await getData<LeaveRequest[]>('/api/v1/leave-requests/pending?' + params)
        if (cancelled) return
        const lastPage = Math.max(1, res.meta?.totalPages ?? 1)
        if (page > lastPage) {
          setPage(lastPage)
          return
        }
        setItems(res.data)
        setMeta(res.meta)
        setLoading(false)
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load the approval queue.')
      }
    }, search ? 250 : 0)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [page, search, revision])

  const reject = async () => {
    if (!rejecting) return
    const text = comment.trim()
    if (text.length < 10 || text.length > 500) {
      setCommentError('Comment must be 10 to 500 characters.')
      return
    }
    if (text.includes('<') || text.includes('>')) {
      setCommentError('Comment must be plain text.')
      return
    }
    setBusy(true)
    setCommentError(null)
    try {
      await postData<LeaveRequest>(`/api/v1/leave-requests/${rejecting.id}/reject`, { comment: text })
      toast.success('Request rejected', 'The employee will see your comment and the days return to their balance.')
      window.dispatchEvent(new Event('levio:approvals-changed'))
      setRejecting(null)
      setComment('')
      reload()
    } catch (err) {
      setCommentError(err instanceof ApiError ? (err.errors[0] ?? err.message) : 'Rejection failed.')
    } finally {
      setBusy(false)
    }
  }

  if (error) {
    return <ErrorAlert message={error} onRetry={reload} />
  }
  if (!items) return <LoadingPane label="Loading approval queue…" />

  const total = meta?.totalCount ?? items.length
  const changePage = (value: number) => {
    setLoading(true)
    setPage(value)
  }

  return (
    <>
      {approving && <ApproveDialog request={approving} onClose={() => setApproving(undefined)}
        onApproved={reload} />}
      <div className="page-head">
        <div>
          <h1>Pending approvals</h1>
          <div className="sub">
            {loading ? 'Updating…' : total + (total === 1 ? ' request' : ' requests') + (search.trim() ? ' matching your search' : ' awaiting your decision')}
          </div>
        </div>
        <div className="search-box">
            <IconSearch size={15} />
            <input
              type="search"
              placeholder="Filter by employee or type…"
              value={search}
              maxLength={100}
              aria-label="Search pending approvals"
              onChange={(e) => { setSearch(e.target.value); changePage(1) }}
            />
        </div>
      </div>

      {loading ? <LoadingPane label="Loading approvals…" /> : items.length === 0 && !search.trim() ? (
        <div className="card">
          <EmptyState
            icon={<IconCheckSquare size={24} />}
            title="All caught up"
            message="New requests from your team will appear here the moment they are submitted."
          />
        </div>
      ) : items.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<IconSearch size={24} />}
            title="No matching requests"
            message="Try adjusting your search query."
          />
        </div>
      ) : (
        <div className="grid-2">
          {items.map((r) => {
            const needsHr = (r.approverLevel ?? 1) >= 2
            const disabledByLevel = needsHr && !isHr
            return (
              <div className="card approval-card card-hover" key={r.id}>
                <div className="approval-top">
                  <div className="avatar">{initials(r.employeeName || `E${r.userId}`)}</div>
                  <div className="who">
                    <div className="n">{r.employeeName || `Employee #${r.userId}`}</div>
                    <div className="m">Applied {formatDateTime(r.appliedAt)}</div>
                  </div>
                  {needsHr && <span className="badge badge-plain badge-pending">Level {r.approverLevel} · HR</span>}
                  <span className="balance-code">{leaveCodeOf(r)}</span>
                </div>

                <div className="approval-facts">
                  <div className="fact">
                    <div className="f-label">Leave type</div>
                    <div className="f-value">{r.leaveType}</div>
                  </div>
                  <div className="fact">
                    <div className="f-label">Dates</div>
                    <div className="f-value">{formatRange(r.startDate, r.endDate)}</div>
                  </div>
                  <div className="fact">
                    <div className="f-label">Duration</div>
                    <div className="f-value">
                      {pluralDays(r.numberOfDays)}
                      {r.isHalfDay ? ` · ${r.halfDayType}` : ''}
                    </div>
                  </div>
                </div>

                <div className="approval-reason">{r.reason}</div>

                <div className="approval-actions">
                  <Link to={`/requests/${r.id}`} className="btn btn-ghost btn-sm" style={{ marginRight: 'auto' }}>
                    Details
                  </Link>
                  <button
                    className="btn btn-secondary btn-sm"
                    disabled={busy || disabledByLevel}
                    onClick={() => {
                      setRejecting(r)
                      setComment('')
                      setCommentError(null)
                    }}
                  >
                    <IconX size={14} /> Reject
                  </button>
                  <button
                    className="btn btn-success btn-sm"
                    disabled={busy || disabledByLevel}
                    onClick={() => setApproving(r)}
                  >
                    <IconCheck size={14} /> Approve
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {!loading && meta && meta.totalPages > 1 && (
        <nav className="pagination" aria-label="Approval pages">
          <button className="btn btn-secondary btn-sm" disabled={busy || page === 1} onClick={() => changePage(page - 1)}>Previous</button>
          <span>Page {page} of {meta.totalPages}</span>
          <button className="btn btn-secondary btn-sm" disabled={busy || page >= meta.totalPages} onClick={() => changePage(page + 1)}>Next</button>
        </nav>
      )}

      {rejecting && (
        <Modal
          title="Reject request"
          sub={`${rejecting.employeeName ?? 'Employee'} · ${rejecting.leaveType} · ${formatRange(rejecting.startDate, rejecting.endDate)}`}
          onClose={() => !busy && setRejecting(null)}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setRejecting(null)} disabled={busy}>
                Keep pending
              </button>
              <button className="btn btn-danger" onClick={() => void reject()} disabled={busy}>
                {busy ? 'Rejecting…' : 'Reject request'}
              </button>
            </>
          }
        >
          <p style={{ fontSize: 13.5, color: 'var(--text-2)', margin: 0 }}>
            The employee sees your comment, and {pluralDays(rejecting.numberOfDays)} return to their
            available balance immediately.
          </p>
          <div className="field">
            <label>
              Comment to employee <span className="req">*</span>
            </label>
            <textarea
              className="textarea"
              placeholder="Explain why this request cannot be approved (10–500 characters)…"
              value={comment}
              maxLength={500}
              onChange={(e) => setComment(e.target.value)}
              autoFocus
            />
            <span className="muted" style={{ textAlign: 'right' }}>
              {comment.trim().length}/500
            </span>
          </div>
          {commentError && <div className="form-error">{commentError}</div>}
        </Modal>
      )}
    </>
  )
}

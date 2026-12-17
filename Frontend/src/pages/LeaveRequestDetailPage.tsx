import { ApproveDialog } from '../components/ApproveDialog'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { deleteData, getData, postData } from '../api/client'
import { ApiError } from '../api/client'
import type { LeaveRequest } from '../api/types'
import { useAuth } from '../auth/useAuth'
import { useToast } from '../components/useToast'
import { IconCheck, IconChevronLeft, IconClipboard, IconWallet, IconX } from '../components/Icons'
import { EmptyState, LoadingPane, Modal, StatusBadge } from '../components/ui'
import { ErrorAlert } from '../lib/form'
import { formatDateTime, formatRange, leaveCodeOf, pluralDays } from '../components/format'

export function LeaveRequestDetailPage() {
  const { user, isManager, isHr } = useAuth()
  const [approving, setApproving] = useState<LeaveRequest>()
  const toast = useToast()
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const requestId = Number(id)
  const [request, setRequest] = useState<LeaveRequest | null>(null)
  const [error, setError] = useState<string | null>(() =>
    Number.isNaN(requestId) || requestId <= 0 ? 'Invalid request id.' : null
  )
  const [busy, setBusy] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [rejectOpen, setRejectOpen] = useState(false)
  const [comment, setComment] = useState('')
  const [commentError, setCommentError] = useState<string | null>(null)

  const load = useCallback(async (rid: number) => {
    setBusy(true)
    setError(null)
    try {
      const res = await getData<LeaveRequest>(`/api/v1/leave-requests/${rid}`)
      setRequest(res.data)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load request details.')
    } finally {
      setBusy(false)
    }
  }, [])

  useEffect(() => {
    if (Number.isNaN(requestId) || requestId <= 0) return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load(requestId)
  }, [id, load, requestId])

  const goBack = () => {
    if (window.history.length > 1) navigate(-1)
    else navigate('/requests', { replace: true })
  }

  const doCancel = async () => {
    if (!request) return
    setBusy(true)
    try {
      await deleteData(`/api/v1/leave-requests/${request.id}`)
      toast.success('Request cancelled', 'Reserved days returned to your balance.')
      setConfirmCancel(false)
      window.dispatchEvent(new Event('levio:approvals-changed'))
      await load(request.id)
    } catch (err) {
      setConfirmCancel(false)
      toast.error('Cancellation failed', err instanceof ApiError ? err.message : undefined)
    } finally {
      setBusy(false)
    }
  }

  const doReject = async () => {
    if (!request) return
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
      await postData<LeaveRequest>(`/api/v1/leave-requests/${request.id}/reject`, { comment: text })
      toast.success('Request rejected', 'Reserved days returned to the employee’s balance.')
      window.dispatchEvent(new Event('levio:approvals-changed'))
      setRejectOpen(false)
      setComment('')
      await load(request.id)
    } catch (err) {
      setCommentError(err instanceof ApiError ? (err.errors[0] ?? err.message) : 'Rejection failed.')
    } finally {
      setBusy(false)
    }
  }

  if (error) {
    return <ErrorAlert message={error} onRetry={() => void load(requestId)} />
  }
  if (busy && !request) return <LoadingPane label="Loading request…" />

  const isOwner = request && user && request.userId === user.id
  const canDecide =
    request &&
    request.status === 'Pending' &&
    isManager &&
    !isOwner &&
    ((request.approverLevel ?? 1) < 2 || isHr)

  return (
    <>
      {approving && <ApproveDialog request={approving} onClose={() => setApproving(undefined)}
        onApproved={setRequest} />}
      <div className="page-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="btn btn-secondary btn-sm" onClick={goBack}>
            <IconChevronLeft size={15} /> Back
          </button>
          <div>
            <h1>Request #{request?.id ?? '—'}</h1>
            <div className="sub">
              {request ? `${request.employeeName || `Employee #${request.userId}`} · ${formatDateTime(request.appliedAt)}` : 'Loading request…'}
            </div>
          </div>
        </div>
        {request && <StatusBadge status={request.status} />}
      </div>

      {!request ? (
        <div className="card">
          <EmptyState
            icon={<IconClipboard size={24} />}
            title="Request not found"
            message="The leave request could not be found or you don't have access to it."
          />
        </div>
      ) : (
        <div className="grid-main">
          <div className="card card-pad">
            <div className="section-head">
              <div className="card-title"><IconClipboard size={17} /> Request details</div>
              <span className="balance-code">{leaveCodeOf(request)}</span>
            </div>
            <div className="profile-info">
              <div className="detail-row">
                <span className="label">Employee</span>
                <span className="value">{request.employeeName || `Employee #${request.userId}`}</span>
              </div>
              <div className="detail-row">
                <span className="label">Leave type</span>
                <span className="value">
                  <span className="type-pill">
                    <span className={`type-dot dot-${leaveCodeOf(request)}`} />
                    {request.leaveType}
                  </span>
                </span>
              </div>
              <div className="detail-row">
                <span className="label">Dates</span>
                <span className="value">{formatRange(request.startDate, request.endDate)}</span>
              </div>
              <div className="detail-row">
                <span className="label">Duration</span>
                <span className="value">
                  {pluralDays(request.numberOfDays)}
                  {request.isHalfDay ? ` · half day (${request.halfDayType})` : ''}
                </span>
              </div>
              <div className="detail-row">
                <span className="label">Status</span>
                <span className="value"><StatusBadge status={request.status} /></span>
              </div>
              <div className="detail-row">
                <span className="label">Reason</span>
                <span className="value" style={{ whiteSpace: 'pre-wrap', fontWeight: 500 }}>{request.reason}</span>
              </div>
              {request.rejectionComment && (
                <div className="detail-row">
                  <span className="label">Manager comment</span>
                  <span className="value" style={{ color: 'var(--danger)' }}>{request.rejectionComment}</span>
                </div>
              )}
              {request.approvedAt && (
                <div className="detail-row">
                  <span className="label">Decided on</span>
                  <span className="value">{formatDateTime(request.approvedAt)}</span>
                </div>
              )}
            </div>
          </div>

          <div className="card card-pad">
            <div className="section-head">
              <div className="card-title"><IconWallet size={17} /> Actions</div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {canDecide && (
                <>
                  <button className="btn btn-success btn-block" disabled={busy} onClick={() => setApproving(request)}>
                    <IconCheck size={15} /> Approve request
                  </button>
                  <button
                    className="btn btn-secondary btn-block"
                    disabled={busy}
                    onClick={() => { setRejectOpen(true); setComment(''); setCommentError(null) }}
                  >
                    <IconX size={15} /> Reject request
                  </button>
                </>
              )}
              {isOwner && (request.status === 'Draft' || request.status === 'Pending') && (
                <button
                  className="btn btn-danger btn-block"
                  disabled={busy}
                  onClick={() => setConfirmCancel(true)}
                >
                  <IconX size={15} /> Cancel request
                </button>
              )}
              {!canDecide && !(isOwner && (request.status === 'Draft' || request.status === 'Pending')) && (
                <div className="muted" style={{ padding: '4px 0' }}>
                  No further action available for a {request.status.toLowerCase()} request.
                </div>
              )}
              <button className="btn btn-secondary btn-block" onClick={goBack}>
                <IconChevronLeft size={15} /> Back
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmCancel && request && (
        <Modal
          title="Cancel this request?"
          sub={`${request.leaveType} · ${formatRange(request.startDate, request.endDate)}`}
          onClose={() => !busy && setConfirmCancel(false)}
          maxWidth={440}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setConfirmCancel(false)} disabled={busy}>
                Keep it
              </button>
              <button className="btn btn-danger" onClick={() => void doCancel()} disabled={busy}>
                <IconX size={15} /> {busy ? 'Cancelling…' : 'Cancel request'}
              </button>
            </>
          }
        >
          <p style={{ fontSize: 14, color: 'var(--text-2)', margin: 0 }}>
            {request.status === 'Pending'
              ? `This will withdraw the request and return ${pluralDays(request.numberOfDays)} to your balance.`
              : 'This draft will be discarded.'}
          </p>
        </Modal>
      )}

      {rejectOpen && request && (
        <Modal
          title="Reject request"
          sub={`${request.employeeName ?? 'Employee'} · ${request.leaveType}`}
          onClose={() => !busy && setRejectOpen(false)}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setRejectOpen(false)} disabled={busy}>
                Keep pending
              </button>
              <button className="btn btn-danger" onClick={() => void doReject()} disabled={busy}>
                {busy ? 'Rejecting…' : 'Reject request'}
              </button>
            </>
          }
        >
          <div className="field">
            <label>Comment to employee <span className="req">*</span></label>
            <textarea
              className="textarea"
              placeholder="Explain why this request cannot be approved (10–500 characters)…"
              value={comment}
              maxLength={500}
              onChange={(e) => setComment(e.target.value)}
              autoFocus
            />
            <span className="muted" style={{ textAlign: 'right' }}>{comment.trim().length}/500</span>
          </div>
          {commentError && <div className="form-error">{commentError}</div>}
        </Modal>
      )}
    </>
  )
}

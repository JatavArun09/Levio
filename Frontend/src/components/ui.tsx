import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ErrorAlert } from '../lib/form'
import { IconX } from './Icons'
import type { LeaveStatus } from '../api/types'

export function Modal({
  title,
  sub,
  onClose,
  children,
  footer,
  maxWidth,
}: {
  title: string
  sub?: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  maxWidth?: number
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => {
      element.close()
    }
  }, [])

  return (
    <dialog ref={dialog} className="modal" aria-label={title}
      style={maxWidth ? { maxWidth } : undefined}
      onCancel={event => { event.preventDefault(); onClose() }}
      onMouseDown={event => {
        if (event.target !== event.currentTarget) return
        const box = event.currentTarget.getBoundingClientRect()
        if (event.clientX < box.left || event.clientX > box.right ||
            event.clientY < box.top || event.clientY > box.bottom) onClose()
      }}>
        <div className="modal-head">
          <div>
            <h3>{title}</h3>
            {sub && <div className="sub">{sub}</div>}
          </div>
          <button className="icon-btn close" onClick={onClose} aria-label="Close">
            <IconX size={17} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
    </dialog>
  )
}

export function ConfirmDialog({ title, children, confirmLabel, onConfirm, onClose, danger = false }: {
  title: string
  children: ReactNode
  confirmLabel: string
  onConfirm: () => Promise<void>
  onClose: () => void
  danger?: boolean
}) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const confirm = async () => {
    if (saving) return
    setSaving(true)
    setError('')
    try {
      await onConfirm()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not complete the action. Try again.')
      setSaving(false)
    }
  }
  return (
    <Modal title={title} maxWidth={450} onClose={() => !saving && onClose()} footer={
      <>
        <button className="btn btn-secondary" onClick={onClose} disabled={saving}>Cancel</button>
        <button className={danger ? 'btn btn-danger' : 'btn btn-primary'} onClick={confirm} disabled={saving}>
          {saving ? 'Saving…' : confirmLabel}
        </button>
      </>
    }>
      {children}
      {error && <ErrorAlert message={error} />}
    </Modal>
  )
}

export function StatusBadge({ status }: { status: LeaveStatus }) {
  const cls =
    status === 'Approved'
      ? 'badge-approved'
      : status === 'Pending'
        ? 'badge-pending'
        : status === 'Rejected'
          ? 'badge-rejected'
          : 'badge-cancelled'
  return <span className={`badge ${cls}`}>{status}</span>
}

export function EmptyState({
  icon,
  title,
  message,
  action,
}: {
  icon: ReactNode
  title: string
  message: string
  action?: ReactNode
}) {
  return (
    <div className="empty">
      <div className="e-icon">{icon}</div>
      <h4>{title}</h4>
      <p>{message}</p>
      {action && <div style={{ marginTop: 16 }}>{action}</div>}
    </div>
  )
}

export function LoadingPane({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="loading-pane" role="status">
      <div className="spinner spinner-lg" />
      <span>{label}</span>
    </div>
  )
}

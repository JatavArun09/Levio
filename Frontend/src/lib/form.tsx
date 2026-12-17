import { IconAlert } from '../components/Icons'

export function ErrorAlert({ message, onDismiss, onRetry }: {
  message: string
  onDismiss?: () => void
  onRetry?: () => void
}) {
  return (
    <div className="error-alert" role="alert">
      <IconAlert size={16} />
      <span>{message}</span>
      {onRetry && <button className="btn btn-ghost btn-sm" onClick={onRetry}>Try again</button>}
      {onDismiss && (
        <button className="btn btn-ghost" onClick={onDismiss} aria-label="Dismiss">
          ✕
        </button>
      )}
    </div>
  )
}

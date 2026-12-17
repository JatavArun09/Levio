import { useCallback, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { IconCheck, IconInfo, IconAlert } from './Icons'
import { ToastContext } from './useToast'
import type { ToastItem, ToastKind, ToastContextValue } from './useToast'

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const nextId = useRef(1)

  const remove = useCallback((id: number) => {
    setItems((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const push = useCallback(
    (kind: ToastKind, title: string, message?: string) => {
      const id = nextId.current++
      setItems((prev) => [...prev.slice(-3), { id, kind, title, message }])
      window.setTimeout(() => remove(id), kind === 'error' ? 5200 : 3800)
    },
    [remove],
  )

  const value = useMemo<ToastContextValue>(
    () => ({
      push,
      success: (title, message) => push('success', title, message),
      error: (title, message) => push('error', title, message),
    }),
    [push],
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast ${t.kind}`}>
            <span className="t-icon">
              {t.kind === 'success' ? <IconCheck size={18} /> : t.kind === 'error' ? <IconAlert size={18} /> : <IconInfo size={18} />}
            </span>
            <div>
              <div className="t-title">{t.title}</div>
              {t.message && <div className="t-msg">{t.message}</div>}
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

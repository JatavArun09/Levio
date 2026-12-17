import { useLayoutEffect, useState } from 'react'

const key = 'levio.theme'

function initialTheme() {
  try {
    const value = localStorage.getItem(key)
    if (value === 'light' || value === 'dark') return value
  } catch { /* Private browsing may restrict storage. */ }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function ThemeToggle() {
  const [theme, setTheme] = useState(initialTheme)
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])
  const nextTheme = theme === 'dark' ? 'light' : 'dark'
  const label = 'Switch to ' + nextTheme + ' mode'
  return (
    <button type="button" className="icon-btn theme-toggle" title={label} aria-label={label}
      onClick={() => {
        setTheme(nextTheme)
        try { localStorage.setItem(key, nextTheme) } catch { /* Keep the in-memory preference. */ }
      }}>
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        {theme === 'dark'
          ? <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></>
          : <path d="M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z"/>}
      </svg>
    </button>
  )
}

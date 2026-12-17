import { useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { ApiError } from '../api/client'
import { IconAlert, IconEye, IconEyeOff } from '../components/Icons'
import { ThemeToggle } from '../components/ThemeToggle'

export function LoginPage() {
  const { status, login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (status === 'authenticated') return <Navigate to="/" replace />
  if (status === 'loading') {
    return (
      <div className="loading-pane" style={{ minHeight: '100vh' }}>
        <div className="spinner spinner-lg" />
        <span>Preparing your workspace…</span>
      </div>
    )
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!email.trim() || !password) {
      setError('Enter your email and password.')
      return
    }
    setBusy(true)
    try {
      await login(email.trim(), password)
      navigate('/', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Sign in failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login-wrap">
      <main className="login-main">
        <header className="login-header">
          <div className="wordmark"><img src="/favicon.svg" width="41" height="41" alt="" />Levio</div>
          <ThemeToggle />
        </header>
        <div className="login-card">
          <h1>Welcome back</h1>
          <p className="sub">Sign in to manage your leave and track your requests.</p>

          <form className="login-form" onSubmit={submit}>
            {error && (
              <div role="alert" className="form-error" style={{ display: 'flex', gap: 9, alignItems: 'flex-start' }}>
                <IconAlert size={16} />
                <span>{error}</span>
              </div>
            )}
            <div className="field">
              <label htmlFor="email">Work email</label>
              <input
                id="email"
                className="input"
                type="email"
                autoComplete="username"
                placeholder="you@company.com" required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="password">Password</label>
              <div className="input-group">
                <input
                  id="password"
                  className="input"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password" required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="input-addon"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <IconEyeOff size={17} /> : <IconEye size={17} />}
                </button>
              </div>
            </div>
            <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
              {busy ? <span className="spinner" /> :
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12H20M13 5L20 12 13 19"/></svg>}
            </button>
          </form>

          <div className="login-hint">
            Need access? Contact your HR team.
          </div>
        </div>
      </main>
      <aside className="login-aside" aria-label="Leave management">
        <p>Time off,<br /><em>well planned.</em></p>
      </aside>
    </div>
  )
}

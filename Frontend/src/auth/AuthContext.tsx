import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { loginRequest, logoutRequest, meRequest, setAccessToken } from '../api/client'
import type { AuthUser } from '../api/types'
import { AuthContext } from './useAuth'
import type { AuthStatus, AuthContextValue } from './useAuth'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [user, setUser] = useState<AuthUser | null>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const me = await meRequest()
        if (cancelled) return
        if (me) {
          setUser({
            ...me,
            fullName: me.fullName || me.email.split('@')[0],
            employeeCode: me.employeeCode ?? '',
          })
          setStatus('authenticated')
        } else {
          setStatus('anonymous')
        }
      } catch {
        if (!cancelled) setStatus('anonymous')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const result = await loginRequest(email, password)
    setAccessToken(result.accessToken)
    setUser(result.user)
    setStatus('authenticated')
  }, [])

  const updateUser = useCallback((patch: Partial<AuthUser>) => {
    setUser((prev) => prev ? { ...prev, ...patch } : null)
  }, [])

  const logout = useCallback(async () => {
    await logoutRequest()
    setUser(null)
    setStatus('anonymous')
  }, [])

  const value = useMemo<AuthContextValue>(() => {
    const roles = user?.roles ?? []
    return {
      status,
      user,
      isManager: roles.includes('Manager') || roles.includes('HRAdmin'),
      isHr: roles.includes('HRAdmin'),
      login,
      updateUser,
      logout,
    }
  }, [status, user, login, updateUser, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

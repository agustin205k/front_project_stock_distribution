import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { enterAdminToken, getToken, leaveAdminToken, setToken } from '@/shared/api'
import { authApi } from '../api/auth.api'
import type { AuthUser, LoginPayload } from '../types'
import { AuthContext } from './useAuth'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true

    async function bootstrap() {
      if (!getToken()) return
      try {
        const profile = await authApi.me()
        if (active) setUser(profile)
      } catch {
        setToken(null)
        if (active) setUser(null)
      }
    }

    bootstrap().finally(() => {
      if (active) setLoading(false)
    })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const handleUnauthorized = () => setUser(null)
    window.addEventListener('auth:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized)
  }, [])

  const login = useCallback(async (payload: LoginPayload) => {
    const result = await authApi.login(payload)
    setToken(result.token)
    setUser(result.user)
    return result.user
  }, [])

  const unlockAdmin = useCallback(async (code: string) => {
    const result = await authApi.unlockAdmin(code)
    enterAdminToken(result.token)
    setUser(result.user)
  }, [])

  const lockAdmin = useCallback(() => {
    leaveAdminToken()
    setUser((current) => (current && getToken() ? { ...current, role: 'repartidor' } : null))
  }, [])

  const logout = useCallback(() => {
    setToken(null)
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({ user, loading, login, unlockAdmin, lockAdmin, logout }),
    [user, loading, login, unlockAdmin, lockAdmin, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

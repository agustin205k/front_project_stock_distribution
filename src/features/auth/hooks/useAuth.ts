import { createContext, useContext } from 'react'
import type { AuthUser, LoginPayload } from '../types'

export interface AuthContextValue {
  user: AuthUser | null
  loading: boolean
  login: (payload: LoginPayload) => Promise<AuthUser>
  /** Abre administración con el código de seguridad. */
  unlockAdmin: (code: string) => Promise<void>
  /** Vuelve a la vista de reparto sin cerrar la sesión. */
  lockAdmin: () => void
  logout: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth debe usarse dentro de AuthProvider')
  }
  return context
}

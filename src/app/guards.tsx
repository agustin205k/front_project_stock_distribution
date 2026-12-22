import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/features/auth'

export function RequireAuth() {
  const { user, loading } = useAuth()

  if (loading) {
    return <p className="page-loading">Cargando…</p>
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return <Outlet />
}

export function RequireAdmin() {
  const { user } = useAuth()
  const location = useLocation()

  if (user?.role !== 'admin') {
    return <Navigate to="/administracion" replace state={{ from: location.pathname }} />
  }

  return <Outlet />
}

export function RoleHome() {
  const { user, loading } = useAuth()

  if (loading) {
    return <p className="page-loading">Cargando…</p>
  }

  if (!user) {
    return <Navigate to="/tienda" replace />
  }

  return <Navigate to={user.role === 'admin' ? '/dashboard' : '/reparto'} replace />
}

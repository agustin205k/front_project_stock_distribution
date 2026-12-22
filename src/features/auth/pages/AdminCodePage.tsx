import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { ApiError } from '@/shared/api'
import { useAuth } from '../hooks/useAuth'

/** Pide el código de seguridad y después sigue a la pantalla que se quería abrir. */
function AdminCodePage() {
  const { user, unlockAdmin } = useAuth()
  const location = useLocation()
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (user?.role === 'admin') {
    const from = (location.state as { from?: string } | null)?.from
    return <Navigate to={from ?? '/dashboard'} replace />
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await unlockAdmin(code)
    } catch (err) {
      setCode('')
      setError(err instanceof ApiError ? err.message : 'No se pudo comprobar el código. Intentá de nuevo.')
      setSubmitting(false)
    }
  }

  return (
    <div className="login-screen">
      <div className="login-card">
        <header className="login-brand">
          <h1>Administración</h1>
          <p>Ingresá el código de seguridad</p>
        </header>
        <form className="login-form" onSubmit={handleSubmit}>
          <label>
            Código de seguridad
            <input
              type="password"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              autoComplete="off"
              maxLength={100}
              autoFocus
              required
            />
          </label>

          {error && (
            <p className="login-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" disabled={submitting}>
            {submitting ? 'Comprobando…' : 'Entrar'}
          </button>
        </form>
      </div>
      <Link className="login-store-link" to="/reparto">
        Volver al reparto
      </Link>
    </div>
  )
}

export default AdminCodePage

import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import LoginForm from '../components/LoginForm'

function LoginPage() {
  const { user, loading } = useAuth()

  if (!loading && user) {
    return <Navigate to={user.role === 'admin' ? '/dashboard' : '/reparto'} replace />
  }

  return (
    <div className="login-screen">
      <div className="login-card">
        <header className="login-brand">
          <h1>Azahares</h1>
          <p>Distribución de soda y agua</p>
        </header>
        <LoginForm />
      </div>
      <Link className="login-store-link" to="/tienda">
        Hacer un pedido
      </Link>
    </div>
  )
}

export default LoginPage


import { useState } from 'react'
import { useForm } from 'react-hook-form'
import {
  Container,
  Card,
  Form,
  Button,
  InputGroup,
} from 'react-bootstrap'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { login } from '../../../shared/api/api'
import '../../../styles/app.css'

type LoginData = {
  email: string
  password: string
}

function Login() {
  const [showPassword, setShowPassword] = useState(false)
  const [loginError, setLoginError] = useState('')
  const [sending, setSending] = useState(false)
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const expired = params.has('expired')

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginData>()

  async function onSubmit(data: LoginData) {
    if (sending) return

    setSending(true)
    setLoginError('')

    try {
      await login(data.email, data.password)
      navigate('/')
    } catch (error) {
      const code =
        error instanceof Error ? error.message : 'ERROR-SERVIDOR'

      if (code === 'CREDENCIALES-INVALIDAS') {
        setLoginError('Correo o contraseña incorrectos')
      } else if (code === 'DEMASIADOS-INTENTOS') {
        setLoginError(
          'Demasiados intentos de ingreso. Probá de nuevo en unos minutos.',
        )
      } else if (code === 'ERROR-CONEXION') {
        setLoginError(
          'No se pudo conectar con el servidor. Verificá que esté en marcha.',
        )
      } else {
        setLoginError('Error al iniciar sesión. Intentá nuevamente.')
      }
    } finally {
      setSending(false)
    }
  }

  return (
    <main className="login-page">
      <Container className="login-container">
        <Card className="login-card border-0 shadow">
          <Card.Body className="p-4 p-md-5">
            <div className="text-center mb-4">
              <img
                className="login-logo"
                src="/logo-azahares-CSBy2-4i.jpeg"
                alt="Logo de Azahares del Tafí"
              />

              <h1 className="login-title">Azahares del Tafí</h1>

              <p className="login-subtitle">
                Sistema de gestión y reparto
              </p>

              <p className="mb-0">
                El administrador ingresa una sola vez para habilitar este
                celular.
              </p>
            </div>

            {expired && !loginError && (
              <p className="text-danger mb-3">
                Tu sesión venció. Ingresá de nuevo.
              </p>
            )}

            <Form onSubmit={handleSubmit(onSubmit)} noValidate>
              <Form.Group className="mb-3" controlId="email">
                <Form.Label>Correo electrónico</Form.Label>

                <Form.Control
                  type="email"
                  placeholder="admin@aguaysoda.com"
                  size="lg"
                  isInvalid={!!errors.email}
                  {...register('email', {
                    required: 'El correo es obligatorio',
                    pattern: {
                      value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                      message: 'Ingresá un correo válido',
                    },
                  })}
                />

                <Form.Control.Feedback type="invalid">
                  {errors.email?.message}
                </Form.Control.Feedback>
              </Form.Group>

              <Form.Group className="mb-4" controlId="password">
                <Form.Label>Contraseña</Form.Label>

                <InputGroup hasValidation>
                  <Form.Control
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Ingresá tu contraseña"
                    size="lg"
                    isInvalid={!!errors.password}
                    {...register('password', {
                      required: 'La contraseña es obligatoria',
                    })}
                  />

                  <Button
                    variant="outline-secondary"
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? 'Ocultar' : 'Mostrar'}
                  </Button>

                  <Form.Control.Feedback type="invalid">
                    {errors.password?.message}
                  </Form.Control.Feedback>
                </InputGroup>
              </Form.Group>

              {loginError && (
                <p className="text-danger mb-3">
                  {loginError}
                </p>
              )}

              <Button
                type="submit"
                variant="primary"
                size="lg"
                className="login-button w-100"
                disabled={sending}
              >
                {sending ? 'Ingresando…' : 'Ingresar'}
              </Button>
            </Form>

            <p className="login-footer text-center mb-0 mt-4">
              Agua de calidad, siempre cerca.
            </p>
          </Card.Body>
        </Card>

        <Link className="login-store-link" to="/tienda">
          Hacer un pedido
        </Link>

        <p className="copyright text-center mt-4">
          © 2026 Azahares del Tafí
        </p>
      </Container>
    </main>
  )
}

export default Login

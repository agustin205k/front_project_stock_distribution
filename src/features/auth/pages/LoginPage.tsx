
import { useState, type FormEvent } from 'react'
import { useForm } from 'react-hook-form'
import {
  Container,
  Card,
  Form,
  Button,
  InputGroup,
} from 'react-bootstrap'
import { Link, useSearchParams } from 'react-router'
import AdminCodeForm from '../../../app/layout/AdminCodeForm'
import { checkCredentials, enterAdmin } from '../../../shared/api/api'
import { messageOf } from '../../../shared/api/request'
import '../../../styles/app.css'

type LoginData = {
  email: string
  password: string
}

function Login() {
  const [showPassword, setShowPassword] = useState(false)
  const [loginError, setLoginError] = useState('')
  const [sending, setSending] = useState(false)
  // Con el email y la contraseña correctos se pasa a pedir el código.
  const [credentials, setCredentials] = useState<
    (LoginData & { token: string }) | null
  >(null)
  const [code, setCode] = useState('')
  const [choosing, setChoosing] = useState(false)
  const [codeSaved, setCodeSaved] = useState(false)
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
      const token = await checkCredentials(data.email, data.password)
      setCredentials({ ...data, token })
    } catch (error) {
      setLoginError(messageOf(error))
    } finally {
      setSending(false)
    }
  }

  async function enter(event: FormEvent) {
    event.preventDefault()

    if (!credentials) return

    setSending(true)
    setLoginError('')

    try {
      await enterAdmin(credentials.email, credentials.password, code)
      // Recarga para que todas las pantallas tomen el permiso nuevo.
      window.location.assign('/dashboard')
    } catch (error) {
      setLoginError(messageOf(error))
      setCode('')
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

              <h2 className="h5 mb-0">
                {choosing ? 'Elegir código' : 'Entrar a administración'}
              </h2>
            </div>

            {expired && !loginError && !credentials && (
              <p className="text-danger mb-3">
                Tu sesión venció. Ingresá de nuevo.
              </p>
            )}

            {credentials && choosing && (
              <AdminCodeForm
                token={credentials.token}
                onSaved={() => {
                  setChoosing(false)
                  setCodeSaved(true)
                  setLoginError('')
                }}
                onCancel={() => setChoosing(false)}
              />
            )}

            {credentials && !choosing && (
              <Form onSubmit={(event) => void enter(event)}>
                {codeSaved && !loginError && (
                  <p className="text-success mb-3">
                    Código guardado. Ya podés entrar.
                  </p>
                )}

                <Form.Group className="mb-4" controlId="admin-code">
                  <Form.Label>Código de seguridad</Form.Label>
                  <Form.Control
                    type="password"
                    autoComplete="off"
                    autoFocus
                    size="lg"
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    disabled={sending}
                  />
                </Form.Group>

                {loginError && (
                  <p className="text-danger mb-3">{loginError}</p>
                )}

                <Button
                  type="submit"
                  size="lg"
                  className="login-button w-100"
                  disabled={sending || !code.trim()}
                >
                  {sending ? 'Entrando…' : 'Entrar'}
                </Button>
                <Button
                  type="button"
                  variant="link"
                  className="w-100 mt-2"
                  disabled={sending}
                  onClick={() => {
                    setCode('')
                    setChoosing(true)
                  }}
                >
                  Elegir o cambiar el código
                </Button>
              </Form>
            )}

            {!credentials && (
            <Form onSubmit={handleSubmit(onSubmit)} noValidate>
              <Form.Group className="mb-3" controlId="email">
                <Form.Label>Correo electrónico</Form.Label>

                <Form.Control
                  type="email"
                  placeholder="Tu email"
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
                {sending ? 'Verificando…' : 'Continuar'}
              </Button>
            </Form>
            )}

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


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
import { enterAdmin, login } from '../../../shared/api/api'
import { messageOf } from '../../../shared/api/request'
import '../../../styles/app.css'

type LoginData = {
  user: string
  password: string
}

function Login() {
  const [showPassword, setShowPassword] = useState(false)
  const [loginError, setLoginError] = useState('')
  const [sending, setSending] = useState(false)
  const [credentials, setCredentials] = useState<LoginData | null>(null)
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
      if ((await login(data.user, data.password)) === 'delivery') {
        window.location.assign('/delivery')
        return
      }

      setCredentials(data)
    } catch (error) {
      setLoginError(messageOf(error))
    }

    setSending(false)
  }

  async function enter(event: FormEvent) {
    event.preventDefault()

    if (!credentials) return

    setSending(true)
    setLoginError('')

    try {
      await enterAdmin(credentials.user, credentials.password, code)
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
                {choosing
                  ? 'Elegir código'
                  : credentials
                    ? 'Entrar a administración'
                    : 'Ingresar'}
              </h2>
            </div>

            {expired && !loginError && !credentials && (
              <p className="text-danger mb-3">
                Tu sesión venció. Ingresá de nuevo.
              </p>
            )}

            {credentials && choosing && (
              <AdminCodeForm
                email={credentials.user}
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
              <Form.Group className="mb-3" controlId="user">
                <Form.Label>Usuario o correo</Form.Label>

                <Form.Control
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  size="lg"
                  isInvalid={!!errors.user}
                  {...register('user', {
                    required: 'Escribí tu usuario o tu correo',
                    setValueAs: (value: string) => value.trim(),
                  })}
                />

                <Form.Text>
                  Reparto: tu usuario. Administración: tu correo.
                </Form.Text>

                <Form.Control.Feedback type="invalid">
                  {errors.user?.message}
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
                {sending ? 'Verificando…' : 'Ingresar'}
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

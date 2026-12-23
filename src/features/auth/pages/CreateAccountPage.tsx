import { useState, type FormEvent } from "react";
import { Alert, Button, Card, Container, Form } from "react-bootstrap";
import { Link, useLocation } from "react-router";
import { createAccount } from "../../../shared/api/api";
import { messageOf } from "../../../shared/api/request";
import "../../../styles/app.css";

// El administrador elige su email y su contraseña. Se abre con un enlace de un
// solo uso; la clave va después del # para que no quede en ningún registro.
function CreateAccount() {
  const key = useLocation().hash.slice(1);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [repeated, setRepeated] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();

    if (password !== repeated) {
      setError("Las dos contraseñas no coinciden.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      await createAccount({ key, email: email.trim(), password });
      setDone(true);
    } catch (errorSave) {
      setError(messageOf(errorSave));
      setSaving(false);
    }
  }

  return (
    <main className="login-page">
      <Container className="login-container">
        <Card className="login-card border-0 shadow">
          <Card.Body className="p-4 p-md-5">
            <h1 className="login-title text-center mb-4">Creá tu usuario</h1>

            {!key && (
              <Alert variant="danger">
                Abrí el enlace completo que te pasaron.
              </Alert>
            )}

            {key && done && (
              <>
                <Alert variant="success">
                  Listo. Ya podés ingresar con tu email y tu contraseña.
                </Alert>
                <Link className="btn btn-primary btn-lg w-100" to="/login">
                  Ingresar
                </Link>
              </>
            )}

            {key && !done && (
              <Form noValidate onSubmit={(event) => void save(event)}>
                <p>
                  Reemplazan a los de la cuenta que ya existe. No se pierde
                  ningún dato.
                </p>

                {error && <Alert variant="danger">{error}</Alert>}

                <Form.Group className="mb-3" controlId="create-email">
                  <Form.Label>Email</Form.Label>
                  <Form.Control
                    type="email"
                    autoComplete="username"
                    maxLength={100}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    disabled={saving}
                  />
                </Form.Group>
                <Form.Group className="mb-3" controlId="create-password">
                  <Form.Label>Contraseña</Form.Label>
                  <Form.Control
                    type="password"
                    autoComplete="new-password"
                    maxLength={20}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    disabled={saving}
                  />
                  <Form.Text>
                    De 8 a 20 caracteres, con una mayúscula, una minúscula y un
                    número.
                  </Form.Text>
                </Form.Group>
                <Form.Group className="mb-4" controlId="create-repeat">
                  <Form.Label>Repetí la contraseña</Form.Label>
                  <Form.Control
                    type="password"
                    autoComplete="new-password"
                    maxLength={20}
                    value={repeated}
                    onChange={(event) => setRepeated(event.target.value)}
                    disabled={saving}
                  />
                </Form.Group>

                <Button
                  type="submit"
                  size="lg"
                  className="w-100"
                  disabled={saving || !email.trim() || !password || !repeated}
                >
                  {saving ? "Guardando..." : "Guardar"}
                </Button>
              </Form>
            )}
          </Card.Body>
        </Card>
      </Container>
    </main>
  );
}

export default CreateAccount;

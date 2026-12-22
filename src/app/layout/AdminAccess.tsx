import { useState, type FormEvent } from "react";
import { Alert, Button, Form, Modal } from "react-bootstrap";
import {
  enterAdmin,
  getUser,
  isAdmin,
  leaveAdmin,
} from "../../shared/api/api";
import { messageOf } from "../../shared/api/request";

// Recarga la app para que todas las pantallas tomen el permiso nuevo.
function reload(path: string) {
  window.location.assign(path);
}

// Botón de la barra: pide el código de seguridad para entrar a la
// administración y, una vez adentro, permite salir sin cerrar la sesión.
function AdminAccess() {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  if (isAdmin(getUser())) {
    return (
      <Button
        type="button"
        variant="outline-light"
        className="navbar-boton-salir"
        onClick={() => {
          leaveAdmin();
          reload("/");
        }}
      >
        Salir de administración
      </Button>
    );
  }

  function close() {
    setOpen(false);
    setCode("");
    setError("");
  }

  async function enter(event: FormEvent) {
    event.preventDefault();
    setSending(true);
    setError("");

    try {
      await enterAdmin(code);
      reload("/dashboard");
    } catch (errorEnter) {
      setError(messageOf(errorEnter));
      setCode("");
      setSending(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="outline-light"
        className="navbar-boton-salir"
        onClick={() => setOpen(true)}
      >
        Administración
      </Button>

      <Modal show={open} onHide={close} animation={false} centered size="sm">
        <Modal.Header closeButton>
          <Modal.Title className="h5">Entrar a administración</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {error && <Alert variant="danger">{error}</Alert>}

          <Form onSubmit={(event) => void enter(event)}>
            <Form.Group className="mb-3" controlId="admin-code">
              <Form.Label>Código de seguridad</Form.Label>
              <Form.Control
                type="password"
                autoComplete="off"
                autoFocus
                value={code}
                onChange={(event) => setCode(event.target.value)}
                disabled={sending}
              />
            </Form.Group>
            <Button
              type="submit"
              variant="warning"
              className="w-100"
              disabled={sending || !code.trim()}
            >
              {sending ? "Verificando..." : "Entrar"}
            </Button>
          </Form>
        </Modal.Body>
      </Modal>
    </>
  );
}

export default AdminAccess;

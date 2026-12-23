import { useState, type FormEvent } from "react";
import { Alert, Button, Form } from "react-bootstrap";
import { changeAdminCode } from "../../shared/api/api";
import { messageOf } from "../../shared/api/request";

const MIN_LENGTH = 6;

type AdminCodeFormProps = {
  onSaved: () => void;
  onCancel: () => void;
  // Sesión con la que se guarda, si todavía no se entró a administración.
  token?: string;
};

// El administrador elige el código. Se confirma con la contraseña de la
// cuenta, así el repartidor no lo puede cambiar.
function AdminCodeForm({ onSaved, onCancel, token }: AdminCodeFormProps) {
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [repeated, setRepeated] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();

    if (code.trim().length < MIN_LENGTH) {
      setError(`El código tiene que tener al menos ${MIN_LENGTH} caracteres.`);
      return;
    }

    if (code.trim() !== repeated.trim()) {
      setError("Los dos códigos no coinciden.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      await changeAdminCode(password, code.trim(), token);
      onSaved();
    } catch (errorSave) {
      setError(messageOf(errorSave));
      setSaving(false);
    }
  }

  return (
    <Form onSubmit={(event) => void save(event)}>
      {error && <Alert variant="danger">{error}</Alert>}

      <Form.Group className="mb-3" controlId="new-admin-code">
        <Form.Label>Código nuevo</Form.Label>
        <Form.Control
          type="password"
          autoComplete="off"
          autoFocus
          maxLength={30}
          value={code}
          onChange={(event) => setCode(event.target.value)}
          disabled={saving}
        />
      </Form.Group>
      <Form.Group className="mb-3" controlId="repeat-admin-code">
        <Form.Label>Repetí el código</Form.Label>
        <Form.Control
          type="password"
          autoComplete="off"
          maxLength={30}
          value={repeated}
          onChange={(event) => setRepeated(event.target.value)}
          disabled={saving}
        />
      </Form.Group>
      <Form.Group className="mb-3" controlId="account-password">
        <Form.Label>Contraseña de la cuenta</Form.Label>
        <Form.Control
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          disabled={saving}
        />
        <Form.Text>La que usa el administrador para ingresar.</Form.Text>
      </Form.Group>

      <Button
        type="submit"
        variant="warning"
        className="w-100 mb-2"
        disabled={saving || !code || !repeated || !password}
      >
        {saving ? "Guardando..." : "Guardar código"}
      </Button>
      <Button
        type="button"
        variant="outline-secondary"
        className="w-100"
        disabled={saving}
        onClick={onCancel}
      >
        Volver
      </Button>
    </Form>
  );
}

export default AdminCodeForm;

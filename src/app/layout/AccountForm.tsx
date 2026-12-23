import { useState, type FormEvent } from "react";
import { Alert, Button, Form } from "react-bootstrap";
import { changeAccount, getUser } from "../../shared/api/api";
import { messageOf } from "../../shared/api/request";

type AccountFormProps = {
  onSaved: () => void;
  onCancel: () => void;
};

// Email y contraseña con los que se ingresa a la app. Se guardan en la base.
function AccountForm({ onSaved, onCancel }: AccountFormProps) {
  const [currentEmail] = useState(() => getUser()?.email ?? "");
  const [email, setEmail] = useState(currentEmail);
  const [newPassword, setNewPassword] = useState("");
  const [repeated, setRepeated] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const emailChanged =
    email.trim() !== "" && email.trim().toLowerCase() !== currentEmail;

  async function save(event: FormEvent) {
    event.preventDefault();

    if (!emailChanged && !newPassword) {
      setError("Cambiá el email o escribí una contraseña nueva.");
      return;
    }

    if (newPassword !== repeated) {
      setError("Las dos contraseñas nuevas no coinciden.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      await changeAccount({
        password,
        email: emailChanged ? email.trim() : undefined,
        newPassword: newPassword || undefined,
      });
      onSaved();
    } catch (errorSave) {
      setError(messageOf(errorSave));
      setSaving(false);
    }
  }

  return (
    <Form noValidate onSubmit={(event) => void save(event)}>
      {error && <Alert variant="danger">{error}</Alert>}

      <Form.Group className="mb-3" controlId="account-email">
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
      <Form.Group className="mb-3" controlId="account-new-password">
        <Form.Label>Contraseña nueva</Form.Label>
        <Form.Control
          type="password"
          autoComplete="new-password"
          maxLength={20}
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          disabled={saving}
        />
        <Form.Text>
          De 8 a 20 caracteres, con una mayúscula, una minúscula y un número.
          Dejala vacía si no la querés cambiar.
        </Form.Text>
      </Form.Group>
      <Form.Group className="mb-3" controlId="account-repeat-password">
        <Form.Label>Repetí la contraseña nueva</Form.Label>
        <Form.Control
          type="password"
          autoComplete="new-password"
          maxLength={20}
          value={repeated}
          onChange={(event) => setRepeated(event.target.value)}
          disabled={saving}
        />
      </Form.Group>
      <Form.Group className="mb-3" controlId="account-current-password">
        <Form.Label>Contraseña actual</Form.Label>
        <Form.Control
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          disabled={saving}
        />
      </Form.Group>

      <Button
        type="submit"
        variant="warning"
        className="w-100 mb-2"
        disabled={saving || !password}
      >
        {saving ? "Guardando..." : "Guardar cuenta"}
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

export default AccountForm;

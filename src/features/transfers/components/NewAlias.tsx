import { useState } from "react";
import { Alert, Button, Form } from "react-bootstrap";
import { messageOf } from "../../../shared/api/request";
import { createAlias, type TransferAlias } from "../api/transfers.api";

type NewAliasProps = {
  onCreated: (alias: TransferAlias) => void;
  onCancel: () => void;
};

// No usa <form>: se muestra adentro del formulario de la venta o del cobro.
function NewAlias({ onCreated, onCancel }: NewAliasProps) {
  const [alias, setAlias] = useState("");
  const [holder, setHolder] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setSaving(true);
    setError("");

    try {
      onCreated(await createAlias(alias, holder));
    } catch (errorSave) {
      setError(messageOf(errorSave));
      setSaving(false);
    }
  }

  return (
    <div className="mb-3">
      {error && <Alert variant="danger">{error}</Alert>}
      <div className="d-flex flex-wrap align-items-end gap-2">
        <Form.Group controlId="new-alias">
          <Form.Label>Alias o CBU</Form.Label>
          <Form.Control
            value={alias}
            maxLength={22}
            autoFocus
            autoCapitalize="none"
            autoComplete="off"
            disabled={saving}
            onChange={(event) => setAlias(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              if (alias.trim()) void save();
            }}
          />
        </Form.Group>
        <Form.Group controlId="new-alias-holder">
          <Form.Label>Titular (opcional)</Form.Label>
          <Form.Control
            value={holder}
            maxLength={80}
            autoComplete="off"
            disabled={saving}
            onChange={(event) => setHolder(event.target.value)}
          />
        </Form.Group>
        <Button
          variant="warning"
          disabled={saving || !alias.trim()}
          onClick={() => void save()}
        >
          {saving ? "Guardando..." : "Agendar"}
        </Button>
        <Button variant="outline-secondary" disabled={saving} onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}

export default NewAlias;

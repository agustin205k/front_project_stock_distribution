import { useState, type FormEvent } from "react";
import { Alert, Button, Form } from "react-bootstrap";
import { messageOf } from "../../../shared/api/request";
import { toCents } from "../../../shared/utils/money";

type OpenCashFormProps = {
  onOpen: (openingCashCents: number) => Promise<void>;
};

function OpenCashForm({ onOpen }: OpenCashFormProps) {
  const [openingCash, setOpeningCash] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    const cents = toCents(openingCash);

    if (openingCash === "" || !(cents >= 0)) {
      setError("Escribí con cuánto efectivo arranca la caja (puede ser 0)");
      return;
    }

    setSaving(true);
    setError("");

    try {
      await onOpen(cents);
    } catch (errorOpen) {
      setError(messageOf(errorOpen));
      setSaving(false);
    }
  }

  return (
    <article className="cliente-tarjeta mb-4">
      <h2 className="h5">Abrir caja</h2>
      {error && <Alert variant="danger">{error}</Alert>}
      <Form
        className="d-flex flex-wrap align-items-end gap-2"
        noValidate
        onSubmit={(event) => void submit(event)}
      >
        <Form.Group controlId="cash-opening">
          <Form.Label>Efectivo inicial ($)</Form.Label>
          <Form.Control
            type="number"
            min="0"
            step="0.01"
            value={openingCash}
            onChange={(event) => setOpeningCash(event.target.value)}
            disabled={saving}
          />
        </Form.Group>
        <Button type="submit" variant="warning" disabled={saving}>
          {saving ? "Abriendo..." : "Abrir caja"}
        </Button>
      </Form>
    </article>
  );
}

export default OpenCashForm;

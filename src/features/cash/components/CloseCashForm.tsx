import { useState, type FormEvent } from "react";
import { Alert, Button, Form } from "react-bootstrap";
import { messageOf } from "../../../shared/api/request";
import { toCents } from "../../../shared/utils/money";
import type { CloseCashInput } from "../api/cash.api";

type CloseCashFormProps = {
  onClose: (input: CloseCashInput) => Promise<void>;
};

function CloseCashForm({ onClose }: CloseCashFormProps) {
  const [counted, setCounted] = useState("");
  const [notes, setNotes] = useState("");
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function ask(event: FormEvent) {
    event.preventDefault();

    if (counted === "" || !(toCents(counted) >= 0)) {
      setError("Contá el efectivo y escribí cuánto hay");
      return;
    }

    setError("");
    setAsking(true);
  }

  async function close() {
    setSaving(true);
    setError("");

    try {
      await onClose({
        countedCashCents: toCents(counted),
        notes: notes.trim() || undefined,
      });
    } catch (errorClose) {
      setError(messageOf(errorClose));
      setAsking(false);
      setSaving(false);
    }
  }

  return (
    <article className="cliente-tarjeta mb-4">
      <h2 className="h5">Cerrar caja</h2>
      {error && <Alert variant="danger">{error}</Alert>}
      <Form noValidate onSubmit={ask}>
        <div className="d-flex flex-wrap gap-2 mb-3">
          <Form.Group controlId="cash-counted">
            <Form.Label>Efectivo contado ($)</Form.Label>
            <Form.Control
              type="number"
              min="0"
              step="0.01"
              value={counted}
              onChange={(event) => setCounted(event.target.value)}
              disabled={asking}
            />
          </Form.Group>
          <Form.Group controlId="cash-notes">
            <Form.Label>Nota</Form.Label>
            <Form.Control
              maxLength={200}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              disabled={asking}
            />
          </Form.Group>
        </div>

        {asking ? (
          <div className="d-flex flex-wrap align-items-center gap-2">
            <span role="status">Cerrar la caja no se puede deshacer.</span>
            <Button
              variant="danger"
              disabled={saving}
              onClick={() => void close()}
            >
              {saving ? "Cerrando..." : "Sí, cerrar caja"}
            </Button>
            <Button
              variant="outline-secondary"
              disabled={saving}
              onClick={() => setAsking(false)}
            >
              Volver
            </Button>
          </div>
        ) : (
          <Button type="submit" variant="warning">
            Cerrar caja
          </Button>
        )}
      </Form>
    </article>
  );
}

export default CloseCashForm;

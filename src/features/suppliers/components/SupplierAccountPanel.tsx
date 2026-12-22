import { useEffect, useState, type FormEvent } from "react";
import { Alert, Button, Form, Table } from "react-bootstrap";
import { messageOf } from "../../../shared/api/request";
import { formatCents, formatDay, toCents } from "../../../shared/utils/money";
import {
  getSupplierAccount,
  registerSupplierPayment,
  type SupplierAccount,
  type SupplierPaymentMethod,
} from "../api/suppliers.api";

const PAYMENT_LABELS: Record<SupplierPaymentMethod, string> = {
  EFECTIVO: "Efectivo",
  TRANSFERENCIA: "Transferencia",
};

function SupplierAccountPanel({ supplierId }: { supplierId: string }) {
  const [account, setAccount] = useState<SupplierAccount | null>(null);
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] =
    useState<SupplierPaymentMethod>("EFECTIVO");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let live = true;

    getSupplierAccount(supplierId)
      .then((data) => {
        if (live) setAccount(data);
      })
      .catch((errorLoad: unknown) => {
        if (live) setError(messageOf(errorLoad));
      });

    return () => {
      live = false;
    };
  }, [supplierId, version]);

  async function pay(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      await registerSupplierPayment(supplierId, {
        amountCents: toCents(amount),
        paymentMethod,
        notes: notes.trim() || undefined,
      });
      setAmount("");
      setNotes("");
      setVersion((current) => current + 1);
    } catch (errorPay) {
      setError(messageOf(errorPay));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      {error && <Alert variant="danger">{error}</Alert>}
      {!account && !error && <p className="text-muted">Cargando cuenta...</p>}

      {account && (
        <>
          <dl className="d-flex flex-wrap gap-4 mb-3">
            <div>
              <dt className="text-muted small">Comprado</dt>
              <dd className="h5 mb-0">{formatCents(account.purchasedCents)}</dd>
            </div>
            <div>
              <dt className="text-muted small">Pagado</dt>
              <dd className="h5 mb-0">{formatCents(account.paidCents)}</dd>
            </div>
            <div>
              <dt className="text-muted small">
                {account.balanceCents < 0 ? "A favor" : "Le debemos"}
              </dt>
              <dd className="h5 mb-0">
                {formatCents(Math.abs(account.balanceCents))}
              </dd>
            </div>
          </dl>

          <Form className="mb-4" onSubmit={(event) => void pay(event)}>
            <h2 className="h6">Registrar un pago</h2>
            <div className="d-flex flex-wrap align-items-end gap-2">
              <Form.Group controlId="payment-amount">
                <Form.Label>Importe ($)</Form.Label>
                <Form.Control
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  disabled={saving}
                  required
                />
              </Form.Group>
              <Form.Group controlId="payment-method">
                <Form.Label>Medio de pago</Form.Label>
                <Form.Select
                  value={paymentMethod}
                  onChange={(event) =>
                    setPaymentMethod(event.target.value as SupplierPaymentMethod)
                  }
                  disabled={saving}
                >
                  <option value="EFECTIVO">Efectivo</option>
                  <option value="TRANSFERENCIA">Transferencia</option>
                </Form.Select>
              </Form.Group>
              <Form.Group controlId="payment-notes">
                <Form.Label>Detalle</Form.Label>
                <Form.Control
                  value={notes}
                  maxLength={200}
                  onChange={(event) => setNotes(event.target.value)}
                  disabled={saving}
                />
              </Form.Group>
              <Button type="submit" variant="warning" disabled={saving || !amount}>
                {saving ? "Guardando..." : "Registrar pago"}
              </Button>
            </div>
          </Form>

          {account.movements.length === 0 ? (
            <p className="text-muted mb-0">Todavía no hay compras ni pagos.</p>
          ) : (
            <Table responsive size="sm" className="mb-0">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Detalle</th>
                  <th>Compra</th>
                  <th>Pago</th>
                </tr>
              </thead>
              <tbody>
                {account.movements.map((movement) => (
                  <tr key={movement._id}>
                    <td>{formatDay(movement.date)}</td>
                    <td>
                      {movement.notes ||
                        (movement.type === "cargo" ? "Compra" : "Pago")}
                      {movement.paymentMethod &&
                        ` · ${PAYMENT_LABELS[movement.paymentMethod]}`}
                    </td>
                    <td>
                      {movement.type === "cargo"
                        ? formatCents(movement.amountCents)
                        : "—"}
                    </td>
                    <td>
                      {movement.type === "pago"
                        ? formatCents(movement.amountCents)
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </>
      )}
    </>
  );
}

export default SupplierAccountPanel;

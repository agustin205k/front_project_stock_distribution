import { useEffect, useState, type FormEvent } from "react";
import { Alert, Button, Form } from "react-bootstrap";
import { messageOf } from "../../../shared/api/request";
import AccountStatement from "../../../shared/components/AccountStatement";
import MoneyInput from "../../../shared/components/MoneyInput";
import { formatCents, toCents } from "../../../shared/utils/money";
import {
  getSupplierAccount,
  registerSupplierPayment,
  type Supplier,
  type SupplierAccount,
  type SupplierPaymentMethod,
} from "../api/suppliers.api";
import { supplierStatement } from "../utils/supplierStatement";

function SupplierAccountPanel({ supplier }: { supplier: Supplier }) {
  const supplierId = supplier._id;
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
                <MoneyInput
                  value={amount}
                  onChange={setAmount}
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
                  <option value="EFECTIVO">Efectivo (sale de la caja abierta)</option>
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

          <AccountStatement
            name={supplier.name}
            phone={supplier.phone}
            balanceLabel={account.balanceCents < 0 ? "Saldo a favor" : "Saldo a pagar"}
            statement={supplierStatement(account)}
          />
        </>
      )}
    </>
  );
}

export default SupplierAccountPanel;

import { useState, type FormEvent } from "react";
import { Alert, Button, Form } from "react-bootstrap";
import { messageOf } from "../../../shared/api/request";
import { toCents } from "../../../shared/utils/money";
import {
  EXPENSE_CATEGORIES,
  type ExpenseCategory,
  type ExpenseInput,
  type ExpensePayment,
} from "../api/expenses.api";

type ExpenseFormProps = {
  onSave: (input: ExpenseInput) => Promise<void>;
};

function ExpenseForm({ onSave }: ExpenseFormProps) {
  const [category, setCategory] = useState<ExpenseCategory>("COMBUSTIBLE");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] =
    useState<ExpensePayment>("EFECTIVO");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    const amountCents = toCents(amount);

    if (!description.trim()) {
      setError("Escribí en qué se gastó");
      return;
    }

    if (!(amountCents >= 1)) {
      setError("El importe tiene que ser mayor a 0");
      return;
    }

    setSaving(true);
    setError("");

    try {
      await onSave({
        category,
        description: description.trim(),
        amountCents,
        paymentMethod,
      });
    } catch (errorSave) {
      setError(messageOf(errorSave));
      setSaving(false);
    }
  }

  return (
    <Form noValidate onSubmit={(event) => void submit(event)}>
      {error && <Alert variant="danger">{error}</Alert>}
      <Form.Group className="mb-2" controlId="expense-category">
        <Form.Label>Categoría</Form.Label>
        <Form.Select
          value={category}
          onChange={(event) =>
            setCategory(event.target.value as ExpenseCategory)
          }
          disabled={saving}
        >
          {Object.entries(EXPENSE_CATEGORIES).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Form.Select>
      </Form.Group>
      <Form.Group className="mb-2" controlId="expense-description">
        <Form.Label>Descripción</Form.Label>
        <Form.Control
          maxLength={200}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          disabled={saving}
        />
      </Form.Group>
      <Form.Group className="mb-2" controlId="expense-amount">
        <Form.Label>Importe ($)</Form.Label>
        <Form.Control
          type="number"
          min="0.01"
          step="0.01"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          disabled={saving}
        />
      </Form.Group>
      <Form.Group className="mb-3" controlId="expense-payment">
        <Form.Label>Medio de pago</Form.Label>
        <Form.Select
          value={paymentMethod}
          onChange={(event) =>
            setPaymentMethod(event.target.value as ExpensePayment)
          }
          disabled={saving}
        >
          <option value="EFECTIVO">Efectivo (sale de la caja abierta)</option>
          <option value="TRANSFERENCIA">Transferencia</option>
        </Form.Select>
      </Form.Group>
      <Button type="submit" variant="warning" disabled={saving}>
        {saving ? "Guardando..." : "Registrar gasto"}
      </Button>
    </Form>
  );
}

export default ExpenseForm;

import { useState } from "react";
import { Alert, Button, Form, ListGroup } from "react-bootstrap";
import { messageOf } from "../../../shared/api/request";
import MoneyInput from "../../../shared/components/MoneyInput";
import { formatCents, toCents } from "../../../shared/utils/money";
import type { Supplier } from "../../suppliers/api/suppliers.api";
import type { PurchasableProduct, PurchaseInput } from "../api/purchases.api";

type PurchaseFormProps = {
  suppliers: Supplier[];
  products: PurchasableProduct[];
  onSave: (input: PurchaseInput) => Promise<void>;
};

type Line = {
  product: PurchasableProduct;
  quantity: number;
  unitCostCents: number;
};

function PurchaseForm({ suppliers, products, onSave }: PurchaseFormProps) {
  const [supplier, setSupplier] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Cada producto va una sola vez por compra.
  const available = products.filter(
    (product) => !lines.some((line) => line.product._id === product._id),
  );
  const total = lines.reduce(
    (sum, line) => sum + line.quantity * line.unitCostCents,
    0,
  );

  function addLine() {
    const product = available.find((item) => item._id === productId);
    const amount = Number(quantity);
    const unitCostCents = toCents(unitCost);

    if (!product) {
      setError("Elegí qué compraste");
      return;
    }

    if (!Number.isInteger(amount) || amount < 1) {
      setError("La cantidad debe ser un número entero mayor a 0");
      return;
    }

    if (!(unitCostCents >= 1)) {
      setError("Escribí el costo por unidad");
      return;
    }

    setError("");
    setLines((current) => [
      ...current,
      { product, quantity: amount, unitCostCents },
    ]);
    setProductId("");
    setQuantity("");
    setUnitCost("");
  }

  async function save() {
    setSaving(true);
    setError("");

    try {
      await onSave({
        supplier,
        items: lines.map((line) => ({
          articleType: "product",
          article: line.product._id,
          quantity: line.quantity,
          unitCostCents: line.unitCostCents,
        })),
        invoiceNumber: invoiceNumber.trim() || undefined,
        notes: notes.trim() || undefined,
      });
    } catch (errorSave) {
      setError(messageOf(errorSave));
      setSaving(false);
    }
  }

  return (
    <>
      {error && <Alert variant="danger">{error}</Alert>}

      <Form.Group className="mb-2" controlId="purchase-supplier">
        <Form.Label>Proveedor</Form.Label>
        <Form.Select
          value={supplier}
          onChange={(event) => setSupplier(event.target.value)}
          disabled={saving}
        >
          <option value="">Seleccionar...</option>
          {suppliers.map((item) => (
            <option key={item._id} value={item._id}>
              {item.name}
            </option>
          ))}
        </Form.Select>
      </Form.Group>
      <Form.Group className="mb-2" controlId="purchase-invoice">
        <Form.Label>N.º de boleta</Form.Label>
        <Form.Control
          value={invoiceNumber}
          maxLength={40}
          onChange={(event) => setInvoiceNumber(event.target.value)}
          disabled={saving}
        />
      </Form.Group>
      <Form.Group className="mb-3" controlId="purchase-notes">
        <Form.Label>Nota</Form.Label>
        <Form.Control
          value={notes}
          maxLength={200}
          onChange={(event) => setNotes(event.target.value)}
          disabled={saving}
        />
      </Form.Group>

      <Form
        className="d-flex flex-wrap align-items-end gap-2 mb-3"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          addLine();
        }}
      >
        <Form.Group controlId="purchase-product">
          <Form.Label>Producto</Form.Label>
          <Form.Select
            value={productId}
            onChange={(event) => setProductId(event.target.value)}
            disabled={saving}
          >
            <option value="">Seleccionar...</option>
            {available.map((product) => (
              <option key={product._id} value={product._id}>
                {product.name}
              </option>
            ))}
          </Form.Select>
        </Form.Group>
        <Form.Group controlId="purchase-quantity">
          <Form.Label>Cantidad</Form.Label>
          <Form.Control
            type="number"
            min="1"
            step="1"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            disabled={saving}
          />
        </Form.Group>
        <Form.Group controlId="purchase-cost">
          <Form.Label>Costo por unidad ($)</Form.Label>
          <MoneyInput
            value={unitCost}
            onChange={setUnitCost}
            disabled={saving}
          />
        </Form.Group>
        <Button type="submit" variant="outline-primary" disabled={saving}>
          Agregar
        </Button>
      </Form>

      {lines.length > 0 && (
        <ListGroup className="mb-3">
          {lines.map((line) => (
            <ListGroup.Item
              key={line.product._id}
              className="d-flex align-items-center justify-content-between gap-2"
            >
              <span>
                {line.product.name} × {line.quantity} —{" "}
                {formatCents(line.quantity * line.unitCostCents)}
              </span>
              <Button
                size="sm"
                variant="outline-danger"
                aria-label={`Quitar ${line.product.name}`}
                disabled={saving}
                onClick={() =>
                  setLines((current) =>
                    current.filter((item) => item !== line),
                  )
                }
              >
                Quitar
              </Button>
            </ListGroup.Item>
          ))}
        </ListGroup>
      )}

      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
        <strong>Total: {formatCents(total)}</strong>
        <Button
          variant="warning"
          disabled={saving || !supplier || lines.length === 0}
          onClick={() => void save()}
        >
          {saving ? "Guardando..." : "Registrar compra"}
        </Button>
      </div>
    </>
  );
}

export default PurchaseForm;

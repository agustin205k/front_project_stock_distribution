import { useState } from "react";
import { Alert, Button, Form, ListGroup } from "react-bootstrap";
import { messageOf } from "../../../shared/api/request";
import { formatPesos } from "../../../shared/utils/money";
import {
  ORDER_PAYMENTS,
  type OrderClient,
  type OrderInput,
  type OrderPayment,
  type OrderProduct,
} from "../api/orders.api";

type OrderFormProps = {
  clients: OrderClient[];
  products: OrderProduct[];
  onSave: (input: OrderInput) => Promise<void>;
};

type Line = { product: OrderProduct; quantity: number };

function OrderForm({ clients, products, onSave }: OrderFormProps) {
  const [clientId, setClientId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<OrderPayment>("EFECTIVO");
  const [note, setNote] = useState("");
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [lines, setLines] = useState<Line[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const client = clients.find((item) => item._id === clientId);
  // El precio definitivo lo pone el servidor; acá se muestra el mismo.
  const priceOf = (product: OrderProduct) =>
    client?.specialPrices?.[product._id] ?? product.price;
  // Cada producto va una sola vez por pedido.
  const available = products.filter(
    (product) => !lines.some((line) => line.product._id === product._id),
  );
  const total = lines.reduce(
    (sum, line) => sum + line.quantity * priceOf(line.product),
    0,
  );

  function addLine() {
    const product = available.find((item) => item._id === productId);
    const amount = Number(quantity);

    if (!product) {
      setError("Elegí un producto");
      return;
    }

    if (!Number.isInteger(amount) || amount < 1) {
      setError("La cantidad debe ser un número entero mayor a 0");
      return;
    }

    setError("");
    setLines((current) => [...current, { product, quantity: amount }]);
    setProductId("");
    setQuantity("1");
  }

  async function save() {
    setSaving(true);
    setError("");

    try {
      await onSave({
        client: clientId || null,
        items: lines.map((line) => ({
          product: line.product._id,
          quantity: line.quantity,
        })),
        paymentMethod,
        note: note.trim() || undefined,
      });
    } catch (errorSave) {
      setError(messageOf(errorSave));
      setSaving(false);
    }
  }

  return (
    <>
      {error && <Alert variant="danger">{error}</Alert>}

      <Form.Group className="mb-2" controlId="order-client">
        <Form.Label>Cliente</Form.Label>
        <Form.Select
          value={clientId}
          onChange={(event) => setClientId(event.target.value)}
          disabled={saving}
        >
          <option value="">Mostrador</option>
          {clients.map((item) => (
            <option key={item._id} value={item._id}>
              {item.name}
            </option>
          ))}
        </Form.Select>
      </Form.Group>
      <Form.Group className="mb-2" controlId="order-payment">
        <Form.Label>Pago</Form.Label>
        <Form.Select
          value={paymentMethod}
          onChange={(event) =>
            setPaymentMethod(event.target.value as OrderPayment)
          }
          disabled={saving}
        >
          {Object.entries(ORDER_PAYMENTS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Form.Select>
      </Form.Group>
      <Form.Group className="mb-3" controlId="order-note">
        <Form.Label>Nota</Form.Label>
        <Form.Control
          maxLength={200}
          value={note}
          onChange={(event) => setNote(event.target.value)}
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
        <Form.Group controlId="order-product">
          <Form.Label>Producto</Form.Label>
          <Form.Select
            value={productId}
            onChange={(event) => setProductId(event.target.value)}
            disabled={saving}
          >
            <option value="">Seleccionar...</option>
            {available.map((product) => (
              <option key={product._id} value={product._id}>
                {product.name} — {formatPesos(priceOf(product))}
              </option>
            ))}
          </Form.Select>
        </Form.Group>
        <Form.Group controlId="order-quantity">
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
                {formatPesos(line.quantity * priceOf(line.product))}
              </span>
              <Button
                size="sm"
                variant="outline-danger"
                aria-label={`Quitar ${line.product.name}`}
                disabled={saving}
                onClick={() =>
                  setLines((current) => current.filter((item) => item !== line))
                }
              >
                Quitar
              </Button>
            </ListGroup.Item>
          ))}
        </ListGroup>
      )}

      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
        <strong>Total: {formatPesos(total)}</strong>
        <Button
          variant="warning"
          disabled={saving || lines.length === 0}
          onClick={() => void save()}
        >
          {saving ? "Guardando..." : "Crear pedido"}
        </Button>
      </div>
    </>
  );
}

export default OrderForm;

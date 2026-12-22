import { useState } from "react";
import { Alert, Button, Form } from "react-bootstrap";
import { messageOf } from "../../../shared/api/request";
import OptionsBig from "../../../shared/components/BigOptions";
import CardQuantity from "../../../shared/components/QuantityCard";
import { chooseDrawing } from "../../../shared/utils/drawings";
import { formatPesos } from "../../../shared/utils/money";
import {
  useAssetsProducts,
  useImagesProducts,
} from "../../../shared/utils/productImages";
import {
  ORDER_PAYMENTS,
  type OrderClient,
  type OrderInput,
  type OrderPayment,
  type OrderProduct,
} from "../api/orders.api";
import ClientSearch from "./ClientSearch";

type OrderFormProps = {
  clients: OrderClient[];
  products: OrderProduct[];
  onSave: (input: OrderInput) => Promise<void>;
};

function OrderForm({ clients, products, onSave }: OrderFormProps) {
  const imageOf = useImagesProducts();
  const assetOf = useAssetsProducts();
  const [client, setClient] = useState<OrderClient | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<OrderPayment>("EFECTIVO");
  const [note, setNote] = useState("");
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // El precio definitivo lo pone el servidor; acá se muestra el mismo.
  const priceOf = (product: OrderProduct) =>
    client?.specialPrices?.[product._id] ?? product.price;
  const lines = products
    .map((product) => ({ product, quantity: quantities[product._id] ?? 0 }))
    .filter((line) => line.quantity > 0);
  const total = lines.reduce(
    (sum, line) => sum + line.quantity * priceOf(line.product),
    0,
  );

  async function save() {
    setSaving(true);
    setError("");

    try {
      await onSave({
        client: client?._id ?? null,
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
      <ClientSearch
        clients={clients}
        value={client}
        onChange={setClient}
        disabled={saving}
      />

      <div className="tarjetas-grilla mb-3">
        {products.map((product) => {
          const quantity = quantities[product._id] ?? 0;

          return (
            <CardQuantity
              key={product._id}
              title={product.name}
              subtitle={formatPesos(priceOf(product))}
              detail={
                quantity > 0 && (
                  <strong>{formatPesos(quantity * priceOf(product))}</strong>
                )
              }
              drawing={
                assetOf(product._id, product.name) ?? chooseDrawing(product.name)
              }
              imageUrl={imageOf(product._id, product.name)}
              value={quantity}
              onChange={(value) =>
                setQuantities((current) => ({
                  ...current,
                  [product._id]: Math.floor(value),
                }))
              }
            />
          );
        })}
      </div>

      <OptionsBig<OrderPayment>
        title="Pago"
        value={paymentMethod}
        onChange={setPaymentMethod}
        disabled={saving}
        options={Object.entries(ORDER_PAYMENTS).map(([value, text]) => ({
          value: value as OrderPayment,
          text,
        }))}
      />
      <Form.Group className="mb-3" controlId="order-note">
        <Form.Label>Nota</Form.Label>
        <Form.Control
          maxLength={200}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          disabled={saving}
        />
      </Form.Group>

      {error && <Alert variant="danger">{error}</Alert>}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
        <strong className="h5 mb-0">Total: {formatPesos(total)}</strong>
        <Button
          variant="warning"
          size="lg"
          disabled={saving || lines.length === 0}
          onClick={() => void save()}
        >
          {saving ? "Emitiendo..." : "Emitir"}
        </Button>
      </div>
    </>
  );
}

export default OrderForm;

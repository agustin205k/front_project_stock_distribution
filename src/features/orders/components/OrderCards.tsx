import { Badge, Button } from "react-bootstrap";
import { formatDateTime, formatPesos } from "../../../shared/utils/money";
import {
  customerName,
  ORDER_PAYMENTS,
  type Order,
  type OrderStatus,
} from "../api/orders.api";

type OrderCardsProps = {
  title: string;
  empty: string;
  orders: Order[];
  next: { status: OrderStatus; label: string };
  // "Rechazar" si todavía no se aceptó; "Anular" si ya estaba aceptado.
  cancelLabel: string;
  saving: boolean;
  onChangeStatus: (order: Order, status: OrderStatus) => void;
  onCancel: (order: Order) => void;
};

function OrderCards({
  title,
  empty,
  orders,
  next,
  cancelLabel,
  saving,
  onChangeStatus,
  onCancel,
}: OrderCardsProps) {
  return (
    <section className="mb-4">
      <h2 className="h5">
        {title} ({orders.length})
      </h2>
      {orders.length === 0 && <p className="text-muted">{empty}</p>}
      <div className="clientes-grilla">
        {orders.map((order) => {
          const name = customerName(order);
          // Para ver la zona: el punto que marcó el cliente o su dirección.
          const place =
            order.lat !== undefined && order.lng !== undefined
              ? `${order.lat},${order.lng}`
              : order.client?.address || order.address;

          return (
            <article key={order._id} className="cliente-tarjeta">
              <h3 className="h6">
                {name}{" "}
                {order.origin === "TIENDA_WEB" && (
                  <Badge bg="info">Tienda web</Badge>
                )}
              </h3>
              <p className="text-muted mb-2">
                {formatDateTime(order.createdAt)}
              </p>
              <div className="mb-2">
                {order.client?.address || order.address || "Sin dirección"} ·{" "}
                {order.client?.phone || order.customerPhone || "Sin teléfono"}
              </div>
              {place && (
                <a
                  className="d-inline-block mb-2"
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Ver la zona en el mapa
                </a>
              )}
              <ul className="list-unstyled mb-2">
                {order.items.map((item) => (
                  <li key={item.product}>
                    {item.name ?? "Producto"} × {item.quantity} —{" "}
                    {formatPesos(item.price * item.quantity)}
                  </li>
                ))}
              </ul>
              {order.note && <div className="mb-2">Nota: {order.note}</div>}
              <div className="mb-3">
                <strong>Total: {formatPesos(order.total)}</strong>
                {order.paymentMethod &&
                  ` · ${ORDER_PAYMENTS[order.paymentMethod]}`}
              </div>
              <div className="d-flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="warning"
                  aria-label={`${next.label} el pedido de ${name}`}
                  disabled={saving}
                  onClick={() => onChangeStatus(order, next.status)}
                >
                  {next.label}
                </Button>
                <Button
                  size="sm"
                  variant="outline-danger"
                  aria-label={`${cancelLabel} el pedido de ${name}`}
                  disabled={saving}
                  onClick={() => onCancel(order)}
                >
                  {cancelLabel}
                </Button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default OrderCards;

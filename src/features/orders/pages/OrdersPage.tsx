import { useEffect, useState } from "react";
import { Alert, Badge, Button, Container, Modal, Table } from "react-bootstrap";
import { getUser, isAdmin } from "../../../shared/api/api";
import { messageOf } from "../../../shared/api/request";
import { formatDateTime, formatPesos } from "../../../shared/utils/money";
import {
  changeOrderStatus,
  createOrder,
  customerName,
  getOrderClients,
  getOrderProducts,
  getOrders,
  type Order,
  type OrderClient,
  type OrderInput,
  type OrderProduct,
  type OrderStatus,
} from "../api/orders.api";
import OrderCards from "../components/OrderCards";
import OrderForm from "../components/OrderForm";

// Cada cuánto se buscan pedidos nuevos.
const REFRESH_MS = 30_000;

function Orders() {
  // Reparto acepta o rechaza; cargar un pedido a mano es de administración.
  const admin = isAdmin(getUser());
  const [orders, setOrders] = useState<Order[]>([]);
  const [clients, setClients] = useState<OrderClient[]>([]);
  const [products, setProducts] = useState<OrderProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [creating, setCreating] = useState(false);
  const [cancelling, setCancelling] = useState<Order | null>(null);
  const [saving, setSaving] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let live = true;

    Promise.all([getOrders(), getOrderClients(), getOrderProducts()])
      .then(([orderList, clientList, productList]) => {
        if (!live) return;
        setOrders(orderList);
        setClients(clientList);
        setProducts(productList.filter((product) => product.active));
      })
      .catch((errorLoad: unknown) => {
        if (live) setError(messageOf(errorLoad));
      })
      .finally(() => {
        if (live) setLoading(false);
      });

    return () => {
      live = false;
    };
  }, [version]);

  useEffect(() => {
    const interval = window.setInterval(
      () => setVersion((current) => current + 1),
      REFRESH_MS,
    );

    return () => window.clearInterval(interval);
  }, []);

  const reload = () => setVersion((current) => current + 1);

  async function save(input: OrderInput) {
    await createOrder(input);
    setCreating(false);
    setMessage("Pedido emitido. Falta aceptarlo.");
    reload();
  }

  async function changeStatus(order: Order, status: OrderStatus) {
    setSaving(true);
    setError("");
    setMessage("");

    try {
      await changeOrderStatus(order._id, status);
      if (status === "ENTREGADO") {
        // El pedido no genera la venta: se carga aparte.
        setMessage(
          "Pedido entregado. Si todavía no cargaste la venta, hacelo en Ventas.",
        );
      }
    } catch (errorChange) {
      setError(messageOf(errorChange));
    } finally {
      setCancelling(null);
      setSaving(false);
      reload();
    }
  }

  const rejecting = cancelling?.status === "PENDIENTE";
  const withStatus = (status: OrderStatus) =>
    orders.filter((order) => order.status === status);
  const finished = orders.filter(
    (order) => order.status === "ENTREGADO" || order.status === "ANULADO",
  );
  const cardActions = {
    saving,
    onChangeStatus: (order: Order, status: OrderStatus) =>
      void changeStatus(order, status),
    onCancel: setCancelling,
  };

  return (
    <Container className="py-4">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <h1 className="h3 mb-0">Pedidos</h1>
        {admin && (
          <Button
            variant="warning"
            disabled={loading}
            onClick={() => {
              setMessage("");
              setCreating(true);
            }}
          >
            + Nuevo pedido
          </Button>
        )}
      </div>

      {error && (
        <Alert variant="danger" dismissible onClose={() => setError("")}>
          {error}
        </Alert>
      )}
      {message && (
        <Alert variant="success" dismissible onClose={() => setMessage("")}>
          {message}
        </Alert>
      )}

      {loading ? (
        <p className="text-muted">Cargando pedidos...</p>
      ) : (
        <>
          <OrderCards
            title="Para aceptar"
            empty="No hay pedidos nuevos."
            orders={withStatus("PENDIENTE")}
            next={{ status: "CONFIRMADO", label: "Aceptar" }}
            cancelLabel="Rechazar"
            {...cardActions}
          />
          <OrderCards
            title="Para entregar"
            empty="No hay pedidos para entregar."
            orders={withStatus("CONFIRMADO")}
            next={{ status: "ENTREGADO", label: "Marcar entregado" }}
            cancelLabel="Anular"
            {...cardActions}
          />
        </>
      )}

      {finished.length > 0 && (
        <>
          <h2 className="h5">Terminados</h2>
          <Table responsive>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Cliente</th>
                <th>Productos</th>
                <th>Total</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {finished.map((order) => (
                <tr key={order._id}>
                  <td>{formatDateTime(order.createdAt)}</td>
                  <td>{customerName(order)}</td>
                  <td>
                    {order.items
                      .map((item) => `${item.name ?? "Producto"} × ${item.quantity}`)
                      .join(", ")}
                  </td>
                  <td>{formatPesos(order.total)}</td>
                  <td>
                    {order.status === "ENTREGADO" ? (
                      <Badge bg="success">Entregado</Badge>
                    ) : (
                      <Badge bg="secondary">Anulado</Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </>
      )}

      <Modal
        show={creating}
        onHide={() => setCreating(false)}
        animation={false}
        centered
        scrollable
        size="lg"
      >
        <Modal.Header closeButton>
          <Modal.Title className="h5">Nuevo pedido</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <OrderForm clients={clients} products={products} onSave={save} />
        </Modal.Body>
      </Modal>

      <Modal
        show={cancelling !== null}
        onHide={() => setCancelling(null)}
        animation={false}
        centered
      >
        <Modal.Header closeButton>
          <Modal.Title className="h5">{rejecting ? "Rechazar" : "Anular"} pedido
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {cancelling && (
            <>
              <p>
                {rejecting ? "Se rechaza" : "Se anula"} el pedido de {customerName(cancelling)} por{" "}
                {formatPesos(cancelling.total)}. No se puede deshacer y el
                cliente no recibe ningún aviso: llamalo o escribile.
              </p>
              <Button
                variant="danger"
                disabled={saving}
                onClick={() => void changeStatus(cancelling, "ANULADO")}
              >
                {saving
                  ? "Guardando..."
                  : rejecting
                    ? "Sí, rechazar"
                    : "Sí, anular"}
              </Button>
            </>
          )}
        </Modal.Body>
      </Modal>
    </Container>
  );
}

export default Orders;

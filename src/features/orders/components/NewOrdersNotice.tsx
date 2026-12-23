import { useEffect, useState } from "react";
import { Alert } from "react-bootstrap";
import { Link } from "react-router";
import { getOrders } from "../api/orders.api";

const REFRESH_MS = 30_000;

// Aviso en Reparto cuando hay pedidos sin aceptar ni rechazar.
function NewOrdersNotice() {
  const [quantity, setQuantity] = useState(0);

  useEffect(() => {
    let live = true;
    const read = () =>
      getOrders()
        .then((orders) => {
          if (!live) return;
          setQuantity(
            orders.filter((order) => order.status === "PENDIENTE").length,
          );
        })
        .catch(() => {
          // Sin conexión: se vuelve a intentar en la próxima vuelta.
        });

    void read();
    const interval = window.setInterval(() => void read(), REFRESH_MS);

    return () => {
      live = false;
      window.clearInterval(interval);
    };
  }, []);

  if (quantity === 0) return null;

  return (
    <Alert
      variant="warning"
      className="d-flex flex-wrap align-items-center gap-2"
    >
      <span className="flex-grow-1">
        {quantity === 1
          ? "Hay 1 pedido para aceptar o rechazar."
          : `Hay ${quantity} pedidos para aceptar o rechazar.`}
      </span>
      <Link className="btn btn-sm btn-warning" to="/orders">
        Ver pedidos
      </Link>
    </Alert>
  );
}

export default NewOrdersNotice;
